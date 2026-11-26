
import express from 'express'
import cors from 'cors'
import { createProxyMiddleware } from 'http-proxy-middleware'

const app = express()

app.use(cors())

const PORT = process.env.PORT ?? 8080

const PRODUCT_URL = process.env.PRODUCT_URL ?? 'http://localhost:3000'
const CART_URL = process.env.CART_URL ?? 'http://localhost:3001'
const REVIEW_URL = process.env.REVIEW_URL ?? 'http://localhost:3002'

// Aggregation: mengambil produk dan rating review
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

// Proxy ke masing-masing microservice
const routes = {
  '/products': PRODUCT_URL,
  '/carts': CART_URL,
  '/reviews': REVIEW_URL,
}

for (const [path, target] of Object.entries(routes)) {
  app.use(
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathFilter: path,
    })
  )
}

app.listen(PORT, (error) => {
  if (error) {
    console.error(`Gateway gagal berjalan: ${error.message}`)
    process.exit(1)
  }

  console.log(`Gateway di http://localhost:${PORT}`)
})
