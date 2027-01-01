import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEffect, useId } from 'react';
import type { ReactNode } from 'react';
import type { OrderStatus, PaymentStatus } from '../../types';

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-plum-600">
      <Spinner className="h-7 w-7" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
      {icon ? (
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-plum-100 text-plum-700">
          {icon}
        </div>
      ) : null}
      <h2 className="font-display text-2xl font-bold text-plum-900">{title}</h2>
      {description ? (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-plum-600">{description}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <AlertCircle className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="font-display text-2xl font-bold text-plum-900">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-plum-600">{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn-outline mt-6">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      ) : null}
    </div>
  );
}

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  Placed: 'border-gold-300 bg-gold-100 text-gold-700',
  Packed: 'border-sky-200 bg-sky-50 text-sky-700',
  Shipped: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  Delivered: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Cancelled: 'border-rose-200 bg-rose-50 text-rose-700',
};

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  Pending: 'border-amber-200 bg-amber-50 text-amber-700',
  Paid: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Failed: 'border-rose-200 bg-rose-50 text-rose-700',
  Refunded: 'border-plum-200 bg-plum-50 text-plum-700',
};

export function StatusBadge({
  status,
  kind = 'order',
}: {
  status: OrderStatus | PaymentStatus;
  kind?: 'order' | 'payment';
}) {
  const style =
    kind === 'order'
      ? ORDER_STATUS_STYLES[status as OrderStatus] || ORDER_STATUS_STYLES.Placed
      : PAYMENT_STATUS_STYLES[status as PaymentStatus] || PAYMENT_STATUS_STYLES.Pending;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase ${style}`}
    >
      {status}
    </span>
  );
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  size = 'md',
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
}) {
  const safeMax = Math.max(Number.isFinite(max) ? (max as number) : value, min);
  const buttonClass =
    size === 'sm'
      ? 'flex h-7 w-7 items-center justify-center rounded-full border border-plum-900/15 bg-white text-plum-800 transition hover:bg-plum-50 disabled:cursor-not-allowed disabled:opacity-35'
      : 'flex h-9 w-9 items-center justify-center rounded-full border border-plum-900/15 bg-white text-plum-800 transition hover:bg-plum-50 disabled:cursor-not-allowed disabled:opacity-35';
  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-label="Quantity">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className={buttonClass}
        aria-label="Decrease quantity"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span
        className={`min-w-7 text-center font-bold text-plum-950 ${size === 'sm' ? 'text-sm' : 'text-base'}`}
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(safeMax, value + 1))}
        disabled={value >= safeMax}
        className={buttonClass}
        aria-label="Increase quantity"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const pages: number[] = [];
  const start = Math.max(1, Math.min(page - 1, totalPages - 2));
  const end = Math.min(totalPages, start + 2);
  for (let index = Math.max(1, start); index <= end; index += 1) pages.push(index);

  return (
    <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-plum-900/15 bg-white text-plum-800 transition hover:bg-plum-50 disabled:cursor-not-allowed disabled:opacity-35"
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      {pages[0] > 1 ? <span className="px-1 text-sm text-plum-500">…</span> : null}
      {pages.map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => onChange(item)}
          aria-current={item === page ? 'page' : undefined}
          className={`flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-sm font-bold transition ${
            item === page
              ? 'bg-plum-800 text-white'
              : 'border border-plum-900/15 bg-white text-plum-800 hover:bg-plum-50'
          }`}
        >
          {item}
        </button>
      ))}
      {pages[pages.length - 1] < totalPages ? (
        <span className="px-1 text-sm text-plum-500">…</span>
      ) : null}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-plum-900/15 bg-white text-plum-800 transition hover:bg-plum-50 disabled:cursor-not-allowed disabled:opacity-35"
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    size === 'sm' ? 'max-w-sm' : size === 'lg' ? 'max-w-3xl' : 'max-w-lg';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center overflow-y-auto bg-plum-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`animate-fade-up relative my-auto max-h-[92dvh] overscroll-contain w-full ${widthClass} overflow-y-auto rounded-t-3xl bg-cream-50 shadow-2xl sm:rounded-3xl`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-plum-900/10 bg-cream-50/95 px-5 py-4 backdrop-blur sm:px-6">
          <div>
            <h2 id={titleId} className="font-display text-2xl font-bold text-plum-900">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-sm text-plum-600">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-plum-600 transition hover:bg-plum-100 hover:text-plum-900"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  className = '',
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="label">
        {label}
        {required ? <span className="ml-0.5 text-rani-500">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-plum-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-plum-900/10 bg-white">
      <div className="skeleton aspect-[4/5] w-full" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-3 w-1/3 rounded-full" />
        <div className="skeleton h-4 w-4/5 rounded-full" />
        <div className="skeleton h-4 w-1/2 rounded-full" />
        <div className="skeleton h-9 w-full rounded-full" />
      </div>
    </div>
  );
}
