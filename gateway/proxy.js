
import { Router } from 'express'
import { createProxyMiddleware } from 'http-proxy-middleware'

import { config } from './config.js'
import { upstreams } from './upstream.js'
import {
  UpstreamError,
  CircuitOpenError,
  sendFailure,
} from './failures.js'

export function serviceProxy({ path, service, forwardIdentity }) {
  const upstream = upstreams[service]
  const { name, url, breaker } = upstream

  const proxy = createProxyMiddleware({
    target: url,
    changeOrigin: true,
    pathFilter: path,
    proxyTimeout: config.proxyTimeoutMs,

    on: {
      proxyReq: forwardIdentity,

      proxyRes: (proxyRes, req, res) => {
        req.breakerSettled = true

        if (proxyRes.statusCode >= 500) {
          breaker.failure()
        } else {
          breaker.success()
        }
      },

      error: (error, req, res) => {
        if (!req.breakerSettled) {
          req.breakerSettled = true

          const waited = Date.now() - req.startedAt
          const timeout =
            error.code === 'ECONNRESET' &&
            waited >= config.proxyTimeoutMs - 50

          breaker.failure()

          const failure = new UpstreamError(
            `${name} ${error.code ?? error.message}`,
            {
              service: name,
              code: timeout ? 'TIMEOUT' : 'NETWORK',
            }
          )

          sendFailure(res, failure)
        }
      },
    },
  })

  const router = Router()

  router.use(path, (req, res, next) => {
    req.startedAt = Date.now()

    const permit = breaker.tryAcquire()

    if (!permit.allowed) {
      return sendFailure(
        res,
        new CircuitOpenError(name, permit.retryAfterMs)
      )
    }

    req.breakerSettled = false

    // Jika koneksi client terputus sebelum upstream selesai,
    // lepaskan izin half-open tanpa menghitungnya sebagai kegagalan.
    res.once('close', () => {
      if (!req.breakerSettled) {
        req.breakerSettled = true
        breaker.release()
      }
    })

    next()
  })

  router.use(proxy)

  return router
}
