import { apiRequest } from '../lib/api';
import type { ShipmentTracking } from '../types';

export const shippingService = {
  async track(awb: string): Promise<ShipmentTracking> {
    const result = await apiRequest<{ tracking: ShipmentTracking }>(
      `/shipping/track/${encodeURIComponent(awb.trim())}`,
    );
    return result.tracking;
  },
};
