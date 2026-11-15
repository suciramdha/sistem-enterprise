import { request } from './http';

const BASE_URL = import.meta.env.VITE_REVIEW_URL;

export async function getProductReviews(productId) {
    const response = await request(
        BASE_URL,
        `/reviews/product/${productId}`
    );

    const data = response.data;

    return {
        ...data,
        summary: {
            average: data.summary.average_rating,
            total: data.summary.total_reviews
        }
    };
}

export async function createReview({ productId, userId, rating, comment }) {
    return request(BASE_URL, '/reviews', {
        method: 'POST',
        body: {
            product_id: productId,
            user_id: userId,
            rating,
            comment
        }
    });
}