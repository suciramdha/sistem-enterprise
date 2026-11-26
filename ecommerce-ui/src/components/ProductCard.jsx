
import { Link } from 'react-router-dom';
import { formatRupiah } from '../utils/format';
import StarRating from './StarRating';

export default function ProductCard({ product }) {
    const imageSrc = product.image
        ? product.image.startsWith('data:')
            ? product.image
            : product.image.startsWith('http')
                ? product.image
                : `data:image/jpeg;base64,${product.image}`
        : null;

    return (
        <article className="product-card">
            <Link
                to={`/products/${product.id}`}
                className="product-image"
                aria-label={`Lihat detail ${product.name}`}
            >
                {imageSrc ? (
                    <img
                        src={imageSrc}
                        alt={product.name}
                        onError={(event) => {
                            event.currentTarget.style.display = 'none';
                        }}
                    />
                ) : (
                    <div className="no-image">
                        <span>📷</span>
                        <p>Foto belum tersedia</p>
                    </div>
                )}
            </Link>

            <div className="product-info">
                <h3>{product.name}</h3>

                <p className="product-price">
                    {formatRupiah(product.price)}
                </p>

                <p className="product-stock">
                    Stok: {product.stock}
                </p>

                <div className="product-rating">
                    {product.rating ? (
                        <StarRating summary={product.rating} />
                    ) : (
                        <span className="no-rating">
                            Belum ada ulasan
                        </span>
                    )}
                </div>

                <Link
                    to={`/products/${product.id}`}
                    className="product-detail-button"
                >
                    Lihat Detail
                </Link>
            </div>
        </article>
    );
}
