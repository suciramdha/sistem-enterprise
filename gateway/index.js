import express from 'express'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import {
  createProxyMiddleware,
  fixRequestBody,
} from 'http-proxy-middleware'
import {
  authenticate,
  login,
  rejectUnauthenticated,
} from './auth.js'
import { authorize } from './policy.js'

const app = express()

// =====================================================
// KONFIGURASI DASAR
// =====================================================
app.use(cors())

const PORT = process.env.PORT ?? 8080

// Alamat masing-masing microservice
const PRODUCT_URL = process.env.PRODUCT_URL ?? 'http://localhost:3000'
const CART_URL = process.env.CART_URL ?? 'http://localhost:3001'
const REVIEW_URL = process.env.REVIEW_URL ?? 'http://localhost:3002'
const ORDER_URL = process.env.ORDER_URL ?? 'http://localhost:3003'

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
// AGGREGATION: Mengambil produk dan rating review
// =====================================================
app.get('/catalog', async (req, res) => {
  try {
    const productResponse = await fetch(`${PRODUCT_URL}/products`)

    if (!productResponse.ok) {
      return res.status(502).json({
        message: 'Product service mengembalikan error',
      })
    }

    const productResult = await productResponse.json()

    const catalog = await Promise.all(
      productResult.data.map(async (product) => {
        try {
          const reviewResponse = await fetch(
            `${REVIEW_URL}/reviews/product/${product.id}`
          )

          if (!reviewResponse.ok) {
            return { ...product, rating: null }
          }

          const reviewResult = await reviewResponse.json()

          return {
            ...product,
            rating: reviewResult.data.summary,
          }
        } catch {
          return { ...product, rating: null }
        }
      })
    )

    return res.json({
      message: 'Berhasil mengambil katalog',
      data: catalog,
    })
  } catch {
    return res.status(503).json({
      message: 'Product service tidak dapat dihubungi, coba lagi nanti',
    })
  }
})

// =====================================================
// LOGIN: Diproses langsung oleh API Gateway
// =====================================================
app.post('/auth/login', loginLimiter, express.json(), login)

// =====================================================
// AUTH/ME: Mengambil profil pengguna dari token JWT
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
// Memeriksa token dan aturan akses
// =====================================================
app.use(authenticate)
app.use(authorize)

// =====================================================
// FORWARD IDENTITY: Meneruskan identitas terpercaya
// ke microservices melalui header
// =====================================================
function forwardIdentity(proxyReq, req) {
  proxyReq.removeHeader('authorization')
  proxyReq.removeHeader('x-user-id')
  proxyReq.removeHeader('x-user-role')

  if (req.user) {
    proxyReq.setHeader('X-User-Id', String(req.user.id))
    proxyReq.setHeader('X-User-Role', String(req.user.role))
  }

  // Kalau body sudah dibaca gateway, kirim ulang ke service.
  fixRequestBody(proxyReq, req)
}

// =====================================================
// PROXY: Meneruskan request ke microservices
// =====================================================
const routes = {
  '/products': PRODUCT_URL,
  '/carts': CART_URL,
  '/reviews': REVIEW_URL,
  '/orders': ORDER_URL,
}

for (const [path, target] of Object.entries(routes)) {
  app.use(
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathFilter: path,
      on: {
        proxyReq: forwardIdentity,
      },
    })
  )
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
app.listen(PORT, (error) => {
  if (error) {
    console.error(`Gateway gagal berjalan: ${error.message}`)
    process.exit(1)
  }

  console.log(`Gateway di http://localhost:${PORT}`)
})
