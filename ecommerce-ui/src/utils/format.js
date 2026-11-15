
const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
});

export function formatRupiah(value) {
    return currencyFormatter.format(value);
}

export function describeError(error) {
    const details = error.errors
        ? Object.values(error.errors).flat()
        : [];

    if (details.length) {
        return `${error.message}: ${details.join(', ')}`;
    }

    return error.message;
}
