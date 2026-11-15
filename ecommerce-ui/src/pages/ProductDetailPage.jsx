
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { getProductDetail } from '../api/aggregate';
import { addToCart } from '../api/cartApi';
import { useAsync } from '../hooks/useAsync';
import { formatRupiah, describeError } from '../utils/format';
import AsyncView from '../components/AsyncView';
import StarRating from '../components/StarRating';
import ReviewForm from '../components/ReviewForm';

export default function ProductDetailPage({ userId }) {
    const { id } = useParams();

    const { loading, data, error, reload } = useAsync(
        () => getProductDetail(id),
        [id]
    );

    const [quantity, setQuantity] = useState('1');
    const [message, setMessage] = useState('');

    async function handleAddToCart() {
        try {
            await addToCart(userId, Number(id), Number(quantity));
            setMessage('Produk berhasil ditambahkan ke keranjang');
        } catch (err) {
            setMessage(describeError(err));
        }
    }

    return (
        <section>
            <AsyncView loading={loading} error={error} onRetry={reload}>
                {data && (
                    <>
                        <h1>{data.product.name}</h1>
                        <p>{formatRupiah(data.product.price)}</p>
                        <p>Stok: {data.product.stock}</p>

                        {data.reviews ? (
                            <StarRating summary={data.reviews.summary} />
                        ) : (
                            <p>Rating tidak tersedia</p>
                        )}

                        <label>
                            Jumlah:
                            <input
                                type="number"
                                min="1"
                                value={quantity}
                                onChange={(event) =>
                                    setQuantity(event.target.value)
                                }
                            />
                        </label>

                        <button onClick={handleAddToCart}>
                            Tambahkan ke Keranjang
                        </button>

                        {message && <p>{message}</p>}

                        <h2>Ulasan Produk</h2>

                        {!data.reviews && (
                            <p>
                                Ulasan tidak dapat dimuat karena Review Service
                                tidak tersedia.
                            </p>
                        )}

                        {data.reviews?.reviews?.map((review) => (
                            <article key={review.id}>
                                <p>Rating: {review.rating}</p>
                                <p>{review.comment}</p>
                            </article>
                        ))}

                        <ReviewForm
                            productId={Number(id)}
                            userId={userId}
                            onCreated={reload}
                        />
                    </>
                )}
            </AsyncView>
        </section>
    );
}
