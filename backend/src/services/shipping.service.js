import config from '../config/env.js';
import { getRegisteredWarehouse, nimbusPostRequest } from '../config/nimbuspost.js';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';
import { round2 } from '../utils/money.js';
import { normalizePhone } from '../utils/phone.js';
import { serializeOrder } from '../utils/serializers.js';

const PINCODE_REGEX = /^[1-8]\d{5}$/;
const AWB_REGEX = /^[A-Za-z0-9-]{4,40}$/;
const DEFAULT_TRACKING_BASE_URL = 'https://track.nimbuspost.com';
const SHIPMENT_LOCK_TTL_MS = 2 * 60 * 1000;
const MAX_TRACKING_EVENTS = 50;

const STATE_ABBREVIATIONS = {
  'andaman and nicobar islands': 'AN',
  'andhra pradesh': 'AP',
  'arunachal pradesh': 'AR',
  assam: 'AS',
  bihar: 'BR',
  chandigarh: 'CH',
  chhattisgarh: 'CT',
  'dadra and nagar haveli and daman and diu': 'DH',
  delhi: 'DL',
  goa: 'GA',
  gujarat: 'GJ',
  haryana: 'HR',
  'himachal pradesh': 'HP',
  'jammu and kashmir': 'JK',
  jharkhand: 'JH',
  karnataka: 'KA',
  kerala: 'KL',
  ladakh: 'LA',
  lakshadweep: 'LD',
  'madhya pradesh': 'MP',
  maharashtra: 'MH',
  manipur: 'MN',
  meghalaya: 'ML',
  mizoram: 'MZ',
  nagaland: 'NL',
  odisha: 'OD',
  puducherry: 'PY',
  punjab: 'PB',
  rajasthan: 'RJ',
  sikkim: 'SK',
  'tamil nadu': 'TN',
  telangana: 'TG',
  tripura: 'TR',
  'uttar pradesh': 'UP',
  uttarakhand: 'UT',
  'west bengal': 'WB',
};

const STATE_ALIASES = {
  orissa: 'odisha',
  pondicherry: 'puducherry',
  pondy: 'puducherry',
  'nct of delhi': 'delhi',
  'delhi nct': 'delhi',
  'new delhi': 'delhi',
  'delhi ncr': 'delhi',
  uttaranchal: 'uttarakhand',
  uttarakhand: 'uttarakhand',
  uttrakhand: 'uttarakhand',
  chattisgarh: 'chhattisgarh',
  chhatisgarh: 'chhattisgarh',
  tamilnadu: 'tamil nadu',
  telengana: 'telangana',
  'j and k': 'jammu and kashmir',
  'j k': 'jammu and kashmir',
  'jammu kashmir': 'jammu and kashmir',
  'andaman and nicobar': 'andaman and nicobar islands',
  'andaman and nicobar island': 'andaman and nicobar islands',
  'dadra and nagar haveli': 'dadra and nagar haveli and daman and diu',
  'daman and diu': 'dadra and nagar haveli and daman and diu',
  'dnh and dd': 'dadra and nagar haveli and daman and diu',
  'dnhdd': 'dadra and nagar haveli and daman and diu',
  'the dadra and nagar haveli and daman and diu': 'dadra and nagar haveli and daman and diu',
};

const STATE_CODE_ALIASES = {
  AN: 'AN',
  AP: 'AP',
  AR: 'AR',
  AS: 'AS',
  BR: 'BR',
  CG: 'CT',
  CH: 'CH',
  CT: 'CT',
  DD: 'DH',
  DH: 'DH',
  DL: 'DL',
  DN: 'DH',
  DNH: 'DH',
  GA: 'GA',
  GJ: 'GJ',
  HP: 'HP',
  HR: 'HR',
  JH: 'JH',
  JK: 'JK',
  KA: 'KA',
  KL: 'KL',
  LA: 'LA',
  LD: 'LD',
  MH: 'MH',
  ML: 'ML',
  MN: 'MN',
  MP: 'MP',
  MZ: 'MZ',
  NL: 'NL',
  OD: 'OD',
  OR: 'OD',
  PB: 'PB',
  PY: 'PY',
  RJ: 'RJ',
  SK: 'SK',
  TG: 'TG',
  TN: 'TN',
  TR: 'TR',
  TS: 'TG',
  UK: 'UT',
  UP: 'UP',
  UT: 'UT',
  WB: 'WB',
};

function normalizeStateKey(state) {
  return String(state || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeIndianState(state) {
  const raw = String(state || '').trim();
  if (!raw) return '';
  const key = normalizeStateKey(raw);
  if (!key) return '';
  const directCode = STATE_CODE_ALIASES[key.toUpperCase()];
  if (directCode) return directCode;
  const canonical = STATE_ALIASES[key] || key;
  return STATE_ABBREVIATIONS[canonical] || '';
}

function unwrapData(payload) {
  if (
    payload &&
    typeof payload === 'object' &&
    !Array.isArray(payload) &&
    payload.data !== undefined
  ) {
    return payload.data;
  }
  return payload;
}

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function pickString(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' || typeof value === 'number') {
      const text = String(value).trim();
      if (text) return text;
    }
  }
  return '';
}

function pickHttpUrl(...values) {
  const value = pickString(...values);
  return /^https?:\/\//i.test(value) ? value : '';
}

function pickNumber(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      const num = Number(value.trim());
      if (Number.isFinite(num)) return num;
    }
  }
  return undefined;
}

function pickDays(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue;
    const direct = Number(value);
    if (Number.isFinite(direct)) return Math.round(direct);
    const match = String(value).match(/\d+/);
    if (match) {
      const days = Number(match[0]);
      if (Number.isFinite(days)) return Math.round(days);
    }
  }
  return undefined;
}

function normalizeCourierToken(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function courierIdentity(courier) {
  const raw = [courier?.courierName, courier?.courierCode, courier?.courierId]
    .filter((value) => value !== undefined && value !== null && String(value).trim() !== '')
    .join(' ');
  return {
    compact: normalizeCourierToken(raw),
    tokens: new Set(raw.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)),
  };
}

function matchesCourierTokens(courier, tokens = []) {
  const identity = courierIdentity(courier);
  if (!identity.compact) return false;
  return tokens.some((rawToken) => {
    const compactToken = normalizeCourierToken(rawToken);
    if (!compactToken) return false;
    if (identity.compact === compactToken) return true;
    if (compactToken.length >= 4 && identity.compact.includes(compactToken)) return true;
    const parts = String(rawToken)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
    return parts.length > 0 && parts.every((part) => identity.tokens.has(part));
  });
}

function parseCourierListInput(value) {
  const raw = Array.isArray(value) ? value.join(',') : value;
  if (typeof raw !== 'string') return [];
  const seen = new Set();
  const tokens = [];
  for (const entry of raw.split(',')) {
    const token = entry.trim().toLowerCase();
    if (!token) continue;
    const key = normalizeCourierToken(token);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    tokens.push(token);
  }
  return tokens;
}

function isBlockedCourier(courier, blocked = config.nimbuspost.blockedCouriers) {
  return matchesCourierTokens(courier, blocked);
}

function isPreferredCourier(courier, preferred = config.nimbuspost.preferredCouriers) {
  return matchesCourierTokens(courier, preferred);
}

function courierPreferenceRank(courier, preferred) {
  for (let index = 0; index < preferred.length; index += 1) {
    if (matchesCourierTokens(courier, [preferred[index]])) return index;
  }
  return Number.POSITIVE_INFINITY;
}

function sortCourierOptions(couriers, preferred = config.nimbuspost.preferredCouriers) {
  return [...couriers].sort((a, b) => {
    const aRank = courierPreferenceRank(a, preferred);
    const bRank = courierPreferenceRank(b, preferred);
    if (aRank !== bRank) return aRank - bRank;
    if (a.totalChargePaise !== b.totalChargePaise) {
      return a.totalChargePaise - b.totalChargePaise;
    }
    const aDays = a.estimatedDays ?? Number.POSITIVE_INFINITY;
    const bDays = b.estimatedDays ?? Number.POSITIVE_INFINITY;
    if (aDays !== bDays) return aDays - bDays;
    return a.courierName.localeCompare(b.courierName);
  });
}

function findDeepValue(source, keys, depth = 0) {
  if (depth > 4 || source === null || source === undefined) return undefined;
  if (Array.isArray(source)) {
    for (const item of source.slice(0, 8)) {
      const found = findDeepValue(item, keys, depth + 1);
      if (found !== undefined && found !== null && found !== '') return found;
    }
    return undefined;
  }
  if (typeof source !== 'object') return undefined;

  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '' && typeof value !== 'object') {
      return value;
    }
  }

  for (const value of Object.values(source)) {
    if (value && typeof value === 'object') {
      const found = findDeepValue(value, keys, depth + 1);
      if (found !== undefined && found !== null && found !== '') return found;
    }
  }
  return undefined;
}

function parseDateValue(value) {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : value > 1e9 ? value * 1000 : null;
    if (ms === null) return null;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const raw = String(value).trim();
  if (!raw) return null;

  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const iso = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}T00:00:00.000Z`;
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toIsoDateString(date) {
  return date ? date.toISOString().slice(0, 10) : null;
}

function dateFromDays(days) {
  if (!Number.isFinite(days) || days < 0) return null;
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + Math.round(days));
  return date;
}

function paiseToRupees(paise) {
  if (paise === undefined || paise === null) return null;
  return round2(Number(paise) / 100);
}

function resolvePackageOptions(options = {}) {
  const numberOption = (value, fallback, { min, max, integer = false, field, label }) => {
    if (value === undefined || value === null || value === '') return fallback;
    const num = Number(value);
    if (
      !Number.isFinite(num) ||
      num < min ||
      num > max ||
      (integer && !Number.isInteger(num))
    ) {
      throw ApiError.unprocessable('Validation failed.', [
        { field, message: `${label} must be between ${min} and ${max}.` },
      ]);
    }
    return num;
  };

  const weightGrams = numberOption(
    options.weightGrams,
    config.nimbuspost.defaultWeightGrams,
    { min: 1, max: 50000, integer: true, field: 'weightGrams', label: 'Weight in grams' },
  );
  const lengthCm = numberOption(options.lengthCm, config.nimbuspost.defaultLengthCm, {
    min: 0.1,
    max: 200,
    field: 'lengthCm',
    label: 'Length in cm',
  });
  const widthCm = numberOption(options.widthCm, config.nimbuspost.defaultWidthCm, {
    min: 0.1,
    max: 200,
    field: 'widthCm',
    label: 'Width in cm',
  });
  const heightCm = numberOption(options.heightCm, config.nimbuspost.defaultHeightCm, {
    min: 0.1,
    max: 200,
    field: 'heightCm',
    label: 'Height in cm',
  });

  return {
    weightGrams: Math.round(weightGrams),
    lengthCm: Math.round(lengthCm * 10) / 10,
    widthCm: Math.round(widthCm * 10) / 10,
    heightCm: Math.round(heightCm * 10) / 10,
  };
}

function normalizeCourierOption(item, fallbackChargeableGrams) {
  const raw = asObject(item);
  const courier = asObject(raw.courier);
  const result = asObject(raw.result);

  const courierId = pickString(
    raw.courierId,
    raw.courier_id,
    courier.id,
    courier.courierId,
    courier.courier_id,
    raw.id,
  );
  if (!courierId) return null;

  const courierName =
    pickString(
      raw.courierName,
      raw.courier_name,
      raw.courierDisplayName,
      raw.courier_display_name,
      courier.name,
      typeof raw.courier === 'string' ? raw.courier : '',
      raw.name,
    ) || 'Courier';
  const courierCode = pickString(raw.courierCode, raw.courier_code, courier.code);
  const courierType = pickString(raw.courierType, raw.courier_type, raw.type);

  const explicitTotalPaise = pickNumber(
    result.totalPaise,
    result.total_paise,
    result.totalAmountPaise,
    result.amountPaise,
    result.pricePaise,
    raw.totalPaise,
    raw.total_paise,
  );
  const totalRupees = pickNumber(
    result.total,
    result.totalAmount,
    result.totalPrice,
    result.total_charges,
    result.totalCharges,
    result.grandTotal,
    result.charges,
    result.rate,
    raw.total,
    raw.totalPrice,
    raw.total_charges,
    raw.totalCharges,
    raw.charges,
    raw.rate,
    raw.price,
  );

  const shippingChargesPaise = pickNumber(
    result.shippingChargesPaise,
    result.shipping_charges_paise,
    result.forwardPaise,
    result.forward_paise,
    raw.shippingChargesPaise,
    raw.forwardPaise,
  );
  const codChargesPaise = pickNumber(
    result.codChargesPaise,
    result.cod_charges_paise,
    result.codPaise,
    raw.codChargesPaise,
    raw.codPaise,
  );
  const surchargesPaise = pickNumber(
    result.surchargesPaise,
    result.surchargePaise,
    result.surcharges_paise,
    raw.surchargesPaise,
    raw.surchargePaise,
  );
  const insurancePaise = pickNumber(
    result.insurancePaise,
    result.insurance_paise,
    raw.insurancePaise,
  );
  const rtoChargesPaise = pickNumber(
    result.rtoChargesPaise,
    result.rto_charges_paise,
    raw.rtoChargesPaise,
  );

  let totalChargePaise = explicitTotalPaise;
  if (totalChargePaise === undefined) {
    if (totalRupees !== undefined) {
      totalChargePaise = Math.round(totalRupees * 100);
    } else if (
      [shippingChargesPaise, codChargesPaise, surchargesPaise].some(
        (value) => value !== undefined,
      )
    ) {
      totalChargePaise =
        (shippingChargesPaise || 0) + (codChargesPaise || 0) + (surchargesPaise || 0);
    } else {
      totalChargePaise = 0;
    }
  }

  const estimatedDays = pickDays(
    raw.tatDays,
    raw.tat_days,
    raw.estimatedDays,
    raw.deliveryDays,
    raw.estimatedDeliveryDays,
    raw.tat,
  );
  const rawEdd = pickString(
    raw.edd,
    raw.estimatedDeliveryDate,
    raw.expectedDeliveryDate,
    raw.etd,
    result.edd,
    result.estimatedDeliveryDate,
  );
  const eddDate = parseDateValue(rawEdd) || dateFromDays(estimatedDays);

  return {
    courierId,
    courierCode,
    courierName,
    courierType,
    estimatedDays: estimatedDays ?? null,
    estimatedDeliveryDate: toIsoDateString(eddDate),
    totalCharge: paiseToRupees(totalChargePaise),
    totalChargePaise: Math.round(totalChargePaise),
    chargeableWeightGrams: Math.round(
      pickNumber(
        result.chargeableGrams,
        result.chargeable_grams,
        raw.chargeableWeightGrams,
        raw.chargeableGrams,
      ) ?? fallbackChargeableGrams,
    ),
    charges: {
      shipping: paiseToRupees(shippingChargesPaise),
      cod: paiseToRupees(codChargesPaise),
      surcharges: paiseToRupees(surchargesPaise),
      insurance: paiseToRupees(insurancePaise),
      rto: paiseToRupees(rtoChargesPaise),
    },
  };
}

async function fetchProviderServiceability({
  pincode,
  weightGrams,
  lengthCm,
  widthCm,
  heightCm,
  paymentMethod,
  orderAmount,
} = {}) {
  const destinationPincode = String(pincode ?? '')
    .trim()
    .replace(/[\s-]/g, '');
  if (!PINCODE_REGEX.test(destinationPincode)) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'pincode', message: 'Enter a valid 6-digit Indian pincode.' },
    ]);
  }

  const pkg = resolvePackageOptions({ weightGrams, lengthCm, widthCm, heightCm });
  const paymentMode = String(paymentMethod || 'prepaid').trim().toLowerCase() === 'cod'
    ? 'cod'
    : 'prepaid';
  const amount = Math.max(0, Number(orderAmount) || 0);
  const orderValuePaise = Math.round(amount * 100);

  const warehouse = await getRegisteredWarehouse();
  const originPincode = config.nimbuspost.pickupPincode || warehouse.pincode;
  if (!originPincode || !PINCODE_REGEX.test(originPincode)) {
    throw ApiError.serviceUnavailable(
      'Origin pincode is missing for the registered NimbusPost warehouse. Set NIMBUSPOST_PICKUP_PINCODE in backend/.env.',
    );
  }

  const payload = await nimbusPostRequest('POST', 'serviceability', {
    body: {
      pickupPincode: originPincode,
      deliveryPincode: destinationPincode,
      paymentMode,
      packages: [
        {
          weight: pkg.weightGrams,
          length: pkg.lengthCm,
          width: pkg.widthCm,
          height: pkg.heightCm,
        },
      ],
      orderValuePaise,
    },
  });

  const data = unwrapData(payload);
  const dataObject = asObject(data);
  const rawAvailable = Array.isArray(data)
    ? data
    : Array.isArray(dataObject.available)
      ? dataObject.available
      : Array.isArray(dataObject.couriers)
        ? dataObject.couriers
        : Array.isArray(dataObject.results)
          ? dataObject.results
          : [];

  const totalChargeableGrams = Math.round(
    pickNumber(
      dataObject.totalChargeableGrams,
      dataObject.total_chargeable_grams,
      dataObject.chargeableGrams,
      dataObject.chargeable_weight,
    ) ?? pkg.weightGrams,
  );

  const couriers = rawAvailable
    .map((item) => normalizeCourierOption(item, totalChargeableGrams))
    .filter(Boolean);

  const rawExcluded = (
    Array.isArray(dataObject.excluded)
      ? dataObject.excluded
      : Array.isArray(dataObject.unavailable)
        ? dataObject.unavailable
        : []
  ).filter((item) => item && typeof item === 'object');
  const unavailableCouriers = rawExcluded.slice(0, 20).map((item) => ({
    courierId: pickString(item.courierId, item.courier_id) || null,
    courierCode: pickString(item.courierCode, item.courier_code) || null,
    courierName:
      pickString(item.courierName, item.courier_name, item.courierDisplayName) || 'Courier',
    reason: pickString(item.reason, item.message, item.detail) || 'UNAVAILABLE',
  }));

  return {
    pincode: destinationPincode,
    originPincode,
    paymentMethod: paymentMode,
    orderAmount: round2(amount),
    package: pkg,
    totalChargeableGrams,
    couriers,
    unavailableCount: rawExcluded.length,
    unavailableCouriers,
  };
}

export async function getServiceability({
  pincode,
  weightGrams,
  lengthCm,
  widthCm,
  heightCm,
  paymentMethod,
  orderAmount,
  excludeCouriers,
  courierId,
} = {}) {
  const data = await fetchProviderServiceability({
    pincode,
    weightGrams,
    lengthCm,
    widthCm,
    heightCm,
    paymentMethod,
    orderAmount,
  });
  const blocked = config.nimbuspost.blockedCouriers;
  const preferred = config.nimbuspost.preferredCouriers;
  const excluded = parseCourierListInput(excludeCouriers);
  const requestedCourierId = pickString(courierId);

  const nonBlocked = data.couriers
    .filter((courier) => !isBlockedCourier(courier, blocked))
    .map((courier) => ({
      ...courier,
      preferred: isPreferredCourier(courier, preferred),
    }));
  const eligible = nonBlocked.filter((courier) => !matchesCourierTokens(courier, excluded));

  let couriers;
  if (requestedCourierId) {
    const match = data.couriers.find(
      (courier) => courier.courierId.toLowerCase() === requestedCourierId.toLowerCase(),
    );
    if (!match) {
      throw new ApiError(422, 'The selected courier is not available for this pincode.', {
        code: 'COURIER_UNAVAILABLE',
        errors: [
          {
            field: 'courierId',
            message: `Courier "${requestedCourierId}" was not returned by NimbusPost for this pincode.`,
          },
        ],
      });
    }
    if (isBlockedCourier(match, blocked)) {
      throw new ApiError(
        422,
        `Courier "${match.courierName}" is blocked by NIMBUSPOST_BLOCKED_COURIERS.`,
        {
          code: 'COURIER_BLOCKED',
          errors: [
            {
              field: 'courierId',
              message: 'This courier is blocked by the server courier blocklist.',
            },
          ],
        },
      );
    }
    if (matchesCourierTokens(match, excluded)) {
      throw new ApiError(422, `Courier "${match.courierName}" was excluded for this request.`, {
        code: 'COURIER_EXCLUDED',
        errors: [
          {
            field: 'courierId',
            message: 'This courier is listed in excludeCouriers.',
          },
        ],
      });
    }
    couriers = [
      {
        ...match,
        preferred: isPreferredCourier(match, preferred),
      },
    ];
  } else {
    couriers = sortCourierOptions(eligible, preferred);
  }

  return {
    serviceable: couriers.length > 0,
    pincode: data.pincode,
    originPincode: data.originPincode,
    paymentMethod: data.paymentMethod,
    orderAmount: data.orderAmount,
    package: data.package,
    totalChargeableGrams: data.totalChargeableGrams,
    couriers,
    selectedCourier: couriers[0] || null,
    blockedCouriers: [...blocked],
    preferredCouriers: [...preferred],
    excludedCouriers: excluded,
    blockedCourierCount: data.couriers.length - nonBlocked.length,
    unavailableCount: data.unavailableCount,
    unavailableCouriers: data.unavailableCouriers,
  };
}

export async function resolveShipmentCourierForOrder(order, options = {}) {
  const shippingAddress = options.shippingAddress || buildShippingAddress(order);
  const pkg = resolvePackageOptions(options);
  const isCod = order.paymentMethod === 'COD';
  const data = await fetchProviderServiceability({
    pincode: shippingAddress.pincode,
    weightGrams: pkg.weightGrams,
    lengthCm: pkg.lengthCm,
    widthCm: pkg.widthCm,
    heightCm: pkg.heightCm,
    paymentMethod: isCod ? 'cod' : 'prepaid',
    orderAmount: Number(order.totalAmount) || 0,
  });

  const blocked = config.nimbuspost.blockedCouriers;
  const preferred = config.nimbuspost.preferredCouriers;
  const excluded = parseCourierListInput(options.excludeCouriers);
  const allCouriers = data.couriers.map((courier) => ({
    ...courier,
    blocked: isBlockedCourier(courier, blocked),
    preferred: isPreferredCourier(courier, preferred),
  }));
  const eligible = sortCourierOptions(
    allCouriers.filter(
      (courier) => !courier.blocked && !matchesCourierTokens(courier, excluded),
    ),
    preferred,
  );
  const requestedCourierId = pickString(options.courierId);

  let selectedCourier;
  if (requestedCourierId) {
    const match = allCouriers.find(
      (courier) => courier.courierId.toLowerCase() === requestedCourierId.toLowerCase(),
    );
    if (!match) {
      throw new ApiError(422, 'The selected courier is not available for this pincode.', {
        code: 'COURIER_UNAVAILABLE',
        errors: [
          {
            field: 'courierId',
            message: `Courier "${requestedCourierId}" was not returned by NimbusPost for this pincode.`,
          },
        ],
      });
    }
    if (match.blocked && options.allowBlockedCourier !== true) {
      throw new ApiError(
        422,
        `Courier "${match.courierName}" is blocked by NIMBUSPOST_BLOCKED_COURIERS.`,
        {
          code: 'COURIER_BLOCKED',
          errors: [
            {
              field: 'courierId',
              message:
                'This courier is blocked by the server courier blocklist. An admin must explicitly set allowBlockedCourier=true to override it.',
            },
          ],
        },
      );
    }
    if (!match.blocked && matchesCourierTokens(match, excluded)) {
      throw new ApiError(422, `Courier "${match.courierName}" was excluded for this request.`, {
        code: 'COURIER_EXCLUDED',
        errors: [
          {
            field: 'courierId',
            message: 'This courier is listed in excludeCouriers.',
          },
        ],
      });
    }
    selectedCourier = match;
  } else {
    if (eligible.length === 0) {
      throw new ApiError(
        422,
        'No serviceable courier is available for this pincode after applying courier exclusions.',
        {
          code: 'NO_SERVICEABLE_COURIER',
          errors: [
            {
              field: 'courierId',
              message: 'No non-blocked courier is available for this destination pincode.',
            },
          ],
        },
      );
    }
    selectedCourier = eligible[0];
  }

  return {
    ...data,
    couriers: eligible,
    selectedCourier,
    blockedCouriers: [...blocked],
    preferredCouriers: [...preferred],
    excludedCouriers: excluded,
  };
}

function normalizeShipmentResult(payload) {
  const data = unwrapData(payload);
  const dataObject = Array.isArray(data) ? asObject(data[0]) : asObject(data);
  const booking = asObject(dataObject.booking);
  const orderInfo = asObject(dataObject.order);
  const shipment = asObject(dataObject.shipment);

  const awb = pickString(
    booking.awb,
    booking.awb_number,
    booking.awbNumber,
    dataObject.awb,
    dataObject.awb_number,
    dataObject.awbNumber,
    shipment.awb,
    shipment.awb_number,
    shipment.awbNumber,
    orderInfo.awb,
    findDeepValue(dataObject, ['awb', 'awb_number', 'awbNumber']),
  );

  const courierName = pickString(
    booking.courier_name,
    booking.courierName,
    dataObject.courier_name,
    dataObject.courierName,
    shipment.courier_name,
    shipment.courierName,
    typeof dataObject.courier === 'string' ? dataObject.courier : '',
    asObject(dataObject.courier).name,
    orderInfo.courier_name,
    findDeepValue(dataObject, ['courier_name', 'courierName']),
  );

  const courierId = pickString(
    booking.courier_id,
    booking.courierId,
    dataObject.courier_id,
    dataObject.courierId,
    shipment.courier_id,
    shipment.courierId,
    asObject(dataObject.courier).id,
    findDeepValue(dataObject, ['courier_id', 'courierId']),
  );

  const labelUrl = pickHttpUrl(
    booking.label_url,
    booking.labelUrl,
    dataObject.label_url,
    dataObject.labelUrl,
    shipment.label_url,
    shipment.labelUrl,
    findDeepValue(dataObject, ['label_url', 'labelUrl', 'label']),
  );

  const providerOrderId = pickString(
    booking.order_id,
    booking.orderId,
    orderInfo.order_id,
    orderInfo.orderId,
    dataObject.order_id,
    dataObject.orderId,
    shipment.order_id,
    shipment.orderId,
    findDeepValue(dataObject, ['order_id', 'orderId']),
  );

  const providerOrderNumber = pickString(
    booking.order_number,
    dataObject.order_number,
    dataObject.orderNumber,
    orderInfo.order_number,
    findDeepValue(dataObject, ['order_number', 'orderNumber']),
  );

  const trackingUrl = pickHttpUrl(
    booking.tracking_url,
    booking.trackingUrl,
    dataObject.tracking_url,
    dataObject.trackingUrl,
    dataObject.tracking_short_url,
    shipment.tracking_url,
    shipment.trackingUrl,
    findDeepValue(dataObject, ['tracking_url', 'trackingUrl', 'tracking_link', 'trackingLink']),
  );

  const eddDate = parseDateValue(
    pickString(
      booking.edd,
      booking.estimated_delivery_date,
      booking.estimatedDeliveryDate,
      dataObject.edd,
      dataObject.estimatedDeliveryDate,
      dataObject.expectedDeliveryDate,
      dataObject.etd,
      shipment.edd,
      shipment.estimatedDeliveryDate,
      findDeepValue(dataObject, ['edd', 'estimatedDeliveryDate', 'expectedDeliveryDate', 'etd']),
    ),
  );

  const status = pickString(
    booking.order_status,
    booking.status,
    orderInfo.order_status,
    orderInfo.status,
    dataObject.order_status,
    dataObject.shipment_status,
    dataObject.status,
    shipment.status,
    findDeepValue(dataObject, ['order_status', 'shipment_status']),
  );

  return {
    awb,
    courierName,
    courierId,
    labelUrl,
    providerOrderId,
    providerOrderNumber,
    trackingUrl,
    estimatedDeliveryDate: eddDate,
    status,
  };
}

function extractLabelUrl(payload) {
  const data = unwrapData(payload);
  const url = pickString(
    findDeepValue(data, ['url', 'label_url', 'labelUrl', 'label']),
    Array.isArray(data) ? findDeepValue(data[0], ['url', 'label_url', 'labelUrl', 'label']) : '',
  );
  return /^https?:\/\//i.test(url) ? url : '';
}

async function fetchShipmentLabel(...identifiers) {
  let lastError = '';
  for (const identifier of identifiers) {
    const id = pickString(identifier);
    if (!id) continue;
    try {
      const payload = await nimbusPostRequest('POST', 'shipments/labels', {
        body: { ids: [id] },
      });
      const url = extractLabelUrl(payload);
      if (url) return { url, error: '' };
      lastError = 'NimbusPost did not return a label URL.';
    } catch (error) {
      lastError =
        error instanceof ApiError && error.message
          ? error.message
          : 'Label could not be fetched from NimbusPost.';
    }
  }
  return {
    url: '',
    error: lastError || 'Label could not be fetched from NimbusPost.',
  };
}

function extractOrderList(payload) {
  const data = unwrapData(payload);
  if (Array.isArray(data)) return data;
  const obj = asObject(data);
  for (const key of ['orders', 'items', 'results', 'records']) {
    if (Array.isArray(obj[key])) return obj[key];
  }
  if (Array.isArray(payload)) return payload;
  return [];
}

async function findExistingProviderShipment(orderNumber) {
  try {
    const payload = await nimbusPostRequest('GET', 'orders', {
      query: { order_number: orderNumber },
    });
    const orders = extractOrderList(payload).filter((item) => item && typeof item === 'object');
    const exactMatches = orders.filter(
      (item) =>
        pickString(item.order_number, item.orderNumber, item.order?.order_number) === orderNumber,
    );
    for (const candidate of exactMatches) {
      const summary = normalizeShipmentResult({ data: candidate });
      if (summary.awb) return summary;
    }
  } catch {
    // Recovery lookup is best effort; fall through to the conflict error below.
  }
  return null;
}

function isDuplicateOrderNumberError(error) {
  if (!(error instanceof ApiError)) return false;
  const message = String(error.message || '').toLowerCase();
  return (
    message.includes('already exist') &&
    (message.includes('order') || message.includes('channel'))
  );
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildShippingAddress(order) {
  const address = asObject(order.shippingAddress);
  const phoneDigits = normalizePhone(String(address.phone || ''));
  if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'shippingAddress.phone', message: 'Order has an invalid shipping phone number.' },
    ]);
  }

  const pincode = String(address.pincode ?? '').replace(/[\s-]/g, '');
  if (!PINCODE_REGEX.test(pincode)) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'shippingAddress.pincode', message: 'Order has an invalid shipping pincode.' },
    ]);
  }

  const name = cleanText(address.fullName).slice(0, 80);
  const line1 = cleanText(address.line1).slice(0, 200);
  const city = cleanText(address.city).slice(0, 60);
  const rawState = cleanText(address.state);
  const state = normalizeIndianState(rawState);
  if (!name) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'shippingAddress.fullName', message: 'Order shipping full name is required.' },
    ]);
  }
  if (!line1) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'shippingAddress.line1', message: 'Order shipping address line 1 is required.' },
    ]);
  }
  if (!city) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'shippingAddress.city', message: 'Order shipping city is required.' },
    ]);
  }
  if (!rawState) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'shippingAddress.state', message: 'Order shipping state is required.' },
    ]);
  }
  if (!state) {
    throw ApiError.unprocessable('Validation failed.', [
      {
        field: 'shippingAddress.state',
        message:
          'Order shipping state must be a recognised Indian state or union territory (name or code).',
      },
    ]);
  }

  const addressOpt = [address.line2, address.landmark]
    .map((part) => cleanText(part))
    .filter(Boolean)
    .join(', ')
    .slice(0, 200);

  const email =
    order.customer && typeof order.customer === 'object'
      ? String(order.customer.email || '').trim().slice(0, 120)
      : '';

  const result = {
    name,
    phone: Number(phoneDigits),
    address: line1,
    city,
    state,
    pincode: Number(pincode),
    country: 'India',
  };
  if (addressOpt) result.address_opt = addressOpt;
  if (email) result.email = email;
  return result;
}

function buildShipmentItems(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  if (items.length === 0) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'items', message: 'Order has no items to ship.' },
    ]);
  }
  return items.map((item) => {
    const entry = {
      name: cleanText(item.name).slice(0, 100) || 'Item',
      qty: Math.max(1, Math.trunc(Number(item.quantity) || 1)),
      price: round2(Number(item.price) || 0),
      tax_rate: 0,
    };
    const sku = cleanText(item.sku).slice(0, 64);
    if (sku) entry.sku = sku;
    return entry;
  });
}

function resolveCollectableAmount(order) {
  const amountFields = ['subtotal', 'shippingFee', 'codFee', 'discount'];
  const values = {};
  for (const field of amountFields) {
    const value = order[field] === undefined || order[field] === null ? 0 : Number(order[field]);
    if (!Number.isFinite(value) || value < 0) {
      throw new ApiError(
        422,
        'Order amounts are invalid and must be non-negative numbers before booking a shipment.',
        { code: 'INVALID_ORDER_AMOUNT' },
      );
    }
    values[field] = round2(value);
  }

  const expectedTotal = round2(
    values.subtotal + values.shippingFee + values.codFee - values.discount,
  );
  const storedTotal = Number(order.totalAmount);
  if (!Number.isFinite(storedTotal) || storedTotal < 0 || expectedTotal < 0) {
    throw new ApiError(422, 'Order total is invalid and cannot be collected.', {
      code: 'INVALID_ORDER_AMOUNT',
    });
  }
  if (Math.abs(round2(storedTotal) - expectedTotal) > 0.01) {
    throw new ApiError(
      409,
      'Order total does not match its items, shipping, COD fee and discount. Correct the order before booking a shipment.',
      { code: 'ORDER_TOTAL_MISMATCH' },
    );
  }

  if (order.paymentMethod !== 'COD') return 0;

  const codCollectable = round2(expectedTotal);
  if (codCollectable <= 0) {
    throw new ApiError(
      422,
      'COD orders must have a positive collectable amount before booking a shipment.',
      { code: 'INVALID_COD_AMOUNT' },
    );
  }
  return codCollectable;
}

function assertOrderShippable(order) {
  if (!order) throw ApiError.notFound('Order not found.');
  if (order.orderStatus === 'Cancelled') {
    throw new ApiError(409, 'Cancelled orders cannot be shipped.', { code: 'ORDER_CANCELLED' });
  }
  if (order.orderStatus === 'Delivered') {
    throw new ApiError(409, 'Delivered orders cannot be shipped again.', {
      code: 'ORDER_ALREADY_DELIVERED',
    });
  }
  if (order.paymentStatus === 'Refunded' || order.refundStatus === 'full') {
    throw new ApiError(409, 'Refunded orders cannot be shipped.', { code: 'ORDER_REFUNDED' });
  }
  if (
    order.refundStatus === 'partial' ||
    (Number.isFinite(Number(order.refundedAmount)) && Number(order.refundedAmount) > 0)
  ) {
    throw new ApiError(409, 'Partially refunded orders cannot be shipped.', {
      code: 'ORDER_PARTIALLY_REFUNDED',
    });
  }
  if (order.paymentStatus === 'Failed') {
    throw new ApiError(409, 'This order is not eligible for shipment.', {
      code: 'ORDER_NOT_SHIPPABLE',
    });
  }
  if (order.paymentMethod === 'Razorpay' && order.paymentStatus !== 'Paid') {
    throw new ApiError(409, 'Online payment for this order is still pending.', {
      code: 'PAYMENT_PENDING',
    });
  }
  if (
    order.tracking?.awb ||
    order.tracking?.providerOrderId ||
    order.tracking?.trackingNumber
  ) {
    throw new ApiError(409, 'A shipment or tracking number already exists for this order.', {
      code: 'SHIPMENT_EXISTS',
    });
  }
}

function trackingFieldAbsentFilter(field) {
  return {
    $or: [
      { [field]: { $exists: false } },
      { [field]: null },
      { [field]: '' },
    ],
  };
}

function currentTrackingObject(order) {
  const tracking =
    order.tracking && typeof order.tracking.toObject === 'function'
      ? order.tracking.toObject()
      : { ...(order.tracking || {}) };
  delete tracking._id;
  delete tracking.bookingLockedAt;
  return tracking;
}

function buildTrackingFields(shipment, awb, fallbackCourier = {}) {
  const fields = {
    provider: 'NimbusPost',
    awb,
    courier: shipment.courierName || fallbackCourier.courierName || 'NimbusPost',
    courierId: shipment.courierId || fallbackCourier.courierId || '',
    trackingNumber: awb,
    trackingUrl:
      shipment.trackingUrl ||
      `${DEFAULT_TRACKING_BASE_URL}/${encodeURIComponent(awb)}`,
    labelUrl: shipment.labelUrl || '',
    providerOrderId: shipment.providerOrderId || '',
    shipmentStatus: shipment.status || 'Booked',
    estimatedDeliveryDate: shipment.estimatedDeliveryDate || null,
    bookedAt: new Date(),
    lastSyncedAt: new Date(),
  };

  return Object.fromEntries(
    Object.entries(fields).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  );
}

async function claimShipmentBooking(orderId, lockStartedAt) {
  const staleBefore = new Date(lockStartedAt.getTime() - SHIPMENT_LOCK_TTL_MS);
  return Order.findOneAndUpdate(
    {
      _id: orderId,
      orderStatus: { $nin: ['Cancelled', 'Delivered'] },
      paymentStatus: { $nin: ['Failed', 'Refunded'] },
      refundStatus: { $nin: ['partial', 'full'] },
      $and: [
        {
          $or: [
            { paymentMethod: 'COD' },
            { paymentMethod: 'Razorpay', paymentStatus: 'Paid' },
          ],
        },
        trackingFieldAbsentFilter('tracking.awb'),
        trackingFieldAbsentFilter('tracking.providerOrderId'),
        trackingFieldAbsentFilter('tracking.trackingNumber'),
        {
          $or: [
            { 'tracking.bookingLockedAt': { $exists: false } },
            { 'tracking.bookingLockedAt': null },
            { 'tracking.bookingLockedAt': { $lt: staleBefore } },
          ],
        },
        {
          $or: [
            { refundedAmount: { $exists: false } },
            { refundedAmount: null },
            { refundedAmount: { $lte: 0 } },
          ],
        },
      ],
    },
    {
      $set: {
        'tracking.bookingLockedAt': lockStartedAt,
        'tracking.bookingStatus': 'booking',
      },
    },
    { returnDocument: 'after' },
  );
}

async function releaseShipmentBookingLock(orderId, lockStartedAt) {
  try {
    await Order.updateOne(
      { _id: orderId, 'tracking.bookingLockedAt': lockStartedAt },
      { $unset: { 'tracking.bookingLockedAt': 1, 'tracking.bookingStatus': 1 } },
    );
  } catch {
    // Best-effort lock release; lock also expires after SHIPMENT_LOCK_TTL_MS.
  }
}

function buildShipmentResponse(tracking = {}, extra = {}) {
  const result = {
    provider: 'NimbusPost',
    awb: tracking.awb || null,
    courier: tracking.courier || null,
    courierId: tracking.courierId || null,
    trackingUrl: tracking.trackingUrl || null,
    labelUrl: tracking.labelUrl || null,
    labelPending: Boolean(tracking.labelPending),
    labelRetryable: Boolean(tracking.labelPending),
    providerOrderId: tracking.providerOrderId || null,
    status: tracking.shipmentStatus || null,
    estimatedDeliveryDate: tracking.estimatedDeliveryDate || null,
    ...extra,
  };
  if (tracking.labelError) result.labelError = tracking.labelError;
  return result;
}

function normalizeTrackingInfo(payload, fallbackAwb) {
  const data = unwrapData(payload);
  const info = Array.isArray(data) ? asObject(data[0]) : asObject(data);
  const latest = asObject(info.latest);
  const shipment = asObject(info.shipment);

  const rawEvents = Array.isArray(info.scans)
    ? info.scans
    : Array.isArray(info.history)
      ? info.history
      : Array.isArray(info.shipment_track)
        ? info.shipment_track
        : Array.isArray(info.events)
          ? info.events
          : [];

  const events = rawEvents
    .filter((item) => item && typeof item === 'object')
    .map((scan) => {
      const status = pickString(
        scan.shipStatus,
        scan.ship_status,
        scan.status,
        scan.message,
        scan.remark,
      );
      const location = pickString(
        scan.location,
        scan.city,
        scan.location_name,
        scan.locationName,
      );
      const message = pickString(scan.message, scan.remark, scan.description, status);
      const atRaw = pickString(
        scan.timestamp,
        scan.event_time,
        scan.eventTime,
        scan.time,
        scan.date,
        scan.created,
        scan.created_at,
        scan.createdAt,
      );
      const atDate = parseDateValue(atRaw);
      return {
        status,
        location,
        message,
        at: atDate ? atDate.toISOString() : null,
      };
    });

  if (events.some((event) => event.at)) {
    events.sort((a, b) => {
      const aTime = a.at ? Date.parse(a.at) : Number.NaN;
      const bTime = b.at ? Date.parse(b.at) : Number.NaN;
      const aValid = Number.isFinite(aTime);
      const bValid = Number.isFinite(bTime);
      if (!aValid && !bValid) return 0;
      if (!aValid) return 1;
      if (!bValid) return -1;
      return bTime - aTime;
    });
  }

  const rawStatus = pickString(
    latest.shipStatus,
    latest.ship_status,
    latest.status,
    info.orderStatus,
    info.order_status,
    info.shipmentStatus,
    info.current_status,
    info.currentStatus,
    info.status,
    events[0]?.status,
  );
  const status = rawStatus || 'Unknown';
  const statusCode = pickString(
    latest.statusCode,
    latest.status_code,
    info.status_code,
    info.statusCode,
  );
  const location = pickString(
    latest.location,
    info.location,
    events[0]?.location,
  );
  const message = pickString(latest.message, latest.remark, info.message);
  const courier = pickString(
    shipment.courierName,
    shipment.courier_name,
    info.courierName,
    info.courier_name,
    typeof info.courier === 'string' ? info.courier : '',
    asObject(info.courier).name,
  );
  const estimatedDeliveryDate = parseDateValue(
    pickString(
      shipment.edd,
      shipment.estimatedDeliveryDate,
      latest.edd,
      info.edd,
      info.estimatedDeliveryDate,
      info.expectedDeliveryDate,
      info.etd,
    ),
  );
  const awb =
    pickString(
      shipment.awb,
      info.awb,
      info.awb_number,
      info.awbNumber,
      info.tracking_number,
      info.trackingNumber,
      fallbackAwb,
    ) || fallbackAwb;

  return {
    awb,
    status,
    statusCode,
    location,
    message,
    courier,
    orderNumber: pickString(info.orderNumber, info.order_number, shipment.order_number),
    orderId: pickString(info.orderId, info.order_id, shipment.order_id),
    estimatedDeliveryDate: estimatedDeliveryDate
      ? estimatedDeliveryDate.toISOString()
      : null,
    trackingUrl:
      pickHttpUrl(info.tracking_url, info.trackingUrl, info.tracking_short_url) ||
      `${DEFAULT_TRACKING_BASE_URL}/${encodeURIComponent(awb)}`,
    events,
  };
}

function buildCachedTracking(order) {
  const tracking = order.tracking || {};
  const awb = tracking.awb || tracking.trackingNumber || '';
  const lastSyncedAt = parseDateValue(tracking.lastSyncedAt);
  return {
    awb,
    status: tracking.shipmentStatus || 'Unknown',
    statusCode: tracking.statusCode || '',
    location: tracking.lastLocation || '',
    message: tracking.lastMessage || '',
    courier: tracking.courier || '',
    orderNumber: order.orderNumber || '',
    orderId: tracking.providerOrderId || '',
    estimatedDeliveryDate: tracking.estimatedDeliveryDate
      ? new Date(tracking.estimatedDeliveryDate).toISOString()
      : null,
    trackingUrl:
      tracking.trackingUrl ||
      `${DEFAULT_TRACKING_BASE_URL}/${encodeURIComponent(awb)}`,
    events: Array.isArray(tracking.events)
      ? tracking.events.map((event) => ({
          status: event.status || '',
          location: event.location || '',
          message: event.message || '',
          at: event.at ? new Date(event.at).toISOString() : null,
        }))
      : [],
    lastSyncedAt: lastSyncedAt ? lastSyncedAt.toISOString() : null,
    cached: true,
  };
}

async function persistTrackingSnapshot(orderId, tracking, syncedAt) {
  const update = {
    'tracking.shipmentStatus': String(tracking.status || 'Unknown').slice(0, 120),
    'tracking.statusCode': String(tracking.statusCode || '').slice(0, 40),
    'tracking.lastLocation': String(tracking.location || '').slice(0, 120),
    'tracking.lastMessage': String(tracking.message || '').slice(0, 300),
    'tracking.lastSyncedAt': syncedAt,
    'tracking.events': (tracking.events || []).slice(0, MAX_TRACKING_EVENTS).map((event) => {
      const atDate = parseDateValue(event.at);
      return {
        status: String(event.status || '').slice(0, 120),
        location: String(event.location || '').slice(0, 120),
        message: String(event.message || '').slice(0, 300),
        at: atDate || null,
      };
    }),
  };
  if (tracking.courier) update['tracking.courier'] = String(tracking.courier).slice(0, 80);
  if (tracking.trackingUrl) update['tracking.trackingUrl'] = String(tracking.trackingUrl).slice(0, 500);
  if (tracking.estimatedDeliveryDate) {
    const edd = parseDateValue(tracking.estimatedDeliveryDate);
    if (edd) update['tracking.estimatedDeliveryDate'] = edd;
  }
  await Order.updateOne({ _id: orderId }, { $set: update });
}

export async function createOrderShipment(orderId, options = {}) {
  if (!orderId) throw ApiError.notFound('Order not found.');

  const order = await Order.findById(orderId).populate('customer', 'name email phone');
  if (!order) throw ApiError.notFound('Order not found.');

  assertOrderShippable(order);

  const pkg = resolvePackageOptions(options);
  const requestedCourierId = pickString(options.courierId);
  if (
    options.courierId !== undefined &&
    options.courierId !== null &&
    options.courierId !== '' &&
    !requestedCourierId
  ) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'courierId', message: 'Courier id must not be empty.' },
    ]);
  }

  // Validate the order data and collectable amount before any provider call or lock.
  const shippingAddress = buildShippingAddress(order);
  const items = buildShipmentItems(order);
  const codCollectable = resolveCollectableAmount(order);
  const isCod = order.paymentMethod === 'COD';
  const paymentMode = isCod ? 'cod' : 'prepaid';
  const charges = {
    shipping_charges: round2(Number(order.shippingFee ?? 0)),
    cod_charges: round2(Number(order.codFee ?? 0)),
    discount_amount: round2(Number(order.discount ?? 0)),
  };
  if (isCod) {
    // Some shipment routes validate COD against item lines before adding org_charges.
    for (const [field, name] of [['shipping_charges', 'Shipping fee'], ['cod_charges', 'COD fee']]) {
      if (charges[field] > 0) {
        items.push({ name, qty: 1, price: charges[field], tax_rate: 0 });
        charges[field] = 0;
      }
    }
    const itemTotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0);
    if (itemTotal - Math.round(charges.discount_amount * 100) !== Math.round(codCollectable * 100)) {
      throw new ApiError(422, 'Shipment items and fees do not match the COD total.', {
        code: 'ORDER_TOTAL_MISMATCH',
      });
    }
  }

  const warehouse = await getRegisteredWarehouse();
  const selection = await resolveShipmentCourierForOrder(order, {
    ...options,
    shippingAddress,
  });
  const selectedCourier = selection.selectedCourier;
  const weightKg = Math.max(0.05, Math.round((pkg.weightGrams / 1000) * 1000) / 1000);

  const payload = {
    order_number: order.orderNumber,
    order_type: 'b2c',
    payment_mode: paymentMode,
    order_collectable_amount: isCod ? codCollectable : 0,
    org_charges: charges,
    warehouse_id: warehouse.id,
    shipping_address: shippingAddress,
    items,
    package: {
      weight: weightKg,
      length: pkg.lengthCm,
      width: pkg.widthCm,
      height: pkg.heightCm,
    },
    courier_id: selectedCourier.courierId,
  };

  if (options.dryRun === true) {
    return {
      dryRun: true,
      order: serializeOrder(order, { includeCustomer: true }),
      shipment: null,
      selection: {
        courierId: selectedCourier.courierId,
        courierCode: selectedCourier.courierCode || '',
        courierName: selectedCourier.courierName,
        totalCharge: selectedCourier.totalCharge,
        totalChargePaise: selectedCourier.totalChargePaise,
        estimatedDays: selectedCourier.estimatedDays,
        estimatedDeliveryDate: selectedCourier.estimatedDeliveryDate,
        preferred: Boolean(selectedCourier.preferred),
        blocked: Boolean(selectedCourier.blocked),
      },
      availableCouriers: selection.couriers.map((courier) => ({
        courierId: courier.courierId,
        courierCode: courier.courierCode || '',
        courierName: courier.courierName,
        totalCharge: courier.totalCharge,
        totalChargePaise: courier.totalChargePaise,
        estimatedDays: courier.estimatedDays,
        estimatedDeliveryDate: courier.estimatedDeliveryDate,
        preferred: Boolean(courier.preferred),
      })),
      providerPayload: payload,
    };
  }

  const lockStartedAt = new Date();
  const claimed = await claimShipmentBooking(order._id, lockStartedAt);
  if (!claimed) {
    const latest = await Order.findById(order._id);
    if (!latest) throw ApiError.notFound('Order not found.');
    assertOrderShippable(latest);
    const lockedAt = latest.tracking?.bookingLockedAt
      ? new Date(latest.tracking.bookingLockedAt)
      : null;
    if (lockedAt && Date.now() - lockedAt.getTime() < SHIPMENT_LOCK_TTL_MS) {
      throw new ApiError(409, 'A shipment booking is already in progress for this order.', {
        code: 'SHIPMENT_IN_PROGRESS',
      });
    }
    throw new ApiError(409, 'This order already has a shipment or a booking in progress.', {
      code: 'SHIPMENT_EXISTS',
    });
  }

  let bookingPersisted = false;
  try {
    let shipment;
    try {
      const response = await nimbusPostRequest('POST', 'shipments', { body: payload });
      shipment = normalizeShipmentResult(response);
    } catch (error) {
      if (!isDuplicateOrderNumberError(error)) throw error;
      const existing = await findExistingProviderShipment(order.orderNumber);
      if (!existing?.awb) {
        throw new ApiError(
          409,
          `NimbusPost already has an order for "${order.orderNumber}" without an AWB. Cancel that order in the NimbusPost dashboard and retry.`,
          { code: 'NIMBUSPOST_ORDER_CONFLICT' },
        );
      }
      shipment = existing;
    }

    if (!shipment.awb) {
      throw new ApiError(
        502,
        'NimbusPost did not return an AWB tracking number for this shipment.',
        { code: 'NIMBUSPOST_AWB_MISSING' },
      );
    }

    const bookedCourierName =
      shipment.courierName || selectedCourier.courierName || 'NimbusPost';
    const bookedCourierId = shipment.courierId || selectedCourier.courierId || '';
    shipment = {
      ...shipment,
      courierName: bookedCourierName,
      courierId: bookedCourierId,
    };

    // Persist the booking (AWB/courier/tracking) BEFORE attempting label download.
    const bookingTracking = {
      ...currentTrackingObject(order),
      ...buildTrackingFields(shipment, shipment.awb),
      bookingStatus: 'booked',
      labelPending: !shipment.labelUrl,
    };
    delete bookingTracking.labelError;

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        'tracking.bookingLockedAt': lockStartedAt,
        $and: [
          trackingFieldAbsentFilter('tracking.awb'),
          trackingFieldAbsentFilter('tracking.providerOrderId'),
          trackingFieldAbsentFilter('tracking.trackingNumber'),
        ],
      },
      {
        $set: {
          tracking: bookingTracking,
          courier_name: bookedCourierName,
          awb: shipment.awb,
        },
      },
      { returnDocument: 'after', runValidators: true },
    ).populate('customer', 'name email phone');

    if (!updatedOrder) {
      const existingOrder = await Order.findById(order._id).populate(
        'customer',
        'name email phone',
      );
      if (existingOrder && existingOrder.tracking?.awb === shipment.awb) {
        bookingPersisted = true;
        return {
          order: serializeOrder(existingOrder, { includeCustomer: true }),
          shipment: buildShipmentResponse(existingOrder.tracking),
        };
      }
      throw new ApiError(409, 'This order already has a shipment or tracking number.', {
        code: 'SHIPMENT_EXISTS',
      });
    }
    bookingPersisted = true;
    console.log(
      `[shipping] Shipment booked order=${order.orderNumber} courier_name=${bookedCourierName} awb=${shipment.awb}`,
    );

    let labelUrl = shipment.labelUrl || '';
    let labelError = '';
    if (!labelUrl) {
      const labelResult = await fetchShipmentLabel(shipment.providerOrderId, shipment.awb);
      labelUrl = labelResult.url;
      labelError = labelResult.error;
    }

    let finalOrder = updatedOrder;
    if (labelUrl) {
      finalOrder =
        (await Order.findOneAndUpdate(
          { _id: order._id },
          {
            $set: { 'tracking.labelUrl': labelUrl, 'tracking.labelPending': false },
            $unset: { 'tracking.labelError': 1 },
          },
          { returnDocument: 'after', runValidators: true },
        ).populate('customer', 'name email phone')) || updatedOrder;
    } else if (labelError) {
      finalOrder =
        (await Order.findOneAndUpdate(
          { _id: order._id },
          {
            $set: {
              'tracking.labelPending': true,
              'tracking.labelError': labelError.slice(0, 300),
            },
          },
          { returnDocument: 'after' },
        ).populate('customer', 'name email phone')) || updatedOrder;
    }

    return {
      order: serializeOrder(finalOrder, { includeCustomer: true }),
      shipment: buildShipmentResponse(finalOrder.tracking),
    };
  } catch (error) {
    if (!bookingPersisted) {
      await releaseShipmentBookingLock(order._id, lockStartedAt);
    }
    throw error;
  }
}

export async function retryOrderShipmentLabel(orderId) {
  if (!orderId) throw ApiError.notFound('Order not found.');
  const order = await Order.findById(orderId).populate('customer', 'name email phone');
  if (!order) throw ApiError.notFound('Order not found.');

  const awb = pickString(order.tracking?.awb, order.tracking?.trackingNumber);
  const providerOrderId = pickString(order.tracking?.providerOrderId);
  if (!awb && !providerOrderId) {
    throw new ApiError(409, 'No booked shipment exists for this order.', {
      code: 'SHIPMENT_NOT_BOOKED',
    });
  }
  if (order.tracking?.labelUrl) {
    return {
      order: serializeOrder(order, { includeCustomer: true }),
      shipment: buildShipmentResponse(order.tracking),
      alreadyAvailable: true,
    };
  }

  const labelResult = await fetchShipmentLabel(providerOrderId, awb);
  if (!labelResult.url) {
    const message = labelResult.error || 'Label could not be fetched from NimbusPost.';
    await Order.updateOne(
      { _id: order._id },
      { $set: { 'tracking.labelPending': true, 'tracking.labelError': message.slice(0, 300) } },
    ).catch(() => {});
    throw new ApiError(502, message, { code: 'LABEL_FETCH_FAILED' });
  }

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id },
    {
      $set: { 'tracking.labelUrl': labelResult.url, 'tracking.labelPending': false },
      $unset: { 'tracking.labelError': 1 },
    },
    { returnDocument: 'after', runValidators: true },
  ).populate('customer', 'name email phone');

  return {
    order: serializeOrder(updatedOrder || order, { includeCustomer: true }),
    shipment: buildShipmentResponse((updatedOrder || order).tracking),
    alreadyAvailable: false,
  };
}

export async function trackShipment(awb) {
  const normalizedAwb = String(awb ?? '').trim();
  if (!AWB_REGEX.test(normalizedAwb)) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'awb', message: 'Enter a valid AWB tracking number.' },
    ]);
  }

  const order = await Order.findOne({
    $or: [
      { 'tracking.awb': normalizedAwb },
      { 'tracking.trackingNumber': normalizedAwb },
    ],
  });

  const cacheTtlMs = Math.max(0, Number(config.nimbuspost.trackingCacheMinutes) || 0) * 60 * 1000;
  const lastSyncedAt = order?.tracking?.lastSyncedAt
    ? new Date(order.tracking.lastSyncedAt)
    : null;
  if (
    order &&
    cacheTtlMs > 0 &&
    lastSyncedAt &&
    Number.isFinite(lastSyncedAt.getTime()) &&
    Date.now() - lastSyncedAt.getTime() < cacheTtlMs &&
    order.tracking?.shipmentStatus
  ) {
    return buildCachedTracking(order);
  }

  const payload = await nimbusPostRequest('GET', `tracking/${encodeURIComponent(normalizedAwb)}`);
  const tracking = normalizeTrackingInfo(payload, normalizedAwb);
  const syncedAt = new Date();
  if (order) {
    await persistTrackingSnapshot(order._id, tracking, syncedAt);
  }
  return {
    ...tracking,
    lastSyncedAt: syncedAt.toISOString(),
    cached: false,
  };
}

export async function processNimbusPostWebhook(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw ApiError.badRequest('Invalid NimbusPost webhook payload.');
  }
  const data = unwrapData(payload);
  const base = Array.isArray(data) ? asObject(data[0]) : asObject(data);
  const rawAwb = pickString(
    base.awb,
    base.awb_number,
    base.awbNumber,
    base.tracking_number,
    base.trackingNumber,
    asObject(base.shipment).awb,
    asObject(base.shipment).awb_number,
    findDeepValue(base, ['awb', 'awb_number', 'awbNumber', 'tracking_number', 'trackingNumber']),
  );
  if (!rawAwb || !AWB_REGEX.test(rawAwb)) {
    throw ApiError.badRequest('Invalid NimbusPost webhook payload.');
  }

  const tracking = normalizeTrackingInfo(payload, rawAwb);
  if (tracking.status === 'Unknown' && tracking.events.length === 0) {
    throw ApiError.badRequest('Invalid NimbusPost webhook payload.');
  }

  const order = await Order.findOne({
    $or: [
      { 'tracking.awb': rawAwb },
      { 'tracking.trackingNumber': rawAwb },
    ],
  });
  if (!order) {
    return { received: true, updated: false, awb: rawAwb };
  }

  const syncedAt = new Date();
  await persistTrackingSnapshot(order._id, tracking, syncedAt);
  return {
    received: true,
    updated: true,
    awb: rawAwb,
    orderId: String(order._id),
    status: tracking.status,
    lastSyncedAt: syncedAt.toISOString(),
  };
}

export default {
  getServiceability,
  resolveShipmentCourierForOrder,
  createOrderShipment,
  retryOrderShipmentLabel,
  trackShipment,
  processNimbusPostWebhook,
};
