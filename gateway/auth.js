
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { findUser } from './users.js'

const SECRET = process.env.JWT_SECRET

if (!SECRET) {
  console.error('JWT_SECRET belum diisi. Isi dulu di file .env, lalu jalankan ulang gateway.')
  process.exit(1)
}

const EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '15m'
const ISSUER = 'toko-gateway'

// Hash palsu untuk menjaga agar waktu respons tidak membocorkan
// apakah username terdaftar atau tidak.
const DUMMY_HASH = bcrypt.hashSync('password-palsu', 10)

// =====================================================
// LOGIN: Membuat token JWT setelah username dan password benar
// =====================================================
export async function login(req, res) {
  const { username, password } = req.body ?? {}

  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({
      message: 'Username dan password wajib diisi',
    })
  }

  const user = findUser(username)

  const passwordOk = await bcrypt.compare(
    password,
    user?.passwordHash ?? DUMMY_HASH
  )

  if (!user || !passwordOk) {
    return res.status(401).json({
      message: 'Username atau password salah',
    })
  }

  const token = jwt.sign(
    {
      role: user.role,
      name: user.name,
    },
    SECRET,
    {
      algorithm: 'HS256',
      subject: String(user.id),
      issuer: ISSUER,
      expiresIn: EXPIRES_IN,
    }
  )

  res.json({
    message: 'Login berhasil',
    data: {
      token,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
      },
    },
  })
}

// =====================================================
// AUTHENTICATE: Memeriksa token JWT
// =====================================================
export function authenticate(req, res, next) {
  req.user = null
  req.authError = null

  const [scheme, token] = (
    req.get('authorization') ?? ''
  ).split(' ')

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return next()
  }

  try {
    const payload = jwt.verify(token, SECRET, {
      algorithms: ['HS256'],
      issuer: ISSUER,
    })

    const id = Number(payload.sub)

    if (!Number.isInteger(id)) {
      throw new Error('sub bukan angka')
    }

    req.user = {
      id,
      role: payload.role,
      name: payload.name,
    }
  } catch (error) {
    req.authError =
      error.name === 'TokenExpiredError' ? 'expired' : 'invalid'
  }

  next()
}

// =====================================================
// REJECT UNAUTHENTICATED: Menolak pengguna tanpa token sah
// =====================================================
export function rejectUnauthenticated(req, res) {
  const messages = {
    expired: 'Sesi sudah berakhir, silakan login lagi',
    invalid: 'Token tidak valid',
  }

  res
    .set('WWW-Authenticate', 'Bearer')
    .status(401)
    .json({
      message:
        messages[req.authError] ??
        'Silakan login terlebih dahulu',
    })
}
