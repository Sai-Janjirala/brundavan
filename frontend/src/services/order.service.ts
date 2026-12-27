import { apiRequest, buildQuery } from '../lib/api';
import type {
  CreateOrderPayload,
  CreateOrderResult,
  Order,
  OrderStatus,
  Paginated,
} from '../types';

export interface MyOrdersQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
}

export const orderService = {
  createOrder(payload: CreateOrderPayload, idempotencyKey?: string): Promise<CreateOrderResult> {
    const body: CreateOrderPayload = idempotencyKey
      ? { ...payload, idempotencyKey }
      : payload;
    return apiRequest<CreateOrderResult>('/orders', {
      method: 'POST',
      body,
    });
  },

  listMine(query: MyOrdersQuery = {}): Promise<Paginated<Order>> {
    return apiRequest<Paginated<Order>>(
      `/orders${buildQuery({
        page: query.page,
        limit: query.limit ?? 10,
        status: query.status,
      })}`,
    );
  },

  async getMine(orderId: string): Promise<Order> {
    const result = await apiRequest<{ order: Order }>(`/orders/${encodeURIComponent(orderId)}`);
    return result.order;
  },

  async cancel(orderId: string, reason?: string): Promise<Order> {
    const result = await apiRequest<{ order: Order }>(
      `/orders/${encodeURIComponent(orderId)}/cancel`,
      {
        method: 'POST',
        body: reason?.trim() ? { reason: reason.trim() } : {},
      },
    );
    return result.order;
  },
};
