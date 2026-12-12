
import { config } from './config.js'
import { UpstreamError, CircuitOpenError } from './failures.js'

// =====================================================
// HELPER RETRY: EXPONENTIAL BACKOFF + JITTER
// =====================================================

export function backoffDelay(attempt, {
  baseMs = config.retryBaseMs,
  capMs = config.retryCapMs,
  random = Math.random,
} = {}) {
  const exponential = Math.min(baseMs * (2 ** attempt), capMs)
  const jitter = Math.max(0, Math.min(1, random()))

  return Math.floor(jitter * exponential)
}

export async function retry(task, {
  retries = config.retries,
  budgetMs = config.budgetMs,
  timeoutMs = config.upstreamTimeoutMs,
  baseMs = config.retryBaseMs,
  capMs = config.retryCapMs,
  now = Date.now,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random = Math.random,
  shouldRetry = (error) =>
    error.code === 'TIMEOUT' ||
    error.code === 'NETWORK' ||
    (error instanceof UpstreamError && error.status >= 500),
} = {}) {
  const deadline = now() + budgetMs
  let attempt = 0

  while (true) {
    const remaining = deadline - now()

    if (remaining <= 0) {
      throw new UpstreamError('Request melewati batas waktu', {
        code: 'TIMEOUT',
      })
    }

    try {
      return await task({
        attempt,
        timeoutMs: Math.max(1, Math.min(timeoutMs, remaining)),
      })
    } catch (error) {
      if (!shouldRetry(error) || attempt >= retries) {
        throw error
      }

      const delay = backoffDelay(attempt, {
        baseMs,
        capMs,
        random,
      })

      if (now() + delay >= deadline) {
        throw new UpstreamError('Request melewati batas waktu', {
          code: 'TIMEOUT',
        })
      }

      await wait(delay)
      attempt += 1
    }
  }
}

// =====================================================
// CIRCUIT BREAKER
// =====================================================

export function createBreaker(name, {
  threshold = config.breakerThreshold,
  resetMs = config.breakerResetMs,
  now = Date.now,
} = {}) {
  let failures = 0
  let openedAt = null
  let probeInFlight = false

  function tryAcquire() {
    if (openedAt === null) {
      return { allowed: true, retryAfterMs: 0 }
    }

    const elapsed = now() - openedAt

    if (elapsed < resetMs) {
      return {
        allowed: false,
        retryAfterMs: resetMs - elapsed,
      }
    }

    if (probeInFlight) {
      return {
        allowed: false,
        retryAfterMs: resetMs,
      }
    }

    probeInFlight = true
    return { allowed: true, retryAfterMs: 0 }
  }

  function success() {
    failures = 0
    openedAt = null
    probeInFlight = false
  }

  function failure() {
    probeInFlight = false
    failures += 1

    if (failures >= threshold) {
      openedAt = now()
    }
  }

  function release() {
    probeInFlight = false
  }

  function snapshot() {
    let state = 'closed'
    let retryAfterMs = 0

    if (openedAt !== null) {
      const elapsed = now() - openedAt

      if (elapsed < resetMs) {
        state = 'open'
        retryAfterMs = resetMs - elapsed
      } else {
        state = 'half-open'
      }
    }

    return {
      name,
      state,
      failures,
      retryAfterMs,
    }
  }

  return {
    tryAcquire,
    success,
    failure,
    release,
    snapshot,
  }
}

// =====================================================
// DAFTAR UPSTREAM DAN BREAKER
// =====================================================

export const upstreams = Object.fromEntries(
  Object.entries(config.services).map(([key, service]) => [
    key,
    {
      name: service.name,
      url: service.url,
      breaker: createBreaker(service.name),
    },
  ])
)

// =====================================================
// FETCH DENGAN TIMEOUT
// =====================================================

async function fetchWithTimeout(url, options, service, timeoutMs) {
  try {
    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(timeoutMs),
    })

    if (response.status >= 500) {
      throw new UpstreamError(
        `${service} mengembalikan HTTP ${response.status}`,
        {
          service,
          status: response.status,
          code: 'HTTP',
        }
      )
    }

    return response
  } catch (error) {
    if (error instanceof UpstreamError) throw error

    if (
      error.name === 'TimeoutError' ||
      error.name === 'AbortError'
    ) {
      throw new UpstreamError(`${service} timeout`, {
        service,
        code: 'TIMEOUT',
      })
    }

    throw new UpstreamError(`${service} tidak dapat dihubungi`, {
      service,
      code: 'NETWORK',
    })
  }
}

// =====================================================
// CIRCUIT BREAKER UNTUK FETCH UPSTREAM
// =====================================================

async function withCircuit(serviceKey, operation) {
  const upstream = upstreams[serviceKey]
  const breaker = upstream.breaker
  const permit = breaker.tryAcquire()

  if (!permit.allowed) {
    throw new CircuitOpenError(
      upstream.name,
      permit.retryAfterMs
    )
  }

  try {
    const result = await operation()
    breaker.success()
    return result
  } catch (error) {
    const shouldCount =
      error.code === 'TIMEOUT' ||
      error.code === 'NETWORK' ||
      (error instanceof UpstreamError && error.status >= 500)

    if (shouldCount) {
      breaker.failure()
    } else {
      breaker.release()
    }

    throw error
  }
}

// =====================================================
// FETCH UPSTREAM DENGAN RETRY DAN REQUEST BUDGET
// =====================================================

export async function fetchUpstream(serviceKey, path, options = {}) {
  const upstream = upstreams[serviceKey]

  if (!upstream) {
    throw new Error(`Service tidak dikenal: ${serviceKey}`)
  }

  const method = (options.method ?? 'GET').toUpperCase()
  const maxRetries = method === 'GET' ? config.retries : 0
  const url = `${upstream.url}${path}`

  return retry(
    async ({ timeoutMs }) =>
      withCircuit(serviceKey, () =>
        fetchWithTimeout(
          url,
          options,
          upstream.name,
          timeoutMs
        )
      ),
    {
      retries: maxRetries,
      budgetMs: config.budgetMs,
      timeoutMs: config.upstreamTimeoutMs,
      baseMs: config.retryBaseMs,
      capMs: config.retryCapMs,
    }
  )
}

// =====================================================
// STATUS SEMUA CIRCUIT BREAKER
// =====================================================

export function getCircuitStatus() {
  return Object.values(upstreams).map(
    (upstream) => upstream.breaker.snapshot()
  )
}
