import { apiRequest } from '../lib/api';
import type { Order, PaymentConfig, RazorpayVerifyPayload } from '../types';

export const paymentService = {
  getConfig(): Promise<PaymentConfig> {
    return apiRequest<PaymentConfig>('/payments/config');
  },

  async verify(payload: RazorpayVerifyPayload): Promise<Order> {
    const result = await apiRequest<{ order: Order }>('/payments/verify', {
      method: 'POST',
      body: payload,
    });
    return result.order;
  },
};
