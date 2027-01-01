export function formatCurrency(value: number | null | undefined): string {
  const amount = Number(value) || 0;
  const hasPaise = Math.abs(amount - Math.round(amount)) > 0.004;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
  })}`;
}

export function getDiscount(mrp: number, price: number) {
  if (!Number.isFinite(mrp) || !Number.isFinite(price) || price < 0 || price >= mrp) return null;

  const savings = (Math.round(mrp * 100) - Math.round(price * 100)) / 100;
  if (savings <= 0) return null;
  const percent = Math.round((savings / mrp) * 100);
  const label = percent === 0 ? '<1% OFF' : percent === 100 && price > 0 ? '>99% OFF' : `${percent}% OFF`;
  return { savings, label };
}

function toDate(value: string | number | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | number | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: string | number | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return '—';
  return `${date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}, ${date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

export function formatShortDateTime(value: string | number | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function createIdempotencyKey(): string {
  const cryptoApi = typeof crypto !== 'undefined' ? crypto : undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return `bf-${cryptoApi.randomUUID()}`;
  }
  const random = Math.random().toString(36).slice(2, 12);
  return `bf-${Date.now().toString(36)}-${random}-${Math.random().toString(36).slice(2, 8)}`;
}

export function initialsOf(name: string | undefined | null): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'B';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function customerWhatsAppUrl(
  phone: string | null | undefined,
  message = '',
): string {
  const digits = String(phone || '').replace(/\D/g, '');
  let number = digits;
  if (digits.length === 11 && digits.startsWith('0')) number = `91${digits.slice(1)}`;
  else if (digits.length === 10) number = `91${digits}`;
  else if (digits.length === 13 && digits.startsWith('091')) number = digits.slice(1);
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${number}${query}`;
}

export function clampQuantity(value: number, stock: number, maxPerItem = 10): number {
  const safeStock = Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0;
  const upper = Math.max(0, Math.min(safeStock, maxPerItem));
  const quantity = Math.floor(Number(value) || 0);
  return Math.min(Math.max(quantity, 1), Math.max(upper, 1));
}
