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
const SCRIPT_TIMEOUT_MS = 15000;
let scriptLoadPromise: Promise<void> | null = null;

function injectRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    let settled = false;

    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      callback();
    };

    const fail = () => {
      script.remove();
      reject(
        new Error(
          'Could not load the Razorpay checkout. Please disable ad blockers or check your connection and try again.',
        ),
      );
    };

    const timer = window.setTimeout(() => finish(fail), SCRIPT_TIMEOUT_MS);

    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      finish(() => {
        if (window.Razorpay) resolve();
        else {
          script.remove();
          reject(new Error('Could not load the Razorpay checkout. Please try again.'));
        }
      });
    };
    script.onerror = () => finish(fail);
    document.body.appendChild(script);
  });
}

export function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout is only available in the browser.'));
  }
  if (window.Razorpay) return Promise.resolve();

  if (!scriptLoadPromise) {
    scriptLoadPromise = injectRazorpayScript().catch((error) => {
      scriptLoadPromise = null;
      throw error;
    });
  }
  return scriptLoadPromise;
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
