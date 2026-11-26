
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

    const product = data?.product;

    const imageSrc = product?.image
        ? product.image.startsWith('data:')
            ? product.image
            : product.image.startsWith('http')
                ? product.image
                : `data:image/jpeg;base64,${product.image}`
        : null;

    return (
        <main className="detail-page">
            <AsyncView loading={loading} error={error} onRetry={reload}>
                {data && (
                    <>
                        <section className="detail-product-card">
                            <div className="detail-product-image">
                                {imageSrc ? (
                                    <img
                                        src={imageSrc}
                                        alt={product.name}
                                    />
                                ) : (
                                    <div className="detail-image-placeholder">
                                        <span>🛍️</span>
                                        <p>Gambar produk tidak tersedia</p>
                                    </div>
                                )}
                            </div>

                            <div className="detail-product-info">
                                <span className="detail-category">
                                    Detail Produk
                                </span>

                                <h1>{product.name}</h1>

                                <p className="detail-price">
                                    {formatRupiah(product.price)}
                                </p>

                                <div className="detail-description">
                                 <h3>Deskripsi Produk</h3>
                                <p>
                                   {product.description || 'Belum ada deskripsi untuk produk ini.'}
                                 </p>
                                    </div>

                                <div className="detail-stock">
                                    <span>Stok tersedia</span>
                                    <strong>{product.stock} unit</strong>
                                </div>

                                <div className="detail-rating">
                                    {data.reviews ? (
                                        <StarRating
                                            summary={data.reviews.summary}
                                        />
                                    ) : (
                                        <p>Rating tidak tersedia</p>
                                    )}
                                </div>

                                <div className="detail-purchase">
                                    <label htmlFor="product-quantity">
                                        Jumlah
                                    </label>

                                    <input
                                        id="product-quantity"
                                        type="number"
                                        min="1"
                                        max={product.stock}
                                        value={quantity}
                                        onChange={(event) => {
                                            const value = event.target.value;
                                            setQuantity(value);
                                        }}
                                    />

                                    <button
                                        type="button"
                                        onClick={handleAddToCart}
                                        disabled={
                                            Number(quantity) < 1 ||
                                            Number(quantity) > product.stock ||
                                            product.stock < 1
                                        }
                                    >
                                        Tambahkan ke Keranjang
                                    </button>
                                </div>

                                {message && (
                                    <p className="detail-message">
                                        {message}
                                    </p>
                                )}
                            </div>
                        </section>

                        <section className="detail-reviews">
                            <div className="detail-section-heading">
                                <div>
                                    <span className="detail-category">
                                        Ulasan pelanggan
                                    </span>
                                    <h2>Ulasan Produk</h2>
                                </div>
                            </div>

                            {!data.reviews && (
                                <p className="detail-review-notice">
                                    Ulasan tidak dapat dimuat karena Review
                                    Service tidak tersedia.
                                </p>
                            )}

                            {data.reviews && (
                                <div className="detail-review-list">
                                    {data.reviews.reviews?.length > 0 ? (
                                        data.reviews.reviews.map((review) => (
                                            <article
                                                className="detail-review-card"
                                                key={review.id}
                                            >
                                                <div className="detail-review-top">
                                                    <strong>
                                                        Pengguna #{review.user_id}
                                                    </strong>
                                                    <span>
                                                        ⭐ {review.rating}/5
                                                    </span>
                                                </div>

                                                <p>{review.comment}</p>
                                            </article>
                                        ))
                                    ) : (
                                        <p className="detail-review-notice">
                                            Belum ada ulasan untuk produk ini.
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="detail-review-form">
                                <h3>Tulis Ulasan</h3>
                                <p>
                                    Bagikan pengalamanmu setelah menggunakan
                                    produk ini.
                                </p>

                                <ReviewForm
                                    productId={Number(id)}
                                    userId={userId}
                                    onCreated={reload}
                                />
                            </div>
                        </section>
                    </>
                )}
            </AsyncView>
        </main>
    );
}
