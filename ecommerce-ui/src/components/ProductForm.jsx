
import { useEffect, useState } from 'react'

export default function ProductForm({
    initialProduct,
    onSubmit,
    onCancel,
    saving,
}) {
    const [name, setName] = useState('')
    const [description, setDescription] = useState('')
    const [price, setPrice] = useState('')
    const [stock, setStock] = useState('')
    const [image, setImage] = useState('')
    const [preview, setPreview] = useState('')
    const [error, setError] = useState('')

    // Format angka menjadi format ribuan Indonesia
    function formatRupiah(value) {
        if (!value) return ''

        return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    }

    // Mengisi form ketika tambah atau edit produk
    useEffect(() => {
        setName(initialProduct?.name ?? '')
        setDescription(initialProduct?.description ?? '')
        setPrice(
            initialProduct?.price != null
                ? String(initialProduct.price).replace(/\D/g, '')
                : ''
        )
        setStock(
            initialProduct?.stock != null
                ? String(initialProduct.stock)
                : ''
        )

        const currentImage = initialProduct?.image ?? ''

        const cleanImage = currentImage.startsWith('data:')
            ? currentImage.split(',')[1]
            : currentImage

        setImage(cleanImage)

        if (currentImage.startsWith('data:') || currentImage.startsWith('http')) {
            setPreview(currentImage)
        } else if (currentImage) {
            setPreview(`data:image/jpeg;base64,${currentImage}`)
        } else {
            setPreview('')
        }

        setError('')
    }, [initialProduct])

    // Mengubah input harga menjadi angka saja
    function handlePriceChange(event) {
        const value = event.target.value.replace(/\D/g, '')
        setPrice(value)
    }

    // Memproses gambar yang dipilih
    function handleImageChange(event) {
        const file = event.target.files?.[0]

        if (!file) return

        if (!file.type.startsWith('image/')) {
            setError('File harus berupa gambar.')
            event.target.value = ''
            return
        }

        if (file.size > 2 * 1024 * 1024) {
            setError('Ukuran gambar maksimal 2 MB.')
            event.target.value = ''
            return
        }

        const reader = new FileReader()

        reader.onload = () => {
            const dataUrl = reader.result

            setImage(String(dataUrl).split(',')[1])
            setPreview(dataUrl)
            setError('')
        }

        reader.onerror = () => {
            setError('Gambar gagal dibaca.')
        }

        reader.readAsDataURL(file)
    }

    // Menyimpan produk
    async function handleSubmit(event) {
        event.preventDefault()
        setError('')

        if (!name.trim() || !price || stock === '' || !image) {
            setError('Semua kolom wajib diisi, termasuk gambar.')
            return
        }

        const numericPrice = Number(price)
        const numericStock = Number(stock)

        if (
            !Number.isSafeInteger(numericPrice) ||
            numericPrice <= 0
        ) {
            setError('Harga harus berupa angka bulat lebih dari 0.')
            return
        }

        if (
            !Number.isInteger(numericStock) ||
            numericStock < 0
        ) {
            setError('Stok harus berupa angka bulat dan tidak boleh negatif.')
            return
        }

        try {
            await onSubmit({
                name: name.trim(),
                description: description.trim(),
                price: numericPrice,
                stock: numericStock,
                image,
            })
        } catch (err) {
            setError(err.message || 'Produk gagal disimpan.')
        }
    }

    return (
        <form className="admin-product-form" onSubmit={handleSubmit}>
            <label>
                Nama Produk
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Headset Gaming"
                    required
                />
            </label>

            <label>
                Deskripsi
                <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Masukkan deskripsi produk"
                    rows="3"
                />
            </label>

            <div className="admin-form-row">
                <label>
                    Harga (Rp)
                    <input
                        type="text"
                        inputMode="numeric"
                        value={formatRupiah(price)}
                        onChange={handlePriceChange}
                        placeholder="Contoh: 10.000"
                        required
                    />
                </label>

                <label>
                    Stok
                    <input
                        type="number"
                        min="0"
                        step="1"
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                        placeholder="Contoh: 20"
                        required
                    />
                </label>
            </div>

            <label>
                Gambar Produk
                <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                />
            </label>

            {preview && (
                <img
                    className="admin-image-preview"
                    src={preview}
                    alt="Preview produk"
                />
            )}

            {error && (
                <p className="admin-form-error" role="alert">
                    {error}
                </p>
            )}

            <div className="admin-form-actions">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={saving}
                >
                    Batal
                </button>

                <button type="submit" disabled={saving}>
                    {saving ? 'Menyimpan...' : 'Simpan Produk'}
                </button>
            </div>
        </form>
    )
}
