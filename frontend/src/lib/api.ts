import type { ApiEnvelope, ApiFieldError } from '../types';
import { env } from './config';

export const TOKEN_STORAGE_KEY = 'bf_token';
export const USER_STORAGE_KEY = 'bf_user';

export class ApiError extends Error {
  status: number;
  code?: string;
  errors: ApiFieldError[];

  constructor(
    message: string,
    status = 0,
    options: { code?: string; errors?: ApiFieldError[] } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options.code;
    this.errors = options.errors || [];
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private mode; auth still works in memory.
  }
}

export function readStoredUser<T>(): T | null {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeStoredUser(user: unknown | null): void {
  try {
    if (user) window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

type QueryValue = string | number | boolean | null | undefined;

export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

// --- Render free-tier cold-start resilience ---------------------------------
// The backend sleeps when idle and can take ~30-50s to wake. Safe (GET)
// requests get a generous per-attempt timeout plus bounded retries so the
// first visit succeeds instead of erroring. Mutations are never auto-retried,
// so orders/products can never be duplicated by a retry.
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_GET_RETRIES = 2;
const RETRY_BACKOFF_MS = [1_000, 2_500];
const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const WAKING_BANNER_DELAY_MS = 3_500;

// "Waking up" banner state: true while any request has been in flight
// longer than WAKING_BANNER_DELAY_MS. Clears when requests settle.
let slowRequestCount = 0;
const wakingListeners = new Set<(waking: boolean) => void>();

export function onServerWakingChange(listener: (waking: boolean) => void): () => void {
  wakingListeners.add(listener);
  listener(slowRequestCount > 0);
  return () => wakingListeners.delete(listener);
}

function setSlowRequest(delta: number) {
  const was = slowRequestCount > 0;
  slowRequestCount = Math.max(0, slowRequestCount + delta);
  const is = slowRequestCount > 0;
  if (was !== is) wakingListeners.forEach((listener) => listener(is));
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

async function fetchOnce(
  path: string,
  init: { method: string; headers: Record<string, string>; body?: BodyInit },
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal?.aborted) controller.abort(externalSignal.reason);
  else externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timeout = setTimeout(() => controller.abort(new Error('REQUEST_TIMEOUT')), REQUEST_TIMEOUT_MS);
  let markedSlow = false;
  const slowTimer = setTimeout(() => {
    markedSlow = true;
    setSlowRequest(1);
  }, WAKING_BANNER_DELAY_MS);
  try {
    return await fetch(`${env.apiBaseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      credentials: 'include',
    });
  } finally {
    clearTimeout(timeout);
    clearTimeout(slowTimer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    if (markedSlow) setSlowRequest(-1);
  }
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, signal } = options;
  const requestHeaders: Record<string, string> = { Accept: 'application/json', ...headers };
  const token = getStoredToken();
  if (token) requestHeaders.Authorization = `Bearer ${token}`;

  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) {
    requestBody = body;
  } else if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  const maxAttempts = method === 'GET' ? MAX_GET_RETRIES + 1 : 1;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) await sleep(RETRY_BACKOFF_MS[attempt - 1] ?? 2_500, signal);
    let response: Response;
    try {
      response = await fetchOnce(path, { method, headers: requestHeaders, body: requestBody }, signal);
    } catch (error) {
      // Caller-initiated abort: never retry, surface as-is.
      if (signal?.aborted) throw error;
      lastError = new ApiError(
        'Unable to reach the store right now. Please check your connection and try again.',
        0,
        { code: 'NETWORK_ERROR' },
      );
      continue;
    }

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      if (RETRYABLE_STATUSES.has(response.status) && attempt < maxAttempts - 1) {
        lastError = new ApiError('Store server is waking up. Please try again shortly.', response.status, {
          code: 'SERVER_WAKING',
        });
        continue;
      }
      const errorPayload =
        payload && typeof payload === 'object'
          ? (payload as { message?: string; code?: string; errors?: ApiFieldError[] })
          : {};
      const message =
        errorPayload.message ||
        (response.status >= 500
          ? 'Something went wrong on our side. Please try again shortly.'
          : 'Request failed. Please try again.');
      const error = new ApiError(message, response.status, {
        code: errorPayload.code,
        errors: Array.isArray(errorPayload.errors) ? errorPayload.errors : [],
      });
      if (response.status === 401 && token) {
        window.dispatchEvent(new Event('bf-unauthorized'));
      }
      throw error;
    }

    const envelope = payload as ApiEnvelope<T> | null;
    if (!envelope || typeof envelope !== 'object' || !('data' in envelope)) {
      return payload as T;
    }
    return envelope.data;
  }

  throw lastError ?? new ApiError('Unable to reach the store right now.', 0, { code: 'NETWORK_ERROR' });
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

export function fieldErrorMap(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const map: Record<string, string> = {};
  for (const item of error.errors) {
    if (item?.field && item?.message && !map[item.field]) map[item.field] = item.message;
  }
  return map;
}
