import crypto from 'node:crypto';
import mongoose from 'mongoose';

import config from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import Category from '../models/Category.js';
import InventoryLog from '../models/InventoryLog.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { round2 } from '../utils/money.js';
import { buildPaginationMeta, getPagination } from '../utils/pagination.js';
import { slugify } from '../utils/slug.js';
import { deleteImage } from './storage.service.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

const PUBLIC_SORT_STAGES = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { effectivePrice: 1, createdAt: -1, _id: -1 },
  price_desc: { effectivePrice: -1, createdAt: -1, _id: -1 },
  popular: { soldCount: -1, createdAt: -1, _id: -1 },
  discount: { effectiveDiscountPercent: -1, createdAt: -1, _id: -1 },
};

const ADMIN_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { sellingPrice: 1, _id: 1 },
  price_desc: { sellingPrice: -1, _id: -1 },
  stock_asc: { stock: 1, _id: 1 },
  stock_desc: { stock: -1, _id: -1 },
  sold_desc: { soldCount: -1, _id: -1 },
  name_asc: { name: 1, _id: 1 },
};

export function serializeProduct(doc) {
  const raw = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  if (raw.category && typeof raw.category === 'object' && typeof raw.category.name === 'string') {
    const categoryId = raw.category._id || raw.category.id;
    raw.category = {
      id: categoryId ? String(categoryId) : '',
      name: raw.category.name,
      slug: raw.category.slug || '',
    };
  }
  return raw;
}

function parseBooleanFilter(value) {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
}

function parseOptionalNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

async function resolveCategoryId(rawCategory, { activeOnly = false } = {}) {
  const raw = String(rawCategory || '').trim();
  if (!raw) return null;
  if (OBJECT_ID_PATTERN.test(raw)) {
    return new mongoose.Types.ObjectId(raw);
  }
  const query = { slug: raw.toLowerCase() };
  if (activeOnly) query.isActive = true;
  const category = await Category.findOne(query).select('_id');
  return category ? category._id : null;
}

export async function listPublicProducts(query = {}) {
  const { page, limit, skip } = getPagination(query, { defaultLimit: 12, maxLimit: 48 });
  const match = { isActive: true };

  if (query.category) {
    const categoryId = await resolveCategoryId(query.category, { activeOnly: true });
    if (!categoryId) {
      return { items: [], pagination: buildPaginationMeta({ page, limit, total: 0 }) };
    }
    match.category = categoryId;
  }

  if (query.fabric) {
    match.fabric = new RegExp(`^${escapeRegex(String(query.fabric).trim())}$`, 'i');
  }
  if (query.color) {
    match['color.name'] = new RegExp(`^${escapeRegex(String(query.color).trim())}$`, 'i');
  }

  const featured = parseBooleanFilter(query.featured);
  if (featured !== undefined) match.isFeatured = featured;

  const inStock = parseBooleanFilter(query.inStock);
  if (inStock === true) match.stock = { $gt: 0 };
  else if (inStock === false) match.stock = { $lte: 0 };

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    match.$or = [
      { name: regex },
      { description: regex },
      { fabric: regex },
      { occasion: regex },
      { tags: regex },
    ];
  }

  const now = new Date();
  const pipeline = [
    { $match: match },
    {
      $addFields: {
        saleActive: {
          $and: [
            { $or: [{ $eq: ['$saleStart', null] }, { $lte: ['$saleStart', now] }] },
            { $or: [{ $eq: ['$saleEnd', null] }, { $gte: ['$saleEnd', now] }] },
          ],
        },
      },
    },
    {
      $addFields: {
        effectivePrice: { $cond: ['$saleActive', '$sellingPrice', '$mrp'] },
        effectiveDiscountPercent: {
          $cond: ['$saleActive', { $ifNull: ['$discountPercent', 0] }, 0],
        },
      },
    },
  ];

  const minPrice = parseOptionalNumber(query.minPrice);
  const maxPrice = parseOptionalNumber(query.maxPrice);
  if (minPrice !== null || maxPrice !== null) {
    const priceFilter = {};
    if (minPrice !== null) priceFilter.$gte = minPrice;
    if (maxPrice !== null) priceFilter.$lte = maxPrice;
    pipeline.push({ $match: { effectivePrice: priceFilter } });
  }

  const sortStage = PUBLIC_SORT_STAGES[query.sort] || PUBLIC_SORT_STAGES.newest;
  pipeline.push({
    $facet: {
      items: [{ $sort: sortStage }, { $skip: skip }, { $limit: limit }, { $project: { _id: 1 } }],
      total: [{ $count: 'count' }],
    },
  });

  const [result] = await Product.aggregate(pipeline);
  const ids = (result?.items || []).map((item) => item._id);
  const total = result?.total?.[0]?.count || 0;

  if (ids.length === 0) {
    return { items: [], pagination: buildPaginationMeta({ page, limit, total }) };
  }

  const docs = await Product.find({ _id: { $in: ids } }).populate('category', 'name slug');
  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
  const items = ids
    .map((id) => byId.get(String(id)))
    .filter(Boolean)
    .map(serializeProduct);

  return { items, pagination: buildPaginationMeta({ page, limit, total }) };
}

export async function getPublicProductBySlug(slug) {
  const normalized = String(slug).trim().toLowerCase();
  const product = await Product.findOne({ slug: normalized, isActive: true }).populate(
    'category',
    'name slug',
  );
  if (!product) throw ApiError.notFound('Product not found.');

  const categoryId =
    product.category && typeof product.category === 'object'
      ? product.category._id
      : product.category;

  let related = [];
  if (categoryId) {
    related = await Product.find({
      _id: { $ne: product._id },
      category: categoryId,
      isActive: true,
    })
      .sort({ soldCount: -1, createdAt: -1 })
      .limit(4)
      .populate('category', 'name slug');
  }

  return {
    product: serializeProduct(product),
    related: related.map(serializeProduct),
  };
}

export async function listAdminProducts(query = {}) {
  const { page, limit, skip } = getPagination(query, { defaultLimit: 12, maxLimit: 100 });
  const filter = {};

  if (query.category) {
    const categoryId = await resolveCategoryId(query.category);
    if (!categoryId) {
      return { items: [], pagination: buildPaginationMeta({ page, limit, total: 0 }) };
    }
    filter.category = categoryId;
  }

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [
      { name: regex },
      { sku: regex },
      { slug: regex },
      { fabric: regex },
      { tags: regex },
    ];
  }

  const isActive = parseBooleanFilter(query.isActive);
  if (isActive !== undefined) filter.isActive = isActive;

  const isFeatured = parseBooleanFilter(query.isFeatured);
  if (isFeatured !== undefined) filter.isFeatured = isFeatured;

  const lowStock = parseBooleanFilter(query.lowStock) === true;
  const outOfStock = parseBooleanFilter(query.outOfStock) === true;
  if (lowStock && outOfStock) {
    return { items: [], pagination: buildPaginationMeta({ page, limit, total: 0 }) };
  }
  if (lowStock) {
    filter.$expr = {
      $and: [
        { $gt: ['$stock', 0] },
        {
          $lte: [
            '$stock',
            { $ifNull: ['$lowStockThreshold', config.store.defaultLowStockThreshold] },
          ],
        },
      ],
    };
  }
  if (outOfStock) filter.stock = { $lte: 0 };

  const sort = ADMIN_SORTS[query.sort] || ADMIN_SORTS.newest;
  const [docs, total] = await Promise.all([
    Product.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('category', 'name slug'),
    Product.countDocuments(filter),
  ]);

  return {
    items: docs.map(serializeProduct),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getAdminProduct(id) {
  const product = await Product.findById(id).populate('category', 'name slug');
  if (!product) throw ApiError.notFound('Product not found.');
  return serializeProduct(product);
}

function normalizeSku(sku) {
  return typeof sku === 'string' && sku.trim() ? sku.trim().toUpperCase() : null;
}

async function ensureUniqueSku(sku, excludeId) {
  const query = { sku };
  if (excludeId) query._id = { $ne: excludeId };
  const exists = await Product.exists(query);
  if (exists) {
    throw ApiError.conflict(`A product with SKU "${sku}" already exists.`, [
      { field: 'sku', message: 'This SKU is already in use.' },
    ]);
  }
}

async function ensureCategoryExists(categoryId) {
  const exists = await Category.exists({ _id: categoryId });
  if (!exists) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'category', message: 'Selected category does not exist.' },
    ]);
  }
}

async function generateUniqueProductSlug(name, excludeId) {
  const rawBase = slugify(name) || `product-${crypto.randomBytes(3).toString('hex')}`;
  const base = rawBase.slice(0, 100);
  let candidate = base;
  for (let suffix = 2; suffix <= 100; suffix += 1) {
    const query = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Product.exists(query);
    if (!exists) return candidate;
    candidate = `${base}-${suffix}`;
  }
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

function computePricing({ mrp, sellingPrice, discountPercent }) {
  const resolvedMrp = round2(Number(mrp));
  const hasSelling = sellingPrice !== undefined && sellingPrice !== null && sellingPrice !== '';
  const hasDiscount =
    discountPercent !== undefined && discountPercent !== null && discountPercent !== '';

  let resolvedSelling = hasSelling ? round2(Number(sellingPrice)) : null;
  let resolvedDiscount = hasDiscount ? Math.round(Number(discountPercent)) : null;

  if (resolvedSelling === null && resolvedDiscount === null) {
    resolvedSelling = resolvedMrp;
    resolvedDiscount = 0;
  } else if (resolvedSelling === null) {
    resolvedSelling = round2(resolvedMrp * (1 - resolvedDiscount / 100));
  } else if (resolvedDiscount === null) {
    resolvedDiscount =
      resolvedMrp > resolvedSelling && resolvedMrp > 0
        ? Math.round(((resolvedMrp - resolvedSelling) / resolvedMrp) * 100)
        : 0;
  }

  return { mrp: resolvedMrp, sellingPrice: resolvedSelling, discountPercent: resolvedDiscount };
}

function buildPricingPatch(payload, current) {
  const has = (value) => value !== undefined && value !== null && value !== '';
  const hasMrp = has(payload.mrp);
  const hasSelling = has(payload.sellingPrice);
  const hasDiscount = has(payload.discountPercent);
  if (!hasMrp && !hasSelling && !hasDiscount) return null;

  const mrp = hasMrp ? round2(Number(payload.mrp)) : round2(Number(current.mrp));
  let sellingPrice = hasSelling
    ? round2(Number(payload.sellingPrice))
    : round2(Number(current.sellingPrice));
  let discountPercent;

  if (hasDiscount) {
    discountPercent = Math.round(Number(payload.discountPercent));
    if (!hasSelling) {
      sellingPrice = round2(mrp * (1 - discountPercent / 100));
    }
  } else {
    discountPercent =
      mrp > sellingPrice && mrp > 0
        ? Math.round(((mrp - sellingPrice) / mrp) * 100)
        : 0;
  }

  return { mrp, sellingPrice, discountPercent };
}

function normalizeImages(images) {
  return images.map((image) => ({
    url: String(image.url).trim(),
    publicId: typeof image.publicId === 'string' ? image.publicId.trim() : '',
    alt: typeof image.alt === 'string' ? image.alt.trim() : '',
    isCover: image.isCover === true,
  }));
}

function mapCreatePayload(payload) {
  const pricing = computePricing(payload);
  const sku = normalizeSku(payload.sku);
  const data = {
    name: String(payload.name).trim(),
    description: String(payload.description).trim(),
    category: payload.category,
    mrp: pricing.mrp,
    sellingPrice: pricing.sellingPrice,
    discountPercent: pricing.discountPercent,
    fabric: String(payload.fabric).trim(),
    color: {
      name: String(payload.color.name).trim(),
      hex: typeof payload.color.hex === 'string' ? payload.color.hex.trim() : '',
    },
    images: normalizeImages(payload.images),
    stock: payload.stock !== undefined ? payload.stock : 0,
    lowStockThreshold:
      payload.lowStockThreshold !== undefined
        ? payload.lowStockThreshold
        : config.store.defaultLowStockThreshold,
    isFeatured: payload.isFeatured === true,
    isActive: payload.isActive !== undefined ? payload.isActive === true : true,
    tags: Array.isArray(payload.tags) ? payload.tags : [],
    saleStart: payload.saleStart || null,
    saleEnd: payload.saleEnd || null,
  };

  if (sku) data.sku = sku;
  if (payload.blousePiece !== undefined) data.blousePiece = payload.blousePiece;
  if (typeof payload.length === 'string' && payload.length.trim()) {
    data.length = payload.length.trim();
  }
  if (typeof payload.washCare === 'string' && payload.washCare.trim()) {
    data.washCare = payload.washCare.trim();
  }
  if (typeof payload.occasion === 'string') data.occasion = payload.occasion.trim();

  return data;
}

export async function createProduct(payload, actorId = null) {
  await ensureCategoryExists(payload.category);
  const sku = normalizeSku(payload.sku);
  if (sku) await ensureUniqueSku(sku);

  const slug = await generateUniqueProductSlug(payload.name);
  const data = mapCreatePayload(payload);
  data.slug = slug;
  const initialStock = data.stock;

  const product = await runInTransaction(async (session) => {
    const [created] = await Product.create([data], { session });

    if (initialStock > 0) {
      await InventoryLog.create(
        [
          {
            product: created._id,
            type: 'restock',
            delta: initialStock,
            stockBefore: 0,
            stockAfter: initialStock,
            actor: actorId || null,
            note: 'Initial stock added',
          },
        ],
        { session },
      );
    }

    return created;
  });

  await product.populate('category', 'name slug');
  return serializeProduct(product);
}

export async function updateProduct(id, payload) {
  const product = await Product.findById(id);
  if (!product) throw ApiError.notFound('Product not found.');

  if (payload.category !== undefined) {
    await ensureCategoryExists(payload.category);
    product.category = payload.category;
  }

  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (name !== product.name) {
      product.name = name;
      product.slug = await generateUniqueProductSlug(name, product._id);
    }
  }

  if (payload.description !== undefined) {
    product.description = String(payload.description).trim();
  }

  const pricing = buildPricingPatch(payload, product);
  if (pricing) {
    product.mrp = pricing.mrp;
    product.sellingPrice = pricing.sellingPrice;
    product.discountPercent = pricing.discountPercent;
  }

  if (payload.sku !== undefined) {
    const sku = normalizeSku(payload.sku);
    if (sku && sku !== product.sku) {
      await ensureUniqueSku(sku, product._id);
      product.sku = sku;
    }
  }

  if (typeof payload.fabric === 'string' && payload.fabric.trim()) {
    product.fabric = payload.fabric.trim();
  }

  if (payload.color !== undefined) {
    product.color = {
      name: String(payload.color.name).trim(),
      hex: typeof payload.color.hex === 'string' ? payload.color.hex.trim() : '',
    };
  }

  if (payload.blousePiece !== undefined) {
    const current =
      product.blousePiece && typeof product.blousePiece.toObject === 'function'
        ? product.blousePiece.toObject()
        : product.blousePiece || {};
    product.blousePiece = { ...current, ...payload.blousePiece };
  }

  if (typeof payload.length === 'string' && payload.length.trim()) {
    product.length = payload.length.trim();
  }
  if (typeof payload.washCare === 'string' && payload.washCare.trim()) {
    product.washCare = payload.washCare.trim();
  }
  if (payload.occasion !== undefined) {
    product.occasion = typeof payload.occasion === 'string' ? payload.occasion.trim() : '';
  }

  if (payload.lowStockThreshold !== undefined) {
    product.lowStockThreshold = payload.lowStockThreshold;
  }
  if (payload.isFeatured !== undefined) product.isFeatured = payload.isFeatured === true;
  if (payload.isActive !== undefined) product.isActive = payload.isActive === true;
  if (Array.isArray(payload.tags)) product.tags = payload.tags;
  if (payload.saleStart !== undefined) product.saleStart = payload.saleStart || null;
  if (payload.saleEnd !== undefined) product.saleEnd = payload.saleEnd || null;

  let removedPublicIds = [];
  if (Array.isArray(payload.images)) {
    const nextImages = normalizeImages(payload.images);
    const nextPublicIds = new Set(nextImages.map((image) => image.publicId).filter(Boolean));
    removedPublicIds = (product.images || [])
      .map((image) => image.publicId)
      .filter((publicId) => publicId && !nextPublicIds.has(publicId));
    product.images = nextImages;
  }

  try {
    await product.save();
  } catch (error) {
    if (error?.code === 11000) {
      if (error?.keyPattern?.sku || error?.keyValue?.sku) {
        throw ApiError.conflict(`A product with SKU "${payload.sku || product.sku}" already exists.`, [
          { field: 'sku', message: 'This SKU is already in use.' },
        ]);
      }
      if (error?.keyPattern?.slug || error?.keyValue?.slug) {
        throw ApiError.conflict('A product with a similar name already exists.');
      }
    }
    throw error;
  }

  if (removedPublicIds.length > 0) {
    await Promise.all(removedPublicIds.map((publicId) => deleteImage(publicId).catch(() => false)));
  }

  await product.populate('category', 'name slug');
  return serializeProduct(product);
}

export async function deleteProduct(id) {
  const product = await Product.findById(id).select('images');
  if (!product) throw ApiError.notFound('Product not found.');

  const publicIds = (product.images || [])
    .map((image) => image.publicId)
    .filter(Boolean);
  await product.deleteOne();

  if (publicIds.length > 0) {
    await Promise.all(publicIds.map((publicId) => deleteImage(publicId).catch(() => false)));
  }

  return { id: String(product._id) };
}
