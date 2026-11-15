
import { useState } from 'react';
import { getCartDetail } from '../api/aggregate';
import {
    updateCartItem,
    removeCartItem,
    clearCart
} from '../api/cartApi';
import { useAsync } from '../hooks/useAsync';
import { formatRupiah, describeError } from '../utils/format';
import AsyncView from '../components/AsyncView';

export default function CartPage({ userId }) {
    const { loading, data, error, reload } = useAsync(
        () => getCartDetail(userId),
        [userId]
    );

    const [actionError, setActionError] = useState('');

    async function run(action) {
        try {
            setActionError('');
            await action();
            reload();
        } catch (err) {
            setActionError(describeError(err));
        }
    }

    return (
        <section>
            <h1>Keranjang Belanja</h1>

            <AsyncView loading={loading} error={error} onRetry={reload}>
                {data && (
                    <>
                        {data.items.length === 0 ? (
                            <p>Keranjang masih kosong</p>
                        ) : (
                            <>
                                {data.items.map((item) => (
                                    <article key={item.id}>
                                        <h2>
                                            {item.product?.name ?? 'Produk tidak tersedia'}
                                        </h2>

                                        {item.product && (
                                            <p>{formatRupiah(item.product.price)}</p>
                                        )}

                                        <p>Jumlah: {item.quantity}</p>

                                        <button
                                            onClick={() => run(() =>
                                                updateCartItem(item.id, item.quantity + 1)
                                            )}
                                        >
                                            +
                                        </button>

                                        <button
                                            disabled={item.quantity <= 1}
                                            onClick={() => run(() =>
                                                updateCartItem(item.id, item.quantity - 1)
                                            )}
                                        >
                                            -
                                        </button>

                                        <button
                                            onClick={() => run(() =>
                                                removeCartItem(item.id)
                                            )}
                                        >
                                            Hapus
                                        </button>
                                    </article>
                                ))}

                                <h2>Total: {formatRupiah(data.totalPrice)}</h2>

                                <button onClick={() => run(() => clearCart(userId))}>
                                    Kosongkan Keranjang
                                </button>
                            </>
                        )}

                        {actionError && <p role="alert">{actionError}</p>}
                    </>
                )}
            </AsyncView>
        </section>
    );
}
