import { request } from './http'

const BASE_URL = import.meta.env.VITE_PRODUCT_URL

export async function getProducts() {
    const res = await request(BASE_URL, '/products')
    return res.data
}

export async function getProduct(id) {
    const res = await request(BASE_URL, `/products/${id}`)
    return res.data
}

// Menambahkan produk baru
export async function createProduct(product) {
    return request(BASE_URL, '/products', {
        method: 'POST',
        body: product,
    })
}

// Mengubah produk
export async function updateProduct(id, product) {
    return request(BASE_URL, `/products/${id}`, {
        method: 'PUT',
        body: product,
    })
}

// Menghapus produk
export async function deleteProduct(id) {
    return request(BASE_URL, `/products/${id}`, {
        method: 'DELETE',
    })
}
