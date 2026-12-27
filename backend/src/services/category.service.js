import crypto from 'node:crypto';

import Category from '../models/Category.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { slugify } from '../utils/slug.js';
import { deleteImage } from './storage.service.js';

function serializeCategory(category, counts = {}) {
  const raw = typeof category.toJSON === 'function' ? category.toJSON() : { ...category };
  return { ...raw, ...counts };
}

function normalizeImage(image) {
  if (!image || typeof image !== 'object') return null;
  const url = typeof image.url === 'string' ? image.url.trim() : '';
  if (!url) return null;
  const publicId = typeof image.publicId === 'string' ? image.publicId.trim() : '';
  return { url, publicId };
}

async function ensureUniqueName(name, excludeId) {
  const query = { name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' } };
  if (excludeId) query._id = { $ne: excludeId };
  const exists = await Category.exists(query);
  if (exists) throw ApiError.conflict(`A category named "${name}" already exists.`);
}

async function generateUniqueSlug(name, excludeId) {
  const base = (slugify(name) || `category-${crypto.randomBytes(3).toString('hex')}`).slice(0, 80);
  let candidate = base;
  for (let suffix = 2; suffix <= 100; suffix += 1) {
    const query = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Category.exists(query);
    if (!exists) return candidate;
    candidate = `${base}-${suffix}`;
  }
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

async function getCategoryCounts(categoryId) {
  const [productCount, activeProductCount] = await Promise.all([
    Product.countDocuments({ category: categoryId }),
    Product.countDocuments({ category: categoryId, isActive: true }),
  ]);
  return { productCount, activeProductCount };
}

export async function listPublicCategories() {
  const [categories, counts] = await Promise.all([
    Category.find({ isActive: true }).sort({ order: 1, createdAt: 1, _id: 1 }),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', productCount: { $sum: 1 } } },
    ]),
  ]);
  const countMap = new Map(counts.map((row) => [String(row._id), row.productCount]));
  return categories.map((category) =>
    serializeCategory(category, { productCount: countMap.get(String(category._id)) || 0 }),
  );
}

export async function getPublicCategoryBySlug(slug) {
  const normalized = String(slug).trim().toLowerCase();
  const category = await Category.findOne({ slug: normalized, isActive: true });
  if (!category) throw ApiError.notFound('Category not found.');
  const productCount = await Product.countDocuments({
    category: category._id,
    isActive: true,
  });
  return serializeCategory(category, { productCount });
}

export async function listAdminCategories() {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ order: 1, createdAt: 1, _id: 1 }),
    Product.aggregate([
      {
        $group: {
          _id: '$category',
          productCount: { $sum: 1 },
          activeProductCount: { $sum: { $cond: ['$isActive', 1, 0] } },
        },
      },
    ]),
  ]);
  const countMap = new Map(counts.map((row) => [String(row._id), row]));
  return categories.map((category) => {
    const row = countMap.get(String(category._id));
    return serializeCategory(category, {
      productCount: row?.productCount || 0,
      activeProductCount: row?.activeProductCount || 0,
    });
  });
}

export async function getCategoryById(id) {
  const category = await Category.findById(id);
  if (!category) throw ApiError.notFound('Category not found.');
  const counts = await getCategoryCounts(category._id);
  return serializeCategory(category, counts);
}

function handleDuplicateKey(error, name) {
  if (error?.code !== 11000) return false;
  if (error?.keyPattern?.name || error?.keyValue?.name) {
    throw ApiError.conflict(`A category named "${name}" already exists.`);
  }
  if (error?.keyPattern?.slug || error?.keyValue?.slug) {
    throw ApiError.conflict('A category with a similar name already exists.');
  }
  throw ApiError.conflict('A category with these details already exists.');
}

export async function createCategory(payload) {
  const name = String(payload.name).trim().replace(/\s+/g, ' ');
  await ensureUniqueName(name);
  const slug = await generateUniqueSlug(name);
  const image = normalizeImage(payload.image) || { url: '', publicId: '' };

  try {
    const category = await Category.create({
      name,
      slug,
      description: typeof payload.description === 'string' ? payload.description.trim() : '',
      image,
      order: payload.order !== undefined ? payload.order : 0,
      isActive: payload.isActive !== undefined ? payload.isActive === true : true,
    });
    return serializeCategory(category, { productCount: 0, activeProductCount: 0 });
  } catch (error) {
    if (handleDuplicateKey(error, name)) return null;
    throw error;
  }
}

export async function updateCategory(id, payload) {
  const category = await Category.findById(id);
  if (!category) throw ApiError.notFound('Category not found.');

  const oldPublicId = category.image?.publicId || '';
  let removeOldImage = false;

  if (payload.name !== undefined) {
    const name = String(payload.name).trim().replace(/\s+/g, ' ');
    if (name !== category.name) {
      await ensureUniqueName(name, category._id);
      category.name = name;
      category.slug = await generateUniqueSlug(name, category._id);
    }
  }
  if (payload.description !== undefined) {
    category.description = String(payload.description).trim();
  }
  if (payload.order !== undefined) category.order = payload.order;
  if (payload.isActive !== undefined) category.isActive = payload.isActive === true;

  if (payload.image !== undefined) {
    const image = payload.image === null ? null : normalizeImage(payload.image);
    if (image) {
      if (oldPublicId && oldPublicId !== image.publicId) removeOldImage = true;
      category.image = image;
    } else {
      category.image = { url: '', publicId: '' };
      removeOldImage = Boolean(oldPublicId);
    }
  }

  try {
    await category.save();
  } catch (error) {
    if (error?.code === 11000) {
      if (error?.keyPattern?.name || error?.keyValue?.name) {
        throw ApiError.conflict(`A category named "${category.name}" already exists.`);
      }
      if (error?.keyPattern?.slug || error?.keyValue?.slug) {
        throw ApiError.conflict('A category with a similar name already exists.');
      }
      throw ApiError.conflict('A category with these details already exists.');
    }
    throw error;
  }

  if (removeOldImage && oldPublicId) {
    try {
      await deleteImage(oldPublicId);
    } catch {
      // Old image cleanup is best-effort and never blocks the category update.
    }
  }

  const counts = await getCategoryCounts(category._id);
  return serializeCategory(category, counts);
}

export async function deleteCategory(id) {
  const category = await Category.findById(id);
  if (!category) throw ApiError.notFound('Category not found.');

  const productCount = await Product.countDocuments({ category: category._id });
  if (productCount > 0) {
    throw ApiError.conflict(
      `This category still has ${productCount} product(s). Move or delete those products before removing the category.`,
    );
  }

  const publicId = category.image?.publicId || '';
  await category.deleteOne();
  if (publicId) {
    try {
      await deleteImage(publicId);
    } catch {
      // Image cleanup is best-effort.
    }
  }
  return { id: String(category._id) };
}
