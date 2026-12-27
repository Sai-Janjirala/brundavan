import type { Address, AddressInput, ShippingAddressInput } from '../types';
import { normalizePhoneInput, normalizePincodeInput } from './validation';
import type { AddressFormValues } from './validation';

export function addressToForm(address: Address): AddressFormValues {
  return {
    label: address.label || 'Home',
    fullName: address.fullName || '',
    phone: normalizePhoneInput(address.phone || ''),
    line1: address.line1 || '',
    line2: address.line2 || '',
    landmark: address.landmark || '',
    city: address.city || '',
    state: address.state || 'Telangana',
    pincode: normalizePincodeInput(address.pincode || ''),
  };
}

export function formToAddressInput(values: AddressFormValues): AddressInput {
  return {
    label: values.label.trim() || 'Home',
    fullName: values.fullName.trim(),
    phone: normalizePhoneInput(values.phone).trim(),
    line1: values.line1.trim(),
    line2: values.line2.trim(),
    landmark: values.landmark.trim(),
    city: values.city.trim(),
    state: values.state.trim(),
    pincode: normalizePincodeInput(values.pincode).trim(),
  };
}

export function formToShippingAddress(values: AddressFormValues): ShippingAddressInput {
  const { label: _label, ...shipping } = formToAddressInput(values);
  void _label;
  return shipping;
}

export function formatAddressLine(
  address: Pick<Address, 'line1' | 'city' | 'state' | 'pincode'> &
    Partial<Pick<Address, 'line2' | 'landmark'>>,
): string {
  return [address.line1, address.line2, address.landmark, address.city, address.state, address.pincode]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(', ');
}

export function formatShortAddress(
  address: Pick<Address, 'city' | 'state' | 'pincode'>,
): string {
  return [address.city, address.state, address.pincode].filter(Boolean).join(', ');
}
