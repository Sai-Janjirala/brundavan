export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
export const PINCODE_REGEX = /^[1-8]\d{5}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface AddressFormValues {
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export type AddressFormErrors = Partial<Record<keyof AddressFormValues, string>>;

export const EMPTY_ADDRESS_FORM: AddressFormValues = {
  label: 'Home',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  state: 'Telangana',
  pincode: '',
};

export function normalizePhoneInput(value: string): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith('091')) return digits.slice(3);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function normalizePincodeInput(value: string): string {
  return String(value || '').replace(/[\s-]/g, '').slice(0, 6);
}

export function validateAddress(values: AddressFormValues): AddressFormErrors {
  const errors: AddressFormErrors = {};
  const fullName = values.fullName.trim();
  if (fullName.length < 2) errors.fullName = 'Please enter your full name.';
  else if (fullName.length > 80) errors.fullName = 'Full name cannot exceed 80 characters.';

  if (!INDIAN_PHONE_REGEX.test(normalizePhoneInput(values.phone))) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }

  if (!values.line1.trim()) errors.line1 = 'House / flat and street are required.';
  else if (values.line1.trim().length > 150) errors.line1 = 'Address line 1 is too long.';

  if (values.line2.trim().length > 150) errors.line2 = 'Address line 2 is too long.';
  if (values.landmark.trim().length > 100) errors.landmark = 'Landmark is too long.';

  if (!values.city.trim()) errors.city = 'City or town is required.';
  else if (values.city.trim().length > 60) errors.city = 'City name is too long.';

  if (!values.state.trim()) errors.state = 'State is required.';
  else if (values.state.trim().length > 60) errors.state = 'State name is too long.';

  if (!PINCODE_REGEX.test(normalizePincodeInput(values.pincode))) {
    errors.pincode = 'Enter a valid 6-digit Indian pincode.';
  }

  if (values.label.trim().length > 30) errors.label = 'Label cannot exceed 30 characters.';

  return errors;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return 'Email is required.';
  if (!EMAIL_REGEX.test(email)) return 'Enter a valid email address.';
  if (email.length > 254) return 'Email address is too long.';
  return null;
}

export function validateName(value: string): string | null {
  const name = value.trim();
  if (name.length < 2) return 'Name must be at least 2 characters.';
  if (name.length > 80) return 'Name cannot exceed 80 characters.';
  return null;
}

export function validatePassword(value: string): string | null {
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (value.length > 128) return 'Password cannot exceed 128 characters.';
  return null;
}

export function validateOtp(value: string): string | null {
  if (!/^\d{6}$/.test(value.trim())) return 'Enter the 6-digit OTP code.';
  return null;
}

export function validationErrorFromFields(errors: AddressFormErrors): string | null {
  const keys = Object.keys(errors) as (keyof AddressFormValues)[];
  if (keys.length === 0) return null;
  return errors[keys[0]] || 'Please check the highlighted fields.';
}
