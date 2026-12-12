
import { request } from './http';
import { getCart } from './cartApi';
import { getProduct } from './productApi';
import { getProductReviews } from './reviewApi';

// Mengambil katalog produk beserta rating melalui API Gateway
export async function getProductsWithRating() {
    const response = await request(
        import.meta.env.VITE_PRODUCT_URL,
        '/catalog'
    );

    // Mengembalikan seluruh respons Gateway:
    // data, message, dan stale
    return response;
}

// Mengambil detail produk beserta ulasan
export async function getProductDetail(productId) {
    const [productResult, reviewResult] = await Promise.allSettled([
        getProduct(productId),
        getProductReviews(productId)
    ]);

    if (productResult.status === 'rejected') {
        throw productResult.reason;
    }

    return {
        product: productResult.value,
        reviews: reviewResult.status === 'fulfilled'
            ? reviewResult.value
            : null
    };
}

// Mengambil keranjang beserta detail produk
export async function getCartDetail(userId) {
    const cart = await getCart(userId);

    const items = await Promise.all(
        cart.items.map(async (item) => {
            try {
                const product = await getProduct(item.product_id);

                return {
                    ...item,
                    product
                };
            } catch {
                return {
                    ...item,
                    product: null
                };
            }
        })
    );

    // Menghitung total harga produk yang berhasil ditemukan
    const totalPrice = items.reduce((total, item) => {
        return total + (
            item.product
                ? Number(item.product.price) * item.quantity
                : 0
        );
    }, 0);

    return {
        items,
        totalPrice
    };
}
