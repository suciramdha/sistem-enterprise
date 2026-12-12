
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  backoffDelay,
  retry,
  createBreaker,
} from '../upstream.js'

import { UpstreamError } from '../failures.js'

// =====================================================
// 1. TEST BACKOFF DAN JITTER
// =====================================================

test('Backoff: delay bertambah secara eksponensial', () => {
  const delay0 = backoffDelay(0, {
    baseMs: 100,
    capMs: 1000,
    random: () => 1,
  })

  const delay1 = backoffDelay(1, {
    baseMs: 100,
    capMs: 1000,
    random: () => 1,
  })

  const delay2 = backoffDelay(2, {
    baseMs: 100,
    capMs: 1000,
    random: () => 1,
  })

  assert.equal(delay0, 100)
  assert.equal(delay1, 200)
  assert.equal(delay2, 400)
})

test('Jitter: delay berada dalam rentang yang diizinkan', () => {
  const delay = backoffDelay(2, {
    baseMs: 100,
    capMs: 1000,
    random: () => 0.5,
  })

  assert.equal(delay, 200)
})

test('Backoff: delay tidak melewati batas maksimum', () => {
  const delay = backoffDelay(10, {
    baseMs: 100,
    capMs: 500,
    random: () => 1,
  })

  assert.equal(delay, 500)
})

// =====================================================
// 2. TEST RETRY
// =====================================================

test('Retry: berhasil setelah percobaan ulang', async () => {
  let calls = 0

  const result = await retry(async () => {
    calls += 1

    if (calls < 3) {
      throw new UpstreamError('Service belum tersedia', {
        code: 'NETWORK',
      })
    }

    return 'BERHASIL'
  }, {
    retries: 2,
    budgetMs: 5000,
    wait: async () => {},
    random: () => 0,
  })

  assert.equal(result, 'BERHASIL')
  assert.equal(calls, 3)
})

test('Retry: berhenti setelah batas percobaan', async () => {
  let calls = 0

  await assert.rejects(
    retry(async () => {
      calls += 1

      throw new UpstreamError('Service gagal', {
        code: 'NETWORK',
      })
    }, {
      retries: 2,
      budgetMs: 5000,
      wait: async () => {},
      random: () => 0,
    }),
    /Service gagal/
  )

  assert.equal(calls, 3)
})

test('Retry: tidak mengulang error yang tidak boleh diulang', async () => {
  let calls = 0

  await assert.rejects(
    retry(async () => {
      calls += 1

      throw new UpstreamError('Request ditolak', {
        status: 400,
        code: 'HTTP',
      })
    }, {
      retries: 3,
      budgetMs: 5000,
      wait: async () => {},
    }),
    /Request ditolak/
  )

  assert.equal(calls, 1)
})

test('Retry: gagal ketika request budget habis', async () => {
  let currentTime = 0

  await assert.rejects(
    retry(async () => {
      throw new UpstreamError('Service gagal', {
        code: 'NETWORK',
      })
    }, {
      retries: 3,
      budgetMs: 100,
      baseMs: 100,
      capMs: 100,
      now: () => currentTime,
      wait: async (ms) => {
        currentTime += ms
      },
      random: () => 1,
    }),
    (error) => error.code === 'TIMEOUT'
  )
})

// =====================================================
// 3. TEST CIRCUIT BREAKER
// =====================================================

test('Circuit Breaker: awalnya closed', () => {
  const breaker = createBreaker('test-service', {
    threshold: 3,
    resetMs: 1000,
  })

  assert.equal(breaker.snapshot().state, 'closed')
  assert.equal(breaker.tryAcquire().allowed, true)
})

test('Circuit Breaker: terbuka setelah mencapai threshold', () => {
  const breaker = createBreaker('test-service', {
    threshold: 3,
    resetMs: 1000,
  })

  breaker.failure()
  breaker.failure()
  breaker.failure()

  assert.equal(breaker.snapshot().state, 'open')
  assert.equal(breaker.tryAcquire().allowed, false)
})

test('Circuit Breaker: berubah menjadi half-open setelah reset', () => {
  let currentTime = 0

  const breaker = createBreaker('test-service', {
    threshold: 2,
    resetMs: 1000,
    now: () => currentTime,
  })

  breaker.failure()
  breaker.failure()

  currentTime = 1001

  assert.equal(breaker.snapshot().state, 'half-open')
  assert.equal(breaker.tryAcquire().allowed, true)
})

test('Circuit Breaker: hanya mengizinkan satu probe saat half-open', () => {
  let currentTime = 0

  const breaker = createBreaker('test-service', {
    threshold: 1,
    resetMs: 1000,
    now: () => currentTime,
  })

  breaker.failure()
  currentTime = 1001

  assert.equal(breaker.tryAcquire().allowed, true)
  assert.equal(breaker.tryAcquire().allowed, false)
})

test('Circuit Breaker: sukses menutup kembali circuit', () => {
  const breaker = createBreaker('test-service', {
    threshold: 2,
    resetMs: 1000,
  })

  breaker.failure()
  breaker.failure()
  breaker.success()

  assert.equal(breaker.snapshot().state, 'closed')
  assert.equal(breaker.snapshot().failures, 0)
})

test('Circuit Breaker: kegagalan probe membuka kembali circuit', () => {
  let currentTime = 0

  const breaker = createBreaker('test-service', {
    threshold: 1,
    resetMs: 1000,
    now: () => currentTime,
  })

  breaker.failure()
  currentTime = 1001

  breaker.tryAcquire()
  breaker.failure()

  assert.equal(breaker.snapshot().state, 'open')
})

test('Circuit Breaker: release melepas izin probe', () => {
  let currentTime = 0

  const breaker = createBreaker('test-service', {
    threshold: 1,
    resetMs: 1000,
    now: () => currentTime,
  })

  breaker.failure()
  currentTime = 1001

  assert.equal(breaker.tryAcquire().allowed, true)

  breaker.release()

  assert.equal(breaker.tryAcquire().allowed, true)
})
