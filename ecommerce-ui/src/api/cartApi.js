
import { request } from './http';

const BASE_URL = import.meta.env.VITE_CART_URL;

export async function getCart(userId) {
    const res = await request(BASE_URL, `/carts/${userId}`);
    return res.data;
}

export async function addToCart(userId, productId, quantity) {
    return request(BASE_URL, '/carts', {
        method: 'POST',
        body: {
            user_id: userId,
            product_id: productId,
            quantity
        }
    });
}

export async function updateCartItem(itemId, quantity) {
    return request(BASE_URL, `/carts/items/${itemId}`, {
        method: 'PUT',
        body: { quantity }
    });
}

export async function removeCartItem(itemId) {
    return request(BASE_URL, `/carts/items/${itemId}`, {
        method: 'DELETE'
    });
}

export async function clearCart(userId) {
    return request(BASE_URL, `/carts/${userId}`, {
        method: 'DELETE'
    });
}
