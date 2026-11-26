
export default function StarRating({ summary, compact = false }) {
    const average = Number(
        summary?.average_rating ?? summary?.average ?? 0
    );

    const total = Number(
        summary?.total_reviews ?? summary?.total ?? 0
    );

    if (!total) {
        return <p>Belum ada ulasan</p>;
    }

    const filled = Math.max(0, Math.min(5, Math.round(average)));

    return (
        <div>
            <span>
                {'★'.repeat(filled)}
                {'☆'.repeat(5 - filled)}
            </span>

            {!compact && (
                <span>
                    {' '}
                    {average.toFixed(1)} ({total} ulasan)
                </span>
            )}
        </div>
    );
}
