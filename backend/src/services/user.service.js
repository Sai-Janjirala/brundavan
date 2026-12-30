import { effectiveRole, isAdminEmail } from '../utils/admin.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { buildPaginationMeta, getPagination } from '../utils/pagination.js';
import { normalizePhone } from '../utils/phone.js';

const MAX_ADDRESSES = 10;
const TEXT_FIELDS = ['label', 'fullName', 'line1', 'line2', 'landmark', 'city', 'state'];

export function serializeAddress(address) {
  if (!address) return null;
  const raw = typeof address.toObject === 'function' ? address.toObject() : address;
  return {
    id: String(raw._id || raw.id),
    label: raw.label || 'Home',
    fullName: raw.fullName,
    phone: raw.phone,
    line1: raw.line1,
    line2: raw.line2 || '',
    landmark: raw.landmark || '',
    city: raw.city,
    state: raw.state,
    pincode: raw.pincode,
    isDefault: Boolean(raw.isDefault),
  };
}

export function serializeUser(user) {
  const raw = typeof user.toJSON === 'function' ? user.toJSON() : { ...(user || {}) };
  const role = effectiveRole(raw);
  return {
    ...raw,
    id: raw.id || (raw._id ? String(raw._id) : undefined),
    role,
    isAdmin: role === 'admin',
    addresses: Array.isArray(raw.addresses) ? raw.addresses.map(serializeAddress) : [],
  };
}

export function serializeAdminUser(user) {
  const raw = typeof user.toJSON === 'function' ? user.toJSON() : { ...(user || {}) };
  return {
    id: raw.id || (raw._id ? String(raw._id) : undefined),
    name: raw.name || '',
    email: raw.email || '',
    phone: raw.phone || '',
    role: effectiveRole(raw),
    isAdmin: effectiveRole(raw) === 'admin',
    isActive: raw.isActive !== false,
    authProviders: Array.isArray(raw.authProviders) ? raw.authProviders : [],
    emailVerifiedAt: raw.emailVerifiedAt || null,
    phoneVerifiedAt: raw.phoneVerifiedAt || null,
    lastLoginAt: raw.lastLoginAt || null,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  };
}

function serializeAddresses(user) {
  return (user.addresses || []).map(serializeAddress);
}

function normalizeAddressFields(payload = {}) {
  const fields = {};
  for (const key of TEXT_FIELDS) {
    if (payload[key] !== undefined) {
      const value = String(payload[key]).trim();
      fields[key] = key === 'label' && value === '' ? 'Home' : value;
    }
  }
  if (payload.phone !== undefined) fields.phone = normalizePhone(String(payload.phone));
  if (payload.pincode !== undefined) fields.pincode = String(payload.pincode).replace(/[\s-]/g, '');
  if (payload.isDefault !== undefined) fields.isDefault = payload.isDefault === true;
  return fields;
}

async function loadUser(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found.');
  return user;
}

export async function listAddresses(userId) {
  const user = await loadUser(userId);
  return serializeAddresses(user);
}

export async function addAddress(userId, payload) {
  const user = await loadUser(userId);
  if ((user.addresses || []).length >= MAX_ADDRESSES) {
    throw ApiError.conflict(
      `You can save up to ${MAX_ADDRESSES} addresses. Please delete one before adding another.`,
    );
  }

  const fields = normalizeAddressFields(payload);
  const isFirst = user.addresses.length === 0;
  const makeDefault = fields.isDefault === true || isFirst;

  if (makeDefault) {
    user.addresses.forEach((address) => {
      address.isDefault = false;
    });
  }

  user.addresses.push({ ...fields, isDefault: makeDefault });
  await user.save();

  const created = user.addresses[user.addresses.length - 1];
  return { address: serializeAddress(created), addresses: serializeAddresses(user) };
}

export async function updateAddress(userId, addressId, payload) {
  const user = await loadUser(userId);
  const address = user.addresses.id(addressId);
  if (!address) throw ApiError.notFound('Address not found.');

  const fields = normalizeAddressFields(payload);
  if (fields.isDefault === true) {
    user.addresses.forEach((item) => {
      item.isDefault = false;
    });
  }
  for (const [key, value] of Object.entries(fields)) {
    address[key] = value;
  }

  await user.save();
  return { address: serializeAddress(address), addresses: serializeAddresses(user) };
}

export async function deleteAddress(userId, addressId) {
  const user = await loadUser(userId);
  const address = user.addresses.id(addressId);
  if (!address) throw ApiError.notFound('Address not found.');

  address.deleteOne();
  await user.save();
  return serializeAddresses(user);
}

export async function listUsers(query = {}) {
  const { page, limit, skip } = getPagination(query, { defaultLimit: 20, maxLimit: 100 });
  const filter = {};
  if (query.role) filter.role = query.role;

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map(serializeAdminUser),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function updateUserRole(userId, role, actorId) {
  if (!['customer', 'admin'].includes(role)) {
    throw ApiError.unprocessable('Role must be customer or admin.');
  }

  const user = await loadUser(userId);
  if (String(user._id) === String(actorId) && role !== 'admin') {
    throw ApiError.badRequest('You cannot remove your own admin access.');
  }

  if (role === 'admin' && !isAdminEmail(user.email)) {
    throw ApiError.forbidden('Add this email to ADMIN_EMAILS before granting admin access.');
  }
  if (role === 'customer' && isAdminEmail(user.email)) {
    throw ApiError.badRequest('Remove this email from the admin allowlist first.');
  }
  if (user.role === 'admin' && role !== 'admin') {
    const otherAdmins = await User.countDocuments({
      role: 'admin',
      _id: { $ne: user._id },
    });
    if (otherAdmins === 0) {
      throw ApiError.badRequest('At least one admin account must remain.');
    }
  }

  if (user.role !== role) {
    user.role = role;
    await user.save({ validateBeforeSave: false });
  }
  return serializeAdminUser(user);
}
