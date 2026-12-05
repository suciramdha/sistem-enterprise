import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { getCartDetail } from '../api/aggregate'
import {
    updateCartItem,
    removeCartItem,
    clearCart,
} from '../api/cartApi'
import { useAsync } from '../hooks/useAsync'
import { formatRupiah, describeError } from '../utils/format'
import AsyncView from '../components/AsyncView'

export default function CartPage() {
    const { user } = useAuth()
    const userId = user.id

    const { loading, data, error, reload } = useAsync(
        () => getCartDetail(userId),
        [userId]
    )

    const [actionError, setActionError] = useState('')

    async function run(action) {
        try {
            setActionError('')
            await action()
            reload()
        } catch (err) {
            setActionError(describeError(err))
        }
    }

    return (
        <main className="cart-page">
            <div className="cart-heading">
                <span className="cart-eyebrow">SHOPIN SHOPPING</span>
                <h1>Keranjang Belanja</h1>
                <p>Periksa kembali produk pilihanmu sebelum melanjutkan.</p>
            </div>

            <AsyncView loading={loading} error={error} onRetry={reload}>
                {data && (
                    <>
                        {data.items.length === 0 ? (
                            <section className="cart-empty">
                                <div className="cart-empty-icon">🛍️</div>
                                <h2>Keranjangmu masih kosong</h2>
                                <p>Yuk, temukan produk favoritmu di ShopIn.</p>
                                <a href="/" className="cart-shopping-link">
                                    Mulai Belanja
                                </a>
                            </section>
                        ) : (
                            <div className="cart-layout">
                                <section className="cart-items-section">
                                    <div className="cart-list-heading">
                                        <h2>Produk Pilihan</h2>
                                        <span>{data.items.length} produk</span>
                                    </div>

                                    <div className="cart-items-list">
                                        {data.items.map((item) => (
                                            <article
                                                className="cart-item-card"
                                                key={item.id}
                                            >
                                                <div className="cart-item-image">
                                                    {item.product?.image ? (
                                                        <img
                                                            src={
                                                                item.product.image.startsWith('data:') ||
                                                                item.product.image.startsWith('http')
                                                                    ? item.product.image
                                                                    : `data:image/jpeg;base64,${item.product.image}`
                                                            }
                                                            alt={item.product.name}
                                                        />
                                                    ) : (
                                                        <span>🛍️</span>
                                                    )}
                                                </div>

                                                <div className="cart-item-info">
                                                    <h3>
                                                        {item.product?.name ??
                                                            'Produk tidak tersedia'}
                                                    </h3>

                                                    {item.product ? (
                                                        <p className="cart-item-price">
                                                            {formatRupiah(item.product.price)}
                                                        </p>
                                                    ) : (
                                                        <p className="cart-item-unavailable">
                                                            Informasi produk tidak tersedia
                                                        </p>
                                                    )}

                                                    <div className="cart-item-actions">
                                                        <div className="cart-quantity">
                                                            <button
                                                                type="button"
                                                                disabled={item.quantity <= 1}
                                                                onClick={() =>
                                                                    run(() =>
                                                                        updateCartItem(
                                                                            item.id,
                                                                            item.quantity - 1
                                                                        )
                                                                    )
                                                                }
                                                            >
                                                                −
                                                            </button>

                                                            <span>{item.quantity}</span>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    run(() =>
                                                                        updateCartItem(
                                                                            item.id,
                                                                            item.quantity + 1
                                                                        )
                                                                    )
                                                                }
                                                            >
                                                                +
                                                            </button>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            className="cart-remove-button"
                                                            onClick={() =>
                                                                run(() =>
                                                                    removeCartItem(item.id)
                                                                )
                                                            }
                                                        >
                                                            Hapus
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="cart-item-subtotal">
                                                    <span>Subtotal</span>
                                                    <strong>
                                                        {item.product
                                                            ? formatRupiah(
                                                                  Number(item.product.price) *
                                                                      item.quantity
                                                              )
                                                            : '—'}
                                                    </strong>
                                                </div>
                                            </article>
                                        ))}
                                    </div>

                                    <button
                                        type="button"
                                        className="cart-clear-button"
                                        onClick={() =>
                                            run(() => clearCart(userId))
                                        }
                                    >
                                        Kosongkan Keranjang
                                    </button>
                                </section>

                                <aside className="cart-summary">
                                    <h2>Ringkasan Belanja</h2>

                                    <div className="cart-summary-row">
                                        <span>Total produk</span>
                                        <strong>
                                            {data.items.reduce(
                                                (total, item) =>
                                                    total + item.quantity,
                                                0
                                            )}{' '}
                                            item
                                        </strong>
                                    </div>

                                    <div className="cart-summary-divider" />

                                    <div className="cart-summary-total">
                                        <span>Total Belanja</span>
                                        <strong>
                                            {formatRupiah(data.totalPrice)}
                                        </strong>
                                    </div>

                                    <p className="cart-summary-note">
                                        Total dihitung berdasarkan produk yang tersedia.
                                    </p>
                                </aside>
                            </div>
                        )}

                        {actionError && (
                            <p className="cart-action-error" role="alert">
                                {actionError}
                            </p>
                        )}
                    </>
                )}
            </AsyncView>
        </main>
    )
}
