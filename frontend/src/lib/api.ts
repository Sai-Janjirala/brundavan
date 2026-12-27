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

  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers: requestHeaders,
      body: requestBody,
      signal,
      credentials: 'include',
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(
      'Unable to reach the store right now. Please check your connection and try again.',
      0,
      { code: 'NETWORK_ERROR' },
    );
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
