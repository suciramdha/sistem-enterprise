
import { getProductsWithRating } from '../api/aggregate';
import { useAsync } from '../hooks/useAsync';
import AsyncView from '../components/AsyncView';
import ProductCard from '../components/ProductCard';

export default function ProductListPage() {
    const { loading, data, error, reload } = useAsync(getProductsWithRating);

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
                        Belanja Sekarang
                        <span> →</span>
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

                    <span className="product-count">
                        {loading
                            ? 'Memuat...'
                            : `${data?.length ?? 0} Produk`}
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
            </section>
        </main>
    );
}
