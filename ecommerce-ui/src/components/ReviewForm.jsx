import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { createReview } from '../api/reviewApi'
import { describeError } from '../utils/format'

export default function ReviewForm({ productId, onCreated }) {
    const { user } = useAuth()
    const location = useLocation()

    const [rating, setRating] = useState(5)
    const [comment, setComment] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    if (!user) {
        return (
            <p>
                Silakan{' '}
                <Link
                    to="/login"
                    state={{ from: location.pathname }}
                >
                    masuk
                </Link>{' '}
                terlebih dahulu untuk menulis ulasan.
            </p>
        )
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setLoading(true)
        setError('')

        try {
            await createReview({
                productId,
                userId: user.id,
                rating,
                comment,
            })

            setComment('')
            onCreated()
        } catch (err) {
            setError(describeError(err))
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit}>
            <h3>Tulis Ulasan sebagai {user.name}</h3>

            <label>
                Rating:
                <select
                    value={rating}
                    onChange={(event) =>
                        setRating(Number(event.target.value))
                    }
                >
                    {[5, 4, 3, 2, 1].map((value) => (
                        <option key={value} value={value}>
                            {value}
                        </option>
                    ))}
                </select>
            </label>

            <label>
                Komentar:
                <textarea
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    maxLength={1000}
                    required
                />
            </label>

            {error && <p role="alert">{error}</p>}

            <button type="submit" disabled={loading}>
                {loading ? 'Mengirim...' : 'Kirim Ulasan'}
            </button>
        </form>
    )
}
