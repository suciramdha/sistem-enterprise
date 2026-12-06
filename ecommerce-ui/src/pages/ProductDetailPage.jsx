
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { getProductDetail } from '../api/aggregate'
import { addToCart } from '../api/cartApi'
import { deleteProduct } from '../api/productApi'
import { useAsync } from '../hooks/useAsync'
import { formatRupiah, describeError } from '../utils/format'
import AsyncView from '../components/AsyncView'
import StarRating from '../components/StarRating'
import ReviewForm from '../components/ReviewForm'

export default function ProductDetailPage() {
    const { id } = useParams()
    const { user } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()

    const { loading, data, error, reload } = useAsync(
        () => getProductDetail(id),
        [id]
    )

    const [quantity, setQuantity] = useState('1')
    const [message, setMessage] = useState('')
    const [adding, setAdding] = useState(false)
    const [deleting, setDeleting] = useState(false)

    useEffect(() => {
        if (!message) return

        const timer = setTimeout(() => {
            setMessage('')
        }, 3000)

        return () => clearTimeout(timer)
    }, [message])

    async function handleAddToCart() {
        if (!user) {
            navigate('/login', {
                state: { from: location.pathname },
            })
            return
        }

        if (adding) return

        setAdding(true)
        setMessage('')

        try {
            await addToCart(user.id, Number(id), Number(quantity))
            setMessage('success:Produk berhasil ditambahkan ke keranjang')
        } catch (err) {
            setMessage(`error:${describeError(err)}`)
        } finally {
            setAdding(false)
        }
    }

    async function handleDeleteProduct() {
        const confirmed = window.confirm(
            'Apakah kamu yakin ingin menghapus produk ini?'
        )

        if (!confirmed) return

        setDeleting(true)
        setMessage('')

        try {
            await deleteProduct(id)
            navigate('/')
        } catch (err) {
            setMessage(`error:${describeError(err)}`)
            setDeleting(false)
        }
    }

    const product = data?.product

    const imageSrc = product?.image
        ? product.image.startsWith('data:')
            ? product.image
            : product.image.startsWith('http')
                ? product.image
                : `data:image/jpeg;base64,${product.image}`
        : null

    const messageType = message.startsWith('success:')
        ? 'success'
        : 'error'

    const messageText = message.replace(/^(success:|error:)/, '')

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
                                        <span>🖼️</span>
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
                                        {product.description ||
                                            'Belum ada deskripsi untuk produk ini.'}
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
                                            setQuantity(event.target.value)
                                        }}
                                    />

                                    <button
                                        type="button"
                                        className="add-cart-button"
                                        onClick={handleAddToCart}
                                        disabled={
                                            adding ||
                                            Number(quantity) < 1 ||
                                            Number(quantity) > product.stock ||
                                            product.stock < 1
                                        }
                                    >
                                        {adding
                                            ? 'Menambahkan...'
                                            : 'Tambahkan ke Keranjang'}
                                    </button>
                                </div>

                                {user?.role === 'admin' && (
                                    <button
                                        type="button"
                                        className="delete-product-button"
                                        onClick={handleDeleteProduct}
                                        disabled={deleting}
                                    >
                                        {deleting
                                            ? 'Menghapus...'
                                            : 'Hapus Produk'}
                                    </button>
                                )}

                                {message && (
                                    <div
                                        className={`detail-toast ${messageType}`}
                                        role="status"
                                    >
                                        <span>
                                            {messageType === 'success'
                                                ? '✓'
                                                : '!'}
                                        </span>
                                        {messageText}
                                    </div>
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
                                    onCreated={reload}
                                />
                            </div>
                        </section>
                    </>
                )}
            </AsyncView>
        </main>
    )
}
