
import {
  describe,
  test,
  before,
  after,
  beforeEach,
  afterEach,
} from 'node:test'

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { startStubs, stopStubs } from '../tools/stubs.js'
import { createChaos } from '../tools/chaos.js'

const gatewayDir = fileURLToPath(new URL('..', import.meta.url))
const gatewayUrl = 'http://localhost:8180'

let gateway
let chaos
let token
let gatewayLogs = ''

// =====================================================
// HELPER MENUNGGU GATEWAY SIAP
// =====================================================

async function waitForGateway() {
  for (let i = 0; i < 50; i++) {
    if (gateway.exitCode !== null) {
      throw new Error(`Gateway berhenti:\n${gatewayLogs}`)
    }

    try {
      const response = await fetch(`${gatewayUrl}/auth/me`)

      if (response.status === 401) return
    } catch {
      // Gateway belum siap.
    }

    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  throw new Error(`Gateway tidak siap:\n${gatewayLogs}`)
}

// =====================================================
// HELPER LOGIN ADMIN
// =====================================================

async function loginAdmin() {
  const response = await fetch(`${gatewayUrl}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username: 'admin',
      password: 'rahasia123',
    }),
  })

  assert.equal(response.status, 200)

  const result = await response.json()

  return result.data.token
}

// =====================================================
// HELPER REQUEST GATEWAY
// =====================================================

async function gatewayRequest(path) {
  return fetch(`${gatewayUrl}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

// =====================================================
// HELPER MENGATUR REVIEW STUB
// =====================================================

async function setReviewMode(mode) {
  const response = await fetch(
    'http://localhost:3202/__stub/review',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ mode }),
    }
  )

  assert.equal(response.status, 200)
}

// =====================================================
// HELPER MENYALAKAN GATEWAY BARU
// =====================================================

async function startGateway() {
  gatewayLogs = ''

  gateway = spawn(process.execPath, ['index.js'], {
    cwd: gatewayDir,
    env: {
      ...process.env,
      PORT: '8180',
      JWT_SECRET: 'test-secret-only-for-automated-tests',
      PRODUCT_URL: 'http://localhost:3210',
      CART_URL: 'http://localhost:3201',
      REVIEW_URL: 'http://localhost:3202',
      ORDER_URL: 'http://localhost:3203',
      BREAKER_THRESHOLD: '3',
      BREAKER_RESET_MS: '700',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  gateway.stdout.on('data', (data) => {
    gatewayLogs += data.toString()
  })

  gateway.stderr.on('data', (data) => {
    gatewayLogs += data.toString()
  })

  await waitForGateway()

  token = await loginAdmin()
}

// =====================================================
// HELPER MEMATIKAN GATEWAY
// =====================================================

async function stopGateway() {
  if (!gateway) return

  const currentGateway = gateway
  gateway = null
  token = null

  if (
    currentGateway.exitCode === null &&
    currentGateway.signalCode === null
  ) {
    await new Promise((resolve) => {
      currentGateway.once('exit', resolve)
      currentGateway.kill()
    })
  }
}

// =====================================================
// SUITE: GATEWAY SCENARIOS
// =====================================================

describe('Gateway Scenarios', () => {

  // ---------------------------------------------------
  // PERSIAPAN STUB DAN CHAOS PROXY
  // ---------------------------------------------------

  before(async () => {
    await startStubs()

    chaos = createChaos({
      target: 'http://localhost:3200',
      port: 3210,
    })

    await chaos.start()
  })

  // ---------------------------------------------------
  // MEMBUAT GATEWAY BARU UNTUK SETIAP TEST
  // ---------------------------------------------------

  beforeEach(async () => {
    // Mengembalikan Product Service ke kondisi normal.
    chaos.set({
      mode: 'ok',
    })

    // Mengembalikan Review Service ke kondisi normal.
    await setReviewMode('ok')

    // Menyalakan Gateway baru dengan state yang bersih.
    await startGateway()
  })

  // ---------------------------------------------------
  // MEMBERSIHKAN GATEWAY SETELAH SETIAP TEST
  // ---------------------------------------------------

  afterEach(async () => {
    await stopGateway()
  })

  // ---------------------------------------------------
  // MEMBERSIHKAN STUB DAN CHAOS PROXY
  // ---------------------------------------------------

  after(async () => {
    if (gateway) {
      await stopGateway()
    }

    if (chaos) {
      await chaos.stop()
    }

    await stopStubs()
  })

  // ===================================================
  // TEST 1: KATALOG DAN RATING
  // ===================================================

  test('Gateway: katalog menggabungkan produk dan rating', async () => {
    const response = await fetch(`${gatewayUrl}/catalog`)

    assert.equal(response.status, 200)

    const result = await response.json()

    assert.equal(result.data.length, 2)
    assert.equal(result.data[0].name, 'Produk Stub')
    assert.equal(result.data[0].rating.average_rating, 5)
    assert.equal(result.data[0].rating.total_reviews, 2)
  })

  // ===================================================
  // TEST 2: RETRY + CIRCUIT BREAKER
  // ===================================================

  test('Retry + Circuit Breaker: berhasil ketika service pulih', async () => {
    chaos.set({
      mode: 'failFirst',
      status: 503,
      count: 2,
    })

    const response = await fetch(`${gatewayUrl}/catalog`)

    assert.equal(response.status, 200)

    const result = await response.json()

    assert.equal(result.data.length, 2)

    // Dua kegagalan dan satu keberhasilan.
    assert.equal(chaos.hits(), 3)
  })

  // ===================================================
  // TEST 3: CIRCUIT BREAKER OPEN
  // ===================================================

  test('Circuit Breaker: membuka circuit setelah kegagalan berulang', async () => {
    chaos.set({
      mode: 'fail',
      status: 503,
    })

    // Tiga kegagalan sesuai threshold.
    for (let i = 0; i < 3; i++) {
      const response = await gatewayRequest('/products/1')

      assert.equal(response.status, 503)

      await response.text()
    }

    // Permintaan berikutnya harus ditolak.
    const blocked = await gatewayRequest('/products/1')

    assert.equal(blocked.status, 503)

    const blockedResult = await blocked.json()

    assert.match(
      blockedResult.message,
      /circuit|terbuka|tidak tersedia/i
    )

    // Memeriksa kondisi Circuit Breaker.
    const health = await gatewayRequest('/health/circuits')

    assert.equal(health.status, 200)

    const healthResult = await health.json()

    const productCircuit = healthResult.data.find(
      (item) => item.name === 'product-service'
    )

    assert.ok(productCircuit)
    assert.equal(productCircuit.state, 'open')
  })

  // ===================================================
  // TEST 4: FALLBACK STALE CACHE
  // ===================================================

  test('Fallback: katalog tetap tersedia saat Product Service gagal', async () => {
    // Memastikan Product Service normal.
    chaos.set({
      mode: 'ok',
    })

    // Mengambil produk untuk mengisi cache.
    const firstResponse = await fetch(`${gatewayUrl}/catalog`)

    assert.equal(firstResponse.status, 200)

    const firstResult = await firstResponse.json()

    assert.equal(firstResult.data.length, 2)
    assert.equal(firstResult.stale, false)

    // Membuat Product Service mengalami kegagalan.
    chaos.set({
      mode: 'fail',
      status: 503,
    })

    // Gateway menggunakan data cache.
    const fallbackResponse = await fetch(`${gatewayUrl}/catalog`)

    assert.equal(fallbackResponse.status, 200)

    const fallbackResult = await fallbackResponse.json()

    assert.equal(fallbackResult.stale, true)
    assert.equal(fallbackResult.data.length, 2)

    assert.equal(
      fallbackResult.message,
      'Berhasil mengambil katalog dari cache'
    )
  })

  // ===================================================
  // TEST 5: GRACEFUL DEGRADATION REVIEW SERVICE
  // ===================================================

  test('Graceful Degradation: katalog tetap tampil saat Review Service gagal', async () => {
    // Mengaktifkan mode gagal pada Review Stub.
    await setReviewMode('fail')

    // Mengambil katalog melalui Gateway.
    const response = await fetch(`${gatewayUrl}/catalog`)

    assert.equal(response.status, 200)

    const result = await response.json()

    // Produk tetap tersedia.
    assert.equal(result.data.length, 2)

    // Rating null karena Review Service gagal.
    assert.equal(result.data[0].rating, null)
    assert.equal(result.data[1].rating, null)
  })
})
