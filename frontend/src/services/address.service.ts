import { apiRequest } from '../lib/api';
import type { Address, AddressInput } from '../types';

export interface AddressMutationResult {
  address: Address;
  addresses: Address[];
}

function addressPayload(input: AddressInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    label: input.label?.trim() || 'Home',
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    line1: input.line1.trim(),
    line2: input.line2?.trim() || '',
    landmark: input.landmark?.trim() || '',
    city: input.city.trim(),
    state: input.state.trim(),
    pincode: input.pincode.trim(),
  };
  if (input.isDefault !== undefined) payload.isDefault = input.isDefault;
  return payload;
}

export const addressService = {
  async list(): Promise<Address[]> {
    const result = await apiRequest<{ addresses: Address[] }>('/users/addresses');
    return result.addresses || [];
  },

  add(input: AddressInput): Promise<AddressMutationResult> {
    return apiRequest<AddressMutationResult>('/users/addresses', {
      method: 'POST',
      body: addressPayload(input),
    });
  },

  update(id: string, input: Partial<AddressInput>): Promise<AddressMutationResult> {
    const payload: Record<string, unknown> = {};
    if (input.label !== undefined) payload.label = input.label.trim() || 'Home';
    if (input.fullName !== undefined) payload.fullName = input.fullName.trim();
    if (input.phone !== undefined) payload.phone = input.phone.trim();
    if (input.line1 !== undefined) payload.line1 = input.line1.trim();
    if (input.line2 !== undefined) payload.line2 = input.line2.trim();
    if (input.landmark !== undefined) payload.landmark = input.landmark.trim();
    if (input.city !== undefined) payload.city = input.city.trim();
    if (input.state !== undefined) payload.state = input.state.trim();
    if (input.pincode !== undefined) payload.pincode = input.pincode.trim();
    if (input.isDefault !== undefined) payload.isDefault = input.isDefault;

    return apiRequest<AddressMutationResult>(`/users/addresses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  },

  async remove(id: string): Promise<Address[]> {
    const result = await apiRequest<{ addresses: Address[] }>(
      `/users/addresses/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    return result.addresses || [];
  },
};
