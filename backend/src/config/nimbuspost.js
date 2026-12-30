import crypto from 'node:crypto';

import config from './env.js';
import ApiError from '../utils/ApiError.js';

const REQUEST_TIMEOUT_MS = 20000;
const WAREHOUSE_CACHE_TTL_MS = 5 * 60 * 1000;
const PLACEHOLDER_PATTERN = /(replace-with|change[-_]?me|placeholder|<[^>]+>|xxxxx|^your[-_])/i;

let warehouseCache = null;
let warehouseRequest = null;

function redactSecrets(value) {
  let text = String(value ?? '');
  const secrets = [
    config.nimbuspost.apiKey,
    config.nimbuspost.apiSecret,
    config.nimbuspost.webhookSecret,
  ].filter((secret) => typeof secret === 'string' && secret.length >= 4);
  for (const secret of secrets) {
    text = text.split(secret).join('[redacted]');
  }
  return text;
}

function nimbusPostCredentials() {
  return {
    apiKey: config.nimbuspost.apiKey,
    apiSecret: config.nimbuspost.apiSecret,
  };
}

export function isNimbusPostConfigured() {
  const { apiKey, apiSecret } = nimbusPostCredentials();
  return Boolean(
    apiKey &&
      apiSecret &&
      !PLACEHOLDER_PATTERN.test(apiKey) &&
      !PLACEHOLDER_PATTERN.test(apiSecret),
  );
}

export function isNimbusPostWarehouseConfigured() {
  const name = config.nimbuspost.warehouseName;
  return Boolean(name && !PLACEHOLDER_PATTERN.test(name));
}

export function isNimbusPostWebhookConfigured() {
  const secret = config.nimbuspost.webhookSecret;
  return Boolean(secret && !PLACEHOLDER_PATTERN.test(secret));
}

export function getNimbusPostStatus() {
  return {
    configured: isNimbusPostConfigured(),
    warehouseConfigured: isNimbusPostWarehouseConfigured(),
    warehouseName: isNimbusPostWarehouseConfigured() ? config.nimbuspost.warehouseName : '',
    pickupPincode: config.nimbuspost.pickupPincode || '',
    webhookConfigured: isNimbusPostWebhookConfigured(),
    baseUrl: config.nimbuspost.baseUrl,
    blockedCouriers: [...config.nimbuspost.blockedCouriers],
    preferredCouriers: [...config.nimbuspost.preferredCouriers],
  };
}

export function resetNimbusPostCache() {
  warehouseCache = null;
  warehouseRequest = null;
}

export function verifyNimbusPostWebhookSignature({ rawBody, signature }) {
  const secret = config.nimbuspost.webhookSecret;
  if (!secret || !rawBody || typeof signature !== 'string') return false;
  try {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const received = signature.trim().replace(/^sha256=/i, '').toLowerCase();
    const expectedBuffer = Buffer.from(expected, 'utf8');
    const receivedBuffer = Buffer.from(received, 'utf8');
    return (
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    );
  } catch {
    return false;
  }
}

function assertNimbusPostConfigured({ requireWarehouse = false } = {}) {
  if (!isNimbusPostConfigured()) {
    throw ApiError.serviceUnavailable(
      'NimbusPost shipping is not configured. Add NIMBUSPOST_API_KEY and NIMBUSPOST_API_SECRET to backend/.env.',
    );
  }
  if (requireWarehouse && !isNimbusPostWarehouseConfigured()) {
    throw ApiError.serviceUnavailable(
      'NimbusPost warehouse is not configured. Add NIMBUSPOST_WAREHOUSE_NAME to backend/.env.',
    );
  }
}

function collectErrorMessage(value, messages, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed) messages.push(trimmed);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 8)) collectErrorMessage(item, messages, depth + 1);
    return;
  }
  if (typeof value !== 'object') return;

  for (const key of ['detail', 'message', 'title', 'description', 'msg', 'reason']) {
    if (typeof value[key] === 'string' && value[key].trim()) messages.push(value[key].trim());
  }
  for (const key of ['error', 'errors', 'details']) {
    if (value[key] !== undefined) collectErrorMessage(value[key], messages, depth + 1);
  }
}

function extractProviderMessage(payload, status) {
  const messages = [];
  if (typeof payload === 'string') {
    messages.push(payload);
  } else if (payload && typeof payload === 'object') {
    collectErrorMessage(payload, messages);
  }
  const unique = [...new Set(messages.filter(Boolean))];
  if (unique.length > 0) return redactSecrets(unique.join('; ')).slice(0, 400);
  return `NimbusPost request failed (HTTP ${status}).`;
}

function buildUrl(path, query) {
  const base = config.nimbuspost.baseUrl.replace(/\/+$/, '');
  const normalizedPath = String(path || '').replace(/^\/+/, '');
  const url = new URL(`${base}/${normalizedPath}`);
  if (query && typeof query === 'object') {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url;
}

export async function nimbusPostRequest(method, path, { body, query } = {}) {
  assertNimbusPostConfigured();
  const { apiKey, apiSecret } = nimbusPostCredentials();
  const url = buildUrl(path, query);
  const httpMethod = String(method || 'GET').toUpperCase();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  let rawText = '';
  try {
    response = await fetch(url, {
      method: httpMethod,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'x-api-secret': apiSecret,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    rawText = await response.text();
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw ApiError.badGateway('NimbusPost API request timed out. Please try again.');
    }
    throw ApiError.badGateway('NimbusPost API is temporarily unavailable. Please try again.');
  } finally {
    clearTimeout(timeout);
  }

  let payload = null;
  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }
  }

  if (!response.ok || payload?.success === false || payload?.status === false) {
    if (response.status === 404) {
      throw ApiError.notFound(extractProviderMessage(payload, response.status));
    }
    if (response.status === 401 || response.status === 403) {
      throw ApiError.badGateway(
        'NimbusPost authentication failed. Check the API key and secret configured on the server.',
      );
    }
    throw ApiError.badGateway(extractProviderMessage(payload, response.status));
  }

  if (payload === null) {
    if (rawText.trim()) {
      throw ApiError.badGateway('NimbusPost returned an invalid response.');
    }
    return {};
  }

  return payload;
}

function extractList(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const candidates = [
    payload.data,
    payload.warehouses,
    payload.data?.warehouses,
    payload.data?.items,
    payload.data?.results,
    payload.items,
    payload.results,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

function normalizeWarehouse(raw) {
  const item = raw && typeof raw === 'object' ? raw : {};
  const address = item.address && typeof item.address === 'object' ? item.address : {};
  const nested = item.warehouse && typeof item.warehouse === 'object' ? item.warehouse : {};

  const id =
    item.warehouse_id ??
    item.warehouseId ??
    item.id ??
    item._id ??
    nested.id ??
    nested.warehouse_id;
  const name =
    item.name ??
    item.display_name ??
    item.displayName ??
    item.warehouse_name ??
    item.warehouseName ??
    nested.name ??
    nested.warehouse_name;
  const rawPincode =
    item.pincode ??
    item.pin_code ??
    item.pinCode ??
    item.postal_code ??
    item.postalCode ??
    item.zipcode ??
    item.zip_code ??
    address.pincode ??
    address.pin_code ??
    address.postal_code ??
    address.zipcode ??
    nested.pincode ??
    nested.pin_code ??
    nested.postal_code;
  const pincode = String(rawPincode ?? '').replace(/[\s-]/g, '');

  return {
    id: id === undefined || id === null ? '' : String(id).trim(),
    name: String(name ?? '').trim(),
    pincode: /^\d{6}$/.test(pincode) ? pincode : '',
  };
}

function normalizeWarehouseName(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export async function getRegisteredWarehouse({ force = false } = {}) {
  assertNimbusPostConfigured({ requireWarehouse: true });
  const wantedName = config.nimbuspost.warehouseName;
  const now = Date.now();

  if (
    !force &&
    warehouseCache &&
    warehouseCache.name === wantedName &&
    warehouseCache.expiresAt > now
  ) {
    return warehouseCache.warehouse;
  }

  if (!force && warehouseRequest && warehouseRequest.name === wantedName) {
    return warehouseRequest.promise;
  }

  const request = (async () => {
    try {
      const payload = await nimbusPostRequest('GET', 'warehouses');
      const warehouses = extractList(payload)
        .map(normalizeWarehouse)
        .filter((warehouse) => warehouse.id && warehouse.name);

      const wanted = normalizeWarehouseName(wantedName);
      const match = warehouses.find(
        (warehouse) => normalizeWarehouseName(warehouse.name) === wanted,
      );
      if (!match) {
        throw new ApiError(
          502,
          `NimbusPost warehouse "${wantedName}" was not found in the registered account.`,
          { code: 'NIMBUSPOST_WAREHOUSE_NOT_FOUND' },
        );
      }

      warehouseCache = {
        name: wantedName,
        warehouse: match,
        expiresAt: Date.now() + WAREHOUSE_CACHE_TTL_MS,
      };
      return match;
    } catch (error) {
      // Never keep (or preserve) a warehouse cache entry when the lookup fails.
      warehouseCache = null;
      throw error;
    }
  })();

  warehouseRequest = { name: wantedName, promise: request };
  try {
    return await request;
  } finally {
    if (warehouseRequest?.promise === request) {
      warehouseRequest = null;
    }
  }
}

export async function resolveOriginPincode() {
  if (config.nimbuspost.pickupPincode) return config.nimbuspost.pickupPincode;
  const warehouse = await getRegisteredWarehouse();
  if (!warehouse.pincode) {
    throw ApiError.serviceUnavailable(
      'Origin pincode is missing for the registered NimbusPost warehouse. Set NIMBUSPOST_PICKUP_PINCODE in backend/.env.',
    );
  }
  return warehouse.pincode;
}

export default {
  isNimbusPostConfigured,
  isNimbusPostWarehouseConfigured,
  isNimbusPostWebhookConfigured,
  getNimbusPostStatus,
  nimbusPostRequest,
  getRegisteredWarehouse,
  resolveOriginPincode,
  resetNimbusPostCache,
  verifyNimbusPostWebhookSignature,
};
