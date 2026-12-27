export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; contact?: string; email?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    confirm_close?: boolean;
  };
}

interface RazorpayInstance {
  open: () => void;
  close: () => void;
  on: (event: string, callback: (response: unknown) => void) => void;
}

type RazorpayConstructor = new (options: RazorpayCheckoutOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

export function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout is only available in the browser.'));
  }
  if (window.Razorpay) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Could not load the Razorpay checkout. Please try again.')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve();
      else reject(new Error('Could not load the Razorpay checkout. Please try again.'));
    };
    script.onerror = () =>
      reject(new Error('Could not load the Razorpay checkout. Check your connection and try again.'));
    document.body.appendChild(script);
  });
}

export interface OpenRazorpayParams {
  keyId: string;
  amountPaise: number;
  currency: string;
  name: string;
  description: string;
  orderId: string;
  prefill?: { name?: string; contact?: string; email?: string };
  notes?: Record<string, string>;
}

function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

export async function openRazorpayCheckout(
  params: OpenRazorpayParams,
): Promise<RazorpaySuccessResponse> {
  await loadRazorpayScript();
  const Razorpay = window.Razorpay;
  if (!Razorpay) {
    throw namedError('RazorpayLoadError', 'Could not load the Razorpay checkout. Please try again.');
  }

  return new Promise<RazorpaySuccessResponse>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    const instance = new Razorpay({
      key: params.keyId,
      amount: params.amountPaise,
      currency: params.currency,
      name: params.name,
      description: params.description,
      order_id: params.orderId,
      prefill: params.prefill,
      notes: params.notes,
      theme: { color: '#4A0E5C' },
      handler: (response) => finish(() => resolve(response)),
      modal: {
        escape: true,
        confirm_close: true,
        ondismiss: () =>
          finish(() =>
            reject(
              namedError(
                'RazorpayDismissedError',
                'Payment window closed before completing the payment.',
              ),
            ),
          ),
      },
    });

    instance.on('payment.failed', (payload) => {
      const response = payload as { error?: { description?: string } } | undefined;
      const message =
        response?.error?.description || 'The payment could not be completed. Please try again.';
      finish(() => {
        try {
          instance.close();
        } catch {
          // Ignore close failures after a payment error.
        }
        reject(namedError('RazorpayPaymentError', message));
      });
    });

    instance.open();
  });
}
