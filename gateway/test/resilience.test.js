
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { backoffDelay, retry, createBreaker } from '../upstream.js'
import {
  UpstreamError,
  CircuitOpenError,
  describeFailure,
  sendFailure,
} from '../failures.js'

// =====================================================
// SUITE 1: BACKOFF
// =====================================================

describe('Backoff', () => {
  test('delay bertambah secara eksponensial', () => {
    const delay1 = backoffDelay(0, {
      baseMs: 100,
      capMs: 1000,
      random: () => 1,
    })

    const delay2 = backoffDelay(1, {
      baseMs: 100,
      capMs: 1000,
      random: () => 1,
    })

    const delay3 = backoffDelay(2, {
      baseMs: 100,
      capMs: 1000,
      random: () => 1,
    })

    assert.equal(delay1, 100)
    assert.equal(delay2, 200)
    assert.equal(delay3, 400)
  })

  test('delay tidak melewati batas maksimum', () => {
    const delay = backoffDelay(5, {
      baseMs: 100,
      capMs: 500,
      random: () => 1,
    })

    assert.equal(delay, 500)
  })

  test('delay percobaan pertama berada dalam rentang base', () => {
    const delay = backoffDelay(0, {
      baseMs: 250,
      capMs: 1000,
      random: () => 0.5,
    })

    assert.equal(delay, 125)
  })
})

// =====================================================
// SUITE 2: JITTER
// =====================================================

describe('Jitter', () => {
  test('delay berada dalam rentang yang diizinkan', () => {
    const delay = backoffDelay(1, {
      baseMs: 100,
      capMs: 1000,
      random: () => 0.5,
    })

    assert.ok(delay >= 0)
    assert.ok(delay <= 200)
  })

  test('nilai random minimum menghasilkan delay nol', () => {
    const delay = backoffDelay(1, {
      baseMs: 100,
      capMs: 1000,
      random: () => 0,
    })

    assert.equal(delay, 0)
  })

  test('nilai random maksimum menghasilkan delay maksimum', () => {
    const delay = backoffDelay(1, {
      baseMs: 100,
      capMs: 1000,
      random: () => 1,
    })

    assert.equal(delay, 200)
  })
})

// =====================================================
// SUITE 3: RETRY
// =====================================================

describe('Retry', () => {
  test('berhasil setelah percobaan ulang', async () => {
    let calls = 0
    const waits = []

    const result = await retry(
      async () => {
        calls++

        if (calls === 1) {
          throw new UpstreamError('Service gagal', {
            status: 503,
            code: 'HTTP',
          })
        }

        return 'berhasil'
      },
      {
        retries: 2,
        budgetMs: 5000,
        timeoutMs: 1000,
        baseMs: 10,
        capMs: 100,
        random: () => 1,
        wait: async (ms) => waits.push(ms),
      }
    )

    assert.equal(result, 'berhasil')
    assert.equal(calls, 2)
    assert.equal(waits.length, 1)
  })

  test('berhenti setelah batas percobaan', async () => {
    let calls = 0

    await assert.rejects(
      retry(
        async () => {
          calls++

          throw new UpstreamError('Service gagal', {
            status: 503,
            code: 'HTTP',
          })
        },
        {
          retries: 2,
          budgetMs: 5000,
          timeoutMs: 1000,
          baseMs: 10,
          random: () => 1,
          wait: async () => {},
        }
      ),
      /Service gagal/
    )

    assert.equal(calls, 3)
  })

  test('tidak mengulang error yang tidak boleh diulang', async () => {
    let calls = 0

    await assert.rejects(
      retry(
        async () => {
          calls++

          throw new UpstreamError('Bad Request', {
            status: 400,
            code: 'HTTP',
          })
        },
        {
          retries: 3,
          budgetMs: 5000,
          timeoutMs: 1000,
        }
      ),
      /Bad Request/
    )

    assert.equal(calls, 1)
  })

  test('gagal ketika request budget habis', async () => {
    let calls = 0
    let currentTime = 0

    await assert.rejects(
      retry(
        async () => {
          calls++

          throw new UpstreamError('Timeout', {
            code: 'TIMEOUT',
          })
        },
        {
          retries: 3,
          budgetMs: 50,
          timeoutMs: 100,
          baseMs: 100,
          now: () => currentTime,
          random: () => 1,
          wait: async (ms) => {
            currentTime += ms
          },
        }
      ),
      (error) => error.code === 'TIMEOUT'
    )

    assert.equal(calls, 1)
  })

  test('tidak melakukan retry jika budget tidak cukup untuk menunggu', async () => {
    let calls = 0
    let currentTime = 0
    const waits = []

    await assert.rejects(
      retry(
        async () => {
          calls++

          throw new UpstreamError('Service gagal', {
            status: 503,
            code: 'HTTP',
          })
        },
        {
          retries: 3,
          budgetMs: 50,
          timeoutMs: 100,
          baseMs: 100,
          now: () => currentTime,
          random: () => 1,
          wait: async (ms) => {
            waits.push(ms)
            currentTime += ms
          },
        }
      ),
      (error) => error.code === 'TIMEOUT'
    )

    assert.equal(calls, 1)
    assert.equal(waits.length, 0)
  })

  test('mengembalikan hasil percobaan pertama tanpa retry', async () => {
    let calls = 0

    const result = await retry(
      async () => {
        calls++
        return 'berhasil'
      },
      {
        retries: 3,
        budgetMs: 5000,
        timeoutMs: 1000,
      }
    )

    assert.equal(result, 'berhasil')
    assert.equal(calls, 1)
  })
})

// =====================================================
// SUITE 4: CIRCUIT BREAKER STATE
// =====================================================

describe('Circuit Breaker State', () => {
  test('awalnya closed', () => {
    const breaker = createBreaker('product-service', {
      threshold: 3,
    })

    assert.equal(breaker.snapshot().state, 'closed')
  })

  test('terbuka setelah mencapai threshold', () => {
    const breaker = createBreaker('product-service', {
      threshold: 2,
    })

    breaker.failure()
    breaker.failure()

    assert.equal(breaker.snapshot().state, 'open')
    assert.equal(breaker.snapshot().failures, 2)
  })

  test('berubah menjadi half-open setelah reset', () => {
    let currentTime = 0

    const breaker = createBreaker('product-service', {
      threshold: 1,
      resetMs: 1000,
      now: () => currentTime,
    })

    breaker.failure()

    currentTime = 1000

    assert.equal(breaker.snapshot().state, 'half-open')
  })

  test('tetap open sebelum waktu reset', () => {
    let currentTime = 0

    const breaker = createBreaker('product-service', {
      threshold: 1,
      resetMs: 1000,
      now: () => currentTime,
    })

    breaker.failure()

    currentTime = 500

    assert.equal(breaker.snapshot().state, 'open')
    assert.equal(breaker.snapshot().retryAfterMs, 500)
  })
})

// =====================================================
// SUITE 5: CIRCUIT BREAKER PROBE
// =====================================================

describe('Circuit Breaker Probe', () => {
  test('hanya mengizinkan satu probe saat half-open', () => {
    let currentTime = 0

    const breaker = createBreaker('product-service', {
      threshold: 1,
      resetMs: 1000,
      now: () => currentTime,
    })

    breaker.failure()
    currentTime = 1000

    const firstProbe = breaker.tryAcquire()
    const secondProbe = breaker.tryAcquire()

    assert.equal(firstProbe.allowed, true)
    assert.equal(secondProbe.allowed, false)
  })

  test('release melepas izin probe', () => {
    let currentTime = 0

    const breaker = createBreaker('product-service', {
      threshold: 1,
      resetMs: 1000,
      now: () => currentTime,
    })

    breaker.failure()
    currentTime = 1000

    const firstProbe = breaker.tryAcquire()

    assert.equal(firstProbe.allowed, true)

    breaker.release()

    const secondProbe = breaker.tryAcquire()

    assert.equal(secondProbe.allowed, true)
  })
})

// =====================================================
// SUITE 6: CIRCUIT BREAKER RECOVERY
// =====================================================

describe('Circuit Breaker Recovery', () => {
  test('sukses menutup kembali circuit', () => {
    let currentTime = 0

    const breaker = createBreaker('product-service', {
      threshold: 1,
      resetMs: 1000,
      now: () => currentTime,
    })

    breaker.failure()
    currentTime = 1000

    const permit = breaker.tryAcquire()

    assert.equal(permit.allowed, true)

    breaker.success()

    assert.equal(breaker.snapshot().state, 'closed')
    assert.equal(breaker.snapshot().failures, 0)
  })

  test('kegagalan probe membuka kembali circuit', () => {
    let currentTime = 0

    const breaker = createBreaker('product-service', {
      threshold: 1,
      resetMs: 1000,
      now: () => currentTime,
    })

    breaker.failure()
    currentTime = 1000

    const permit = breaker.tryAcquire()

    assert.equal(permit.allowed, true)

    breaker.failure()

    assert.equal(breaker.snapshot().state, 'open')
  })
})

// =====================================================
// TEST TAMBAHAN: FAILURE HANDLING
// =====================================================

test('UpstreamError menyimpan informasi kegagalan', () => {
  const error = new UpstreamError('Service gagal', {
    service: 'product-service',
    status: 503,
    code: 'HTTP',
  })

  assert.equal(error.name, 'UpstreamError')
  assert.equal(error.service, 'product-service')
  assert.equal(error.status, 503)
  assert.equal(error.code, 'HTTP')
})

test('UpstreamError memiliki nilai default', () => {
  const error = new UpstreamError('Terjadi kesalahan')

  assert.equal(error.status, 0)
  assert.equal(error.code, 'NETWORK')
})

test('CircuitOpenError menyimpan informasi circuit', () => {
  const error = new CircuitOpenError('product-service', 5000)

  assert.equal(error.name, 'CircuitOpenError')
  assert.equal(error.service, 'product-service')
  assert.equal(error.retryAfterMs, 5000)
})

test('describeFailure mengubah CircuitOpenError menjadi HTTP 503', () => {
  const error = new CircuitOpenError('product-service', 1500)
  const result = describeFailure(error)

  assert.equal(result.status, 503)
  assert.match(result.message, /sedang tidak tersedia/)
})

test('describeFailure menghasilkan header Retry-After', () => {
  const error = new CircuitOpenError('product-service', 1500)
  const result = describeFailure(error)

  assert.equal(result.headers['Retry-After'], '2')
})

test('describeFailure mengubah timeout menjadi HTTP 504', () => {
  const error = new UpstreamError('Timeout', {
    service: 'product-service',
    code: 'TIMEOUT',
  })

  const result = describeFailure(error)

  assert.equal(result.status, 504)
  assert.match(result.message, /terlalu lama menjawab/)
})

test('describeFailure mengubah network error menjadi HTTP 502', () => {
  const error = new UpstreamError('Network gagal', {
    service: 'product-service',
    code: 'NETWORK',
  })

  const result = describeFailure(error)

  assert.equal(result.status, 502)
  assert.match(result.message, /sedang bermasalah/)
})

test('describeFailure mengembalikan null untuk error biasa', () => {
  const result = describeFailure(new Error('Error biasa'))

  assert.equal(result, null)
})

test('sendFailure mengirim respons HTTP untuk UpstreamError', () => {
  const error = new UpstreamError('Timeout', {
    service: 'product-service',
    code: 'TIMEOUT',
  })

  const response = {
    headersSent: false,
    set(headers) {
      this.headers = headers
      return this
    },
    status(status) {
      this.statusCode = status
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  const handled = sendFailure(response, error)

  assert.equal(handled, true)
  assert.equal(response.statusCode, 504)
  assert.match(response.body.message, /terlalu lama menjawab/)
})

test('sendFailure mengirim header Retry-After untuk CircuitOpenError', () => {
  const error = new CircuitOpenError('product-service', 2000)

  const response = {
    headersSent: false,
    set(headers) {
      this.headers = headers
      return this
    },
    status(status) {
      this.statusCode = status
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  sendFailure(response, error)

  assert.equal(response.statusCode, 503)
  assert.equal(response.headers['Retry-After'], '2')
})

test('sendFailure menutup koneksi jika header sudah terkirim', () => {
  const response = {
    headersSent: true,
    ended: false,
    end() {
      this.ended = true
    },
  }

  const handled = sendFailure(
    response,
    new UpstreamError('Timeout', { code: 'TIMEOUT' })
  )

  assert.equal(handled, true)
  assert.equal(response.ended, true)
})

test('sendFailure mengembalikan false untuk error yang tidak dikenal', () => {
  const response = {
    headersSent: false,
  }

  const handled = sendFailure(
    response,
    new Error('Error tidak dikenal')
  )

  assert.equal(handled, false)
})