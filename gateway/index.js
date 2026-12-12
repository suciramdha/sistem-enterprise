
import express from 'express'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import { fixRequestBody } from 'http-proxy-middleware'

import {
  authenticate,
  login,
  rejectUnauthenticated,
} from './auth.js'

import { authorize } from './policy.js'
import { config } from './config.js'
import { serviceProxy } from './proxy.js'
import { fetchUpstream, getCircuitStatus } from './upstream.js'
import { sendFailure } from './failures.js'

const app = express()

// =====================================================
// CACHE PRODUK UNTUK FALLBACK
// =====================================================
const productCache = {
  data: null,
  savedAt: 0,
}

// =====================================================
// KONFIGURASI DASAR
// =====================================================
app.use(cors())

// =====================================================
// RATE LIMITER: Membatasi percobaan login
// =====================================================
const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.LOGIN_LIMIT ?? 10),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    message: 'Terlalu banyak percobaan login, coba lagi sebentar lagi',
  },
})

// =====================================================
// AGGREGATION + FALLBACK:
// Mengambil produk dan rating review
// Menggunakan timeout, retry, circuit breaker,
// serta stale cache jika product-service bermasalah.
// =====================================================
app.get('/catalog', async (req, res) => {
  try {
    let products
    let usingStaleCache = false

    // Mengambil produk dari product-service
    try {
      const productResponse = await fetchUpstream(
        'product',
        '/products'
      )

      if (!productResponse.ok) {
        throw new Error('Product service mengembalikan error')
      }

      const productResult = await productResponse.json()

      products = productResult.data

      // Menyimpan produk terakhir yang berhasil diambil
      productCache.data = products
      productCache.savedAt = Date.now()

    } catch (error) {
      console.error(
        'Gagal mengambil produk dari service:',
        error.message
      )

      // Menghitung umur cache
      const cacheAge = Date.now() - productCache.savedAt

      // Menggunakan cache jika masih dalam batas waktu
      if (
        productCache.data &&
        cacheAge <= config.staleMaxMs
      ) {
        products = productCache.data
        usingStaleCache = true

        console.warn('Menggunakan stale cache produk')
      } else {
        throw error
      }
    }

    // Mengambil rating dari review-service
    const catalog = await Promise.all(
      products.map(async (product) => {
        try {
          const reviewResponse = await fetchUpstream(
            'review',
            `/reviews/product/${product.id}`
          )

          if (!reviewResponse.ok) {
            return {
              ...product,
              rating: null,
            }
          }

          const reviewResult = await reviewResponse.json()

          return {
            ...product,
            rating: reviewResult.data.summary,
          }

        } catch (error) {
          console.error(
            `Gagal mengambil review produk ${product.id}:`,
            error.message
          )

          // Katalog tetap ditampilkan tanpa rating
          return {
            ...product,
            rating: null,
          }
        }
      })
    )

    // Mengirim hasil katalog
    return res.json({
      message: usingStaleCache
        ? 'Berhasil mengambil katalog dari cache'
        : 'Berhasil mengambil katalog',
      data: catalog,
      stale: usingStaleCache,
    })

  } catch (error) {
    console.error('Catalog error:', error.message)

    if (sendFailure(res, error)) {
      return
    }

    return res.status(502).json({
      message: 'Gagal mengambil katalog',
    })
  }
})

// =====================================================
// LOGIN
// =====================================================
app.post('/auth/login', loginLimiter, express.json(), login)

// =====================================================
// AUTH/ME
// =====================================================
app.get('/auth/me', authenticate, (req, res) => {
  if (!req.user) {
    return rejectUnauthenticated(req, res)
  }

  res.json({
    message: 'Berhasil mengambil profil',
    data: req.user,
  })
})

// =====================================================
// AUTHENTICATE DAN AUTHORIZE
// =====================================================
app.use(authenticate)
app.use(authorize)

// =====================================================
// HEALTH CHECK CIRCUITS (KHUSUS ADMIN)
// =====================================================
app.get('/health/circuits', (req, res) => {
  res.json({
    message: 'Berhasil',
    data: getCircuitStatus(),
  })
})

// =====================================================
// FORWARD IDENTITY
// =====================================================
function forwardIdentity(proxyReq, req) {
  proxyReq.removeHeader('authorization')
  proxyReq.removeHeader('x-user-id')
  proxyReq.removeHeader('x-user-role')

  if (req.user) {
    proxyReq.setHeader('X-User-Id', String(req.user.id))
    proxyReq.setHeader('X-User-Role', String(req.user.role))
  }

  fixRequestBody(proxyReq, req)
}

// =====================================================
// PROXY: Meneruskan request ke microservices
// =====================================================
const routes = {
  '/products': 'product',
  '/carts': 'cart',
  '/reviews': 'review',
  '/orders': 'order',
}

for (const [path, service] of Object.entries(routes)) {
  app.use(serviceProxy({
    path,
    service,
    forwardIdentity,
  }))
}

// =====================================================
// ERROR HANDLER
// =====================================================
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Body request harus berupa JSON yang valid',
    })
  }

  console.error(error)

  if (!res.headersSent) {
    res.status(500).json({
      message: 'Terjadi kesalahan di gateway',
    })
  }
})

// =====================================================
// MENJALANKAN API GATEWAY
// =====================================================
app.listen(config.port, (error) => {
  if (error) {
    console.error(`Gateway gagal berjalan: ${error.message}`)
    process.exit(1)
  }

  console.log(`Gateway di http://localhost:${config.port}`)
})
