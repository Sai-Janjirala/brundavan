import { apiRequest, buildQuery } from '../lib/api';
import type {
  Category,
  Paginated,
  Product,
  ProductDetailData,
  ShopQuery,
} from '../types';

export const catalogService = {
  async listCategories(): Promise<Category[]> {
    const result = await apiRequest<{ categories: Category[] }>('/categories');
    return result.categories || [];
  },

  async getCategory(slug: string): Promise<Category> {
    const result = await apiRequest<{ category: Category }>(
      `/categories/${encodeURIComponent(slug)}`,
    );
    return result.category;
  },

  listProducts(query: ShopQuery = {}): Promise<Paginated<Product>> {
    const params: Record<string, string | number | boolean | undefined> = {
      page: query.page,
      limit: query.limit,
      search: query.search?.trim() || undefined,
      category: query.category || undefined,
      sort: query.sort,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      inStock: query.inStock,
      featured: query.featured,
    };
    return apiRequest<Paginated<Product>>(`/products${buildQuery(params)}`);
  },

  getProduct(slug: string): Promise<ProductDetailData> {
    return apiRequest<ProductDetailData>(`/products/${encodeURIComponent(slug)}`);
  },
};
