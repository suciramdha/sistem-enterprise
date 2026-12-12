
import http from 'node:http'
import { pathToFileURL } from 'node:url'

const PORTS = {
  product: 3200,
  cart: 3201,
  review: 3202,
  order: 3203,
}

const servers = []

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
  })

  res.end(JSON.stringify(data))
}

function createStub(name, port) {
  const server = http.createServer((req, res) => {
    if (name === 'product' && req.url === '/products') {
      return sendJson(res, 200, {
        message: 'Berhasil',
        data: [
          { id: 1, name: 'Produk Stub', price: 10000 },
          { id: 2, name: 'Produk Test', price: 20000 },
        ],
      })
    }

    if (
      name === 'review' &&
      req.url.startsWith('/reviews/product/')
    ) {
      return sendJson(res, 200, {
        message: 'Berhasil',
        data: {
          summary: {
            average_rating: 5,
            total_reviews: 2,
          },
        },
      })
    }

    if (name === 'cart' && req.url.startsWith('/carts')) {
      return sendJson(res, 200, {
        message: 'Cart stub aktif',
        data: [],
      })
    }

    if (name === 'order' && req.url.startsWith('/orders')) {
      return sendJson(res, 200, {
        message: 'Order stub aktif',
        data: [],
      })
    }

    return sendJson(res, 404, {
      message: `${name} stub: rute tidak ditemukan`,
    })
  })

  return new Promise((resolve, reject) => {
    server.once('error', reject)

    server.listen(port, () => {
      console.log(`${name} stub berjalan di port ${port}`)
      servers.push(server)
      resolve()
    })
  })
}

export async function startStubs() {
  for (const [name, port] of Object.entries(PORTS)) {
    await createStub(name, port)
  }
}

export async function stopStubs() {
  await Promise.all(
    servers.map(
      (server) =>
        new Promise((resolve) => {
          server.closeAllConnections()
          server.close(resolve)
        })
    )
  )

  servers.length = 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await startStubs()

  console.log('Semua stub siap digunakan')
}
