function trimTrailingSlash(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function normalizeApiBaseUrl(value: string): string {
  const normalized = trimTrailingSlash(value);
  if (!/^https?:\/\/[^\s/]+/i.test(normalized)) {
    throw new Error('VITE_API_BASE_URL must be an absolute http(s) URL including /api.');
  }
  return normalized;
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

const whatsappDigits = digitsOnly(import.meta.env.VITE_WHATSAPP_NUMBER || '919876543210');

export const env = {
  apiBaseUrl: normalizeApiBaseUrl(
    import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : ''),
  ),
  googleClientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim(),
  razorpayKeyId: (import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim(),
  brandName: (import.meta.env.VITE_BRAND_NAME || 'Brundavan Fashions').trim(),
  whatsappNumber: whatsappDigits || '919876543210',
  storePhone: (import.meta.env.VITE_STORE_PHONE || '+919876543210').trim(),
  storeEmail: (import.meta.env.VITE_STORE_EMAIL || 'hello@brundavanfashions.in').trim(),
  storeAddress: (
    import.meta.env.VITE_STORE_ADDRESS ||
    'Chowrastha, Hanamkonda, Warangal, Telangana 506001'
  ).trim(),
};

export const MAX_QTY_PER_ITEM = 10;

export const FALLBACK_PAYMENT_SETTINGS = {
  shippingFee: 0,
  freeShippingThreshold: 1999,
  codFee: 0,
};

export function whatsappUrl(message: string): string {
  return `https://wa.me/${env.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function storePhoneHref(): string {
  const cleaned = env.storePhone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export function storePhoneDisplay(): string {
  return env.storePhone;
}
