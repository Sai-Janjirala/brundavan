import { runInTransaction } from '../config/db.js';
import InventoryLog from '../models/InventoryLog.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { buildPaginationMeta, getPagination } from '../utils/pagination.js';

function safeNote(note, fallback = '') {
  const text = typeof note === 'string' && note.trim() ? note.trim() : fallback;
  return text.slice(0, 300);
}

function stockConflict(message, code) {
  return new ApiError(409, message, { code });
}

function logQueryOptions(session) {
  return session ? { session, ordered: true } : {};
}

export async function deductStockForItems(items, options = {}) {
  const {
    session,
    order = null,
    actor = null,
    type = 'order_placed',
    note = '',
  } = options;

  const orderId = order && order._id ? order._id : order || null;
  const sorted = [...(items || [])].sort((a, b) =>
    String(a.product).localeCompare(String(b.product)),
  );
  const logs = [];

  for (const item of sorted) {
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) continue;

    const updateOptions = { returnDocument: 'after' };
    if (session) updateOptions.session = session;

    const updated = await Product.findOneAndUpdate(
      { _id: item.product, isActive: true, stock: { $gte: quantity } },
      { $inc: { stock: -quantity, soldCount: quantity } },
      updateOptions,
    );

    if (!updated) {
      const lookup = Product.findById(item.product).select('name stock isActive');
      if (session) lookup.session(session);
      const product = await lookup;

      if (!product || !product.isActive) {
        throw stockConflict(
          product
            ? `"${product.name}" is no longer available for purchase.`
            : `Product "${item.name || item.product}" is no longer available.`,
          'PRODUCT_UNAVAILABLE',
        );
      }

      throw stockConflict(
        product.stock > 0
          ? `Only ${product.stock} unit(s) of "${product.name}" are available. Please update your order.`
          : `"${product.name}" is out of stock.`,
        'INSUFFICIENT_STOCK',
      );
    }

    logs.push({
      product: updated._id,
      type,
      delta: -quantity,
      stockBefore: updated.stock + quantity,
      stockAfter: updated.stock,
      order: orderId,
      actor: actor || null,
      note: safeNote(note, `Stock deducted for ${quantity} unit(s)`),
    });
  }

  if (logs.length > 0) {
    await InventoryLog.create(logs, logQueryOptions(session));
  }
  return logs.length;
}

export async function restoreStockForItems(items, options = {}) {
  const {
    session,
    order = null,
    actor = null,
    type = 'order_cancelled',
    note = '',
  } = options;

  const orderId = order && order._id ? order._id : order || null;
  const logs = [];

  for (const item of items || []) {
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) continue;

    const updateOptions = { returnDocument: 'after', updatePipeline: true };
    if (session) updateOptions.session = session;

    const updated = await Product.findOneAndUpdate(
      { _id: item.product },
      [
        {
          $set: {
            stock: { $add: [{ $ifNull: ['$stock', 0] }, quantity] },
            soldCount: {
              $max: [0, { $subtract: [{ $ifNull: ['$soldCount', 0] }, quantity] }],
            },
          },
        },
      ],
      updateOptions,
    );

    if (!updated) continue;

    logs.push({
      product: updated._id,
      type,
      delta: quantity,
      stockBefore: Math.max(updated.stock - quantity, 0),
      stockAfter: updated.stock,
      order: orderId,
      actor: actor || null,
      note: safeNote(note, `Stock restored for ${quantity} unit(s)`),
    });
  }

  if (logs.length > 0) {
    await InventoryLog.create(logs, logQueryOptions(session));
  }
  return logs.length;
}

export async function adjustProductStock(productId, { action, quantity, note } = {}, actorId = null) {
  const qty = Number(quantity);
  const invalid = (message) =>
    ApiError.unprocessable('Validation failed.', [{ field: 'quantity', message }]);

  if (!['restock', 'adjust', 'set'].includes(action)) {
    throw ApiError.badRequest("Action must be one of: 'restock', 'adjust', or 'set'.");
  }
  if (!Number.isInteger(qty)) throw invalid('Quantity must be a whole number.');
  if (action === 'restock' && qty <= 0) {
    throw invalid('Restock quantity must be greater than zero.');
  }
  if (action === 'adjust' && qty === 0) {
    throw invalid('Adjustment quantity cannot be zero.');
  }
  if (action === 'set' && qty < 0) {
    throw invalid('Stock level cannot be negative.');
  }

  const defaultNotes = {
    restock: 'Stock restocked',
    adjust: 'Manual stock adjustment',
    set: 'Stock level set manually',
  };

  const { product, log } = await runInTransaction(async (session) => {
    const current = await Product.findById(productId).session(session);
    if (!current) throw ApiError.notFound('Product not found.');

    const before = current.stock;
    const after = action === 'set' ? qty : before + qty;

    if (after < 0) {
      throw stockConflict(
        `Stock cannot go below zero. Current stock is ${before} unit(s).`,
        'INSUFFICIENT_STOCK',
      );
    }
    if (after === before) {
      throw ApiError.badRequest(`Stock is already ${before} unit(s). Choose a different stock level.`);
    }

    current.stock = after;
    await current.save({ session });

    const [createdLog] = await InventoryLog.create(
      [
        {
          product: current._id,
          type: action === 'restock' ? 'restock' : 'manual_adjustment',
          delta: after - before,
          stockBefore: before,
          stockAfter: after,
          actor: actorId || null,
          note: safeNote(note, defaultNotes[action]),
        },
      ],
      { session },
    );

    return { product: current, log: createdLog };
  });

  await Promise.all([
    product.populate('category', 'name slug'),
    log.populate('actor', 'name email'),
  ]);
  return { product, log };
}

function serializeLog(log) {
  const raw = typeof log.toJSON === 'function' ? log.toJSON() : { ...log };
  if (raw.product && typeof raw.product === 'object') {
    raw.product = {
      id: String(raw.product._id || raw.product.id),
      name: raw.product.name || '',
      slug: raw.product.slug || '',
      sku: raw.product.sku || '',
    };
  }
  if (raw.actor && typeof raw.actor === 'object') {
    raw.actor = {
      id: String(raw.actor._id || raw.actor.id),
      name: raw.actor.name || '',
      email: raw.actor.email || '',
    };
  }
  return raw;
}

export async function listInventoryLogs(query = {}) {
  const { page, limit, skip } = getPagination(query, { defaultLimit: 20, maxLimit: 100 });
  const filter = {};
  if (query.product) filter.product = query.product;
  if (query.type) filter.type = query.type;

  const [logs, total] = await Promise.all([
    InventoryLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('product', 'name slug sku')
      .populate('actor', 'name email'),
    InventoryLog.countDocuments(filter),
  ]);

  return {
    items: logs.map(serializeLog),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}
