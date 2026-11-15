
export default function StarRating({ summary, compact = false }) {
    if (!summary?.total) {
        return <p>Belum ada ulasan</p>;
    }

    const filled = Math.round(summary.average);

    return (
        <div>
            <span>
                {'★'.repeat(filled)}
                {'☆'.repeat(5 - filled)}
            </span>

            {!compact && (
                <span>
                    {' '}
                    {summary.average.toFixed(1)} ({summary.total} ulasan)
                </span>
            )}
        </div>
    );
}
