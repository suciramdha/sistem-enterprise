
export default function AsyncView({ loading, error, onRetry, children }) {
    if (loading) {
        return <p>Memuat...</p>;
    }

    if (error) {
        return (
            <div role="alert">
                <p>{error.message}</p>
                <button onClick={onRetry}>Coba lagi</button>
            </div>
        );
    }

    return children;
}
