
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { getProductsWithRating } from '../api/aggregate'
import { createProduct, updateProduct } from '../api/productApi'
import { useAsync } from '../hooks/useAsync'
import AsyncView from '../components/AsyncView'
import ProductCard from '../components/ProductCard'
import ProductForm from '../components/ProductForm'

export default function ProductListPage() {
    const { user } = useAuth()
    const { loading, data: catalog, error, reload } = useAsync(getProductsWithRating)

    const products = catalog?.data ?? []
    const isStale = catalog?.stale ?? false

    const [showForm, setShowForm] = useState(false)
    const [editingProduct, setEditingProduct] = useState(null)
    const [saving, setSaving] = useState(false)
    const [message, setMessage] = useState('')

    const isAdmin = user?.role === 'admin'

    function openAddForm() {
        setEditingProduct(null)
        setShowForm(true)
        setMessage('')
    }

    function openEditForm(product) {
        setEditingProduct(product)
        setShowForm(true)
        setMessage('')
    }

    function closeForm() {
        setShowForm(false)
        setEditingProduct(null)
    }

    async function handleSaveProduct(productData) {
        if (saving) return

        setSaving(true)
        setMessage('')

        try {
            if (editingProduct) {
                await updateProduct(editingProduct.id, productData)
                setMessage('Produk berhasil diperbarui.')
            } else {
                await createProduct(productData)
                setMessage('Produk berhasil ditambahkan.')
            }

            closeForm()
            await reload()
        } finally {
            setSaving(false)
        }
    }

    return (
        <main className="shop-page">
            <section className="shop-banner">
                <div className="banner-content">
                    <span className="banner-label">
                        WELCOME TO SHOPIN
                    </span>

                    <h1>
                        Temukan Produk Favoritmu
                        <span> 💜</span>
                    </h1>

                    <p>
                        Belanja mudah, nyaman, dan menyenangkan.
                        Temukan berbagai produk pilihan dengan pengalaman
                        belanja yang lebih praktis di ShopIn.
                    </p>

                    <a href="#katalog" className="banner-button">
                        Belanja Sekarang →
                    </a>
                </div>

                <div className="banner-decoration" aria-hidden="true">
                    ✿
                </div>
            </section>

            <section className="catalog-section" id="katalog">
                <div className="catalog-heading">
                    <div>
                        <span className="section-label">
                            OUR COLLECTION
                        </span>

                        <h2>Produk Pilihan</h2>

                        <p>
                            Temukan produk terbaik untuk kebutuhanmu.
                        </p>
                    </div>

                    <div className="catalog-admin-actions">
                        <span className="product-count">
                            {loading
                                ? 'Memuat...'
                                : `${products.length} Produk`}
                        </span>

                        {isAdmin && (
                            <button
                                type="button"
                                className="admin-add-button"
                                onClick={openAddForm}
                            >
                                + Tambah Produk
                            </button>
                        )}
                    </div>
                </div>

                {isStale && !loading && (
                    <p className="catalog-stale-message" role="status">
                        Data katalog sedang menggunakan data cache karena
                        layanan produk sementara tidak tersedia.
                    </p>
                )}

                {message && (
                    <p className="admin-success-message" role="status">
                        {message}
                    </p>
                )}

                {showForm && isAdmin && (
                    <section className="admin-form-panel">
                        <div className="admin-form-heading">
                            <h3>
                                {editingProduct
                                    ? 'Edit Produk'
                                    : 'Tambah Produk Baru'}
                            </h3>
                        </div>

                        <ProductForm
                            key={editingProduct?.id ?? 'new-product'}
                            initialProduct={editingProduct}
                            onSubmit={handleSaveProduct}
                            onCancel={closeForm}
                            saving={saving}
                        />
                    </section>
                )}

                <AsyncView
                    loading={loading}
                    error={error}
                    onRetry={reload}
                >
                    <div className="product-grid">
                        {products.map((product) => (
                            <div
                                className="admin-product-wrapper"
                                key={product.id}
                            >
                                <ProductCard product={product} />

                                {isAdmin && (
                                    <button
                                        type="button"
                                        className="admin-edit-button"
                                        onClick={() => openEditForm(product)}
                                    >
                                        ✎ Edit Produk
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </AsyncView>
            </section>
        </main>
    )
}
