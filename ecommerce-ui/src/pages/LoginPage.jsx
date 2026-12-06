
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { describeError } from '../utils/format'

export default function LoginPage() {
    const { user, notice, login } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const from = location.state?.from ?? '/'

    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState(null)

    if (user) return <Navigate to={from} replace />

    async function handleSubmit(event) {
        event.preventDefault()
        setSubmitting(true)
        setError(null)

        try {
            await login(username, password)
            navigate(from, { replace: true })
        } catch (err) {
            setError(err)
            setSubmitting(false)
        }
    }

    return (
        <section className="login-page">
            <div className="login-heading">
                <span className="login-label">SHOPIN ACCOUNT</span>
                <h1>Masuk ke ShopIn</h1>
                <p>Silakan masuk untuk melanjutkan belanja.</p>
            </div>

            {notice && <p className="alert alert-info">{notice}</p>}

            <form className="form login-form" onSubmit={handleSubmit}>
                <label>
                    Username
                    <input
                        type="text"
                        value={username}
                        autoComplete="username"
                        placeholder="Masukkan username"
                        onChange={(e) => setUsername(e.target.value)}
                        required
                    />
                </label>

                <label>
                    Password
                    <input
                        type="password"
                        value={password}
                        autoComplete="current-password"
                        placeholder="Masukkan password"
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </label>

                {error && (
                    <p className="alert alert-error">
                        {describeError(error)}
                    </p>
                )}

                <button type="submit" disabled={submitting}>
                    {submitting ? 'Memeriksa...' : 'Masuk'}
                </button>
            </form>

            <p className="login-note">
                Belum punya akun? Gunakan akun contoh yang tersedia.
            </p>
            <p className="muted login-demo">
                Contoh: budi, siti, atau admin · Password: rahasia123
            </p>
        </section>
    )
}
