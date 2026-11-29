export interface ProductReview {
  id: string;
  product_id: string;
  user_name: string;
  user_email?: string;
  rating: number; // 1 - 5
  title: string;
  comment: string;
  images: string[];
  verified_purchase: boolean;
  recommend: boolean;
  helpful_count: number;
  created_at: string; // ISO date string
  status: 'approved' | 'pending' | 'rejected';
}

export const DEFAULT_PRODUCT_REVIEWS: Record<string, ProductReview[]> = {};

export function generateSeedReviewsForProduct(_productId: string, _productName: string): ProductReview[] {
  return [];
}
