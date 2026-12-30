import { apiRequest, buildQuery } from '../lib/api';
import { clearCatalogCache } from './catalog.service';
import type {
  AdminCategoryPayload,
  AdminOrdersQuery,
  AdminProductPayload,
  AdminProductQuery,
  Category,
  CreateShipmentPayload,
  DashboardStats,
  InventoryLog,
  InventoryLogsQuery,
  Order,
  Paginated,
  Product,
  ShipmentResponse,
  ShippingStatus,
  StockAdjustPayload,
  UpdateOrderStatusPayload,
  UploadedImage,
} from '../types';

export const adminService = {
  async getStats(days = 30, signal?: AbortSignal): Promise<DashboardStats> {
    const result = await apiRequest<{ stats: DashboardStats }>(
      `/admin/stats${buildQuery({ days })}`,
      { signal },
    );
    return result.stats;
  },

  getInventoryLogs(query: InventoryLogsQuery = {}): Promise<Paginated<InventoryLog>> {
    return apiRequest<Paginated<InventoryLog>>(
      `/admin/inventory-logs${buildQuery({
        page: query.page,
        limit: query.limit ?? 20,
        product: query.product,
        type: query.type,
      })}`,
    );
  },

  uploadImage(file: File, folder: 'products' | 'categories' = 'products'): Promise<UploadedImage> {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('folder', folder);
    return apiRequest<{ image: UploadedImage }>('/admin/uploads', {
      method: 'POST',
      body: formData,
    }).then((result) => result.image);
  },

  async listCategories(): Promise<Category[]> {
    const result = await apiRequest<{ categories: Category[] }>('/admin/categories');
    return result.categories || [];
  },

  async getCategory(id: string): Promise<Category> {
    const result = await apiRequest<{ category: Category }>(
      `/admin/categories/${encodeURIComponent(id)}`,
    );
    return result.category;
  },

  async createCategory(payload: AdminCategoryPayload): Promise<Category> {
    const result = await apiRequest<{ category: Category }>('/admin/categories', {
      method: 'POST',
      body: payload,
    });
    clearCatalogCache();
    return result.category;
  },

  async updateCategory(id: string, payload: Partial<AdminCategoryPayload>): Promise<Category> {
    const result = await apiRequest<{ category: Category }>(
      `/admin/categories/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload },
    );
    clearCatalogCache();
    return result.category;
  },

  async deleteCategory(id: string): Promise<{ id: string }> {
    const result = await apiRequest<{ id: string }>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    clearCatalogCache();
    return result;
  },

  listProducts(query: AdminProductQuery = {}): Promise<Paginated<Product>> {
    return apiRequest<Paginated<Product>>(
      `/admin/products${buildQuery({
        page: query.page,
        limit: query.limit ?? 20,
        search: query.search?.trim() || undefined,
        category: query.category || undefined,
        sort: query.sort,
        isActive: query.isActive,
        isFeatured: query.isFeatured,
        lowStock: query.lowStock,
        outOfStock: query.outOfStock,
      })}`,
    );
  },

  async getProduct(id: string): Promise<Product> {
    const result = await apiRequest<{ product: Product }>(
      `/admin/products/${encodeURIComponent(id)}`,
    );
    return result.product;
  },

  async createProduct(payload: AdminProductPayload): Promise<Product> {
    const result = await apiRequest<{ product: Product }>('/admin/products', {
      method: 'POST',
      body: payload,
    });
    clearCatalogCache();
    return result.product;
  },

  async updateProduct(id: string, payload: Partial<AdminProductPayload>): Promise<Product> {
    const result = await apiRequest<{ product: Product }>(
      `/admin/products/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload },
    );
    clearCatalogCache();
    return result.product;
  },

  async deleteProduct(id: string): Promise<{ id: string }> {
    const result = await apiRequest<{ id: string }>(`/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    clearCatalogCache();
    return result;
  },

  async adjustStock(
    id: string,
    payload: StockAdjustPayload,
  ): Promise<{ product: Product; log: InventoryLog }> {
    const result = await apiRequest<{ product: Product; log: InventoryLog }>(
      `/admin/products/${encodeURIComponent(id)}/stock`,
      { method: 'PATCH', body: payload },
    );
    clearCatalogCache();
    return result;
  },

  listOrders(query: AdminOrdersQuery = {}): Promise<Paginated<Order>> {
    return apiRequest<Paginated<Order>>(
      `/admin/orders${buildQuery({
        page: query.page,
        limit: query.limit ?? 20,
        status: query.status,
        paymentStatus: query.paymentStatus,
        paymentMethod: query.paymentMethod,
        search: query.search?.trim() || undefined,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        sort: query.sort,
      })}`,
    );
  },

  async getOrder(id: string): Promise<Order> {
    const result = await apiRequest<{ order: Order }>(`/admin/orders/${encodeURIComponent(id)}`);
    return result.order;
  },

  async updateOrderStatus(id: string, payload: UpdateOrderStatusPayload): Promise<Order> {
    const result = await apiRequest<{ order: Order }>(
      `/admin/orders/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: payload },
    );
    return result.order;
  },

  createOrderShipment(
    id: string,
    payload: CreateShipmentPayload = {},
  ): Promise<ShipmentResponse> {
    return apiRequest<ShipmentResponse>(
      `/admin/orders/${encodeURIComponent(id)}/shipment`,
      { method: 'POST', body: payload },
    );
  },

  retryOrderLabel(id: string): Promise<ShipmentResponse> {
    return apiRequest<ShipmentResponse>(
      `/admin/orders/${encodeURIComponent(id)}/shipment/label`,
      { method: 'POST', body: {} },
    );
  },

  getShippingStatus(): Promise<ShippingStatus> {
    return apiRequest<ShippingStatus>('/admin/shipping/status');
  },
};
