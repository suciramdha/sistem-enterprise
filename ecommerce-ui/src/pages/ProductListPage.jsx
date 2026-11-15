
import { getProductsWithRating } from '../api/aggregate';
import { useAsync } from '../hooks/useAsync';
import AsyncView from '../components/AsyncView';
import ProductCard from '../components/ProductCard';

export default function ProductListPage() {
    const { loading, data, error, reload } = useAsync(getProductsWithRating);

    return (
        <section className="shop-page">

            <div className="shop-banner">
                <div className="banner-content">
                    <span className="banner-label">WELCOME TO OUR STORE</span>
                    <h1>Temukan Produk Favoritmu 💜</h1>
                    <p>
                        Belanja mudah, nyaman, dan menyenangkan.
                        Temukan berbagai produk pilihan di Lavender Shop.
                    </p>
                    <a href="#katalog" className="banner-button">
                        Belanja Sekarang
                    </a>
                </div>
                <div className="banner-decoration">✿</div>
            </div>

            <div className="catalog-section" id="katalog">
                <div className="catalog-heading">
                    <div>
                        <span className="section-label">OUR COLLECTION</span>
                        <h2>Produk Pilihan</h2>
                        <p>Temukan produk yang kamu sukai</p>
                    </div>

                    <span className="product-count">
                        {loading ? 'Memuat...' : `${data?.length ?? 0} Produk`}
                    </span>
                </div>

                <AsyncView
                    loading={loading}
                    error={error}
                    onRetry={reload}
                >
                    <div className="product-grid">
                        {data?.map((product) => (
                            <ProductCard
                                key={product.id}
                                product={product}
                            />
                        ))}
                    </div>
                </AsyncView>
            </div>

        </section>
    );
}
