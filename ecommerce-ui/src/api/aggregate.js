
import { getCart } from './cartApi';
import { getProduct, getProducts } from './productApi';
import { getProductReviews } from './reviewApi';

export async function getProductsWithRating() {
    const products = await getProducts();

    return Promise.all(
        products.map(async (product) => {
            try {
                const rating = await getProductReviews(product.id);
                return { ...product, rating: rating.summary };
            } catch {
                return { ...product, rating: null };
            }
        })
    );
}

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

export async function getCartDetail(userId) {
    const cart = await getCart(userId);

    const items = await Promise.all(
        cart.items.map(async (item) => {
            const product = await getProduct(item.product_id);
            return { ...item, product };
        })
    );

    const totalPrice = items.reduce((total, item) => {
        return total + Number(item.product.price) * item.quantity;
    }, 0);

    return { items, totalPrice };
}
