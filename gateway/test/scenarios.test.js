
import { test, before, after } from 'node:test'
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
// MENUNGGU GATEWAY SIAP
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
      // Gateway belum siap, coba lagi.
    }

    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  throw new Error(`Gateway tidak siap:\n${gatewayLogs}`)
}

// =====================================================
// LOGIN ADMIN UNTUK PENGUJIAN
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
// PERSIAPAN SEBELUM PENGUJIAN
// =====================================================

before(async () => {
  // Menyalakan service stub.
  await startStubs()

  // Menyalakan Chaos Proxy untuk Product Service.
  chaos = createChaos({
    target: 'http://localhost:3200',
    port: 3210,
  })

  await chaos.start()

  // Menyalakan Gateway khusus pengujian pada port 8180.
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
      BREAKER_RESET_MS: '60000',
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
})

// =====================================================
// MEMBERSIHKAN SETELAH PENGUJIAN
// =====================================================

after(async () => {
  if (gateway && gateway.exitCode === null) {
    gateway.kill()
  }

  if (chaos) {
    await chaos.stop()
  }

  await stopStubs()
})

// =====================================================
// TEST 1: KATALOG DAN RATING
// =====================================================

test('Gateway: katalog menggabungkan produk dan rating', async () => {
  const response = await fetch(`${gatewayUrl}/catalog`)

  assert.equal(response.status, 200)

  const result = await response.json()

  assert.equal(result.data.length, 2)
  assert.equal(result.data[0].name, 'Produk Stub')
  assert.equal(result.data[0].rating.average_rating, 5)
  assert.equal(result.data[0].rating.total_reviews, 2)
})

// =====================================================
// TEST 2: RETRY + CIRCUIT BREAKER
// =====================================================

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

// =====================================================
// TEST 3: CIRCUIT BREAKER OPEN
// =====================================================

test('Circuit Breaker: membuka circuit setelah kegagalan berulang', async () => {
  chaos.set({
    mode: 'fail',
    status: 503,
  })

  // Tiga kegagalan sesuai BREAKER_THRESHOLD.
  for (let i = 0; i < 3; i++) {
    const response = await gatewayRequest('/products/1')

    assert.equal(response.status, 503)

    await response.text()
  }

  // Permintaan berikutnya harus ditolak Circuit Breaker.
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
