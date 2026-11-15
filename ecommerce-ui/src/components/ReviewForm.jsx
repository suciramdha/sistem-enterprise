
import { useState } from 'react';
import { createReview } from '../api/reviewApi';
import { describeError } from '../utils/format';

export default function ReviewForm({ productId, userId, onCreated }) {
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(event) {
        event.preventDefault();
        setLoading(true);
        setError('');

        try {
            await createReview({
                productId,
                userId,
                rating,
                comment
            });

            setComment('');
            onCreated();
        } catch (err) {
            setError(describeError(err));
        } finally {
            setLoading(false);
        }
    }

    return (
        <form onSubmit={handleSubmit}>
            <h3>Tulis Ulasan</h3>

            <label>
                Rating:
                <select
                    value={rating}
                    onChange={(event) => setRating(Number(event.target.value))}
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
                />
            </label>

            {error && <p role="alert">{error}</p>}

            <button type="submit" disabled={loading}>
                {loading ? 'Mengirim...' : 'Kirim Ulasan'}
            </button>
        </form>
    );
}
