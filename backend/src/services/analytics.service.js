import config from '../config/env.js';
import Order, { ORDER_STATUSES, PAYMENT_METHODS } from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { round2 } from '../utils/money.js';
import { serializeOrder } from '../utils/serializers.js';

const IST_OFFSET_MINUTES = 330;
const DAY_MS = 24 * 60 * 60 * 1000;
const IST_TIMEZONE = 'Asia/Kolkata';

function istDateKey(date) {
  return new Date(date.getTime() + IST_OFFSET_MINUTES * 60000).toISOString().slice(0, 10);
}

export async function getDashboardStats(days = 30) {
  const parsedDays = Number.isInteger(days) ? days : Number.parseInt(days, 10);
  const rangeDays = Math.min(Math.max(Number.isFinite(parsedDays) ? parsedDays : 30, 1), 90);
  const now = new Date();
  const startOfTodayIst = new Date(
    Math.floor((now.getTime() + IST_OFFSET_MINUTES * 60000) / DAY_MS) * DAY_MS -
      IST_OFFSET_MINUTES * 60000,
  );
  const istNow = new Date(now.getTime() + IST_OFFSET_MINUTES * 60000);
  const startOfMonthIst = new Date(
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), 1) - IST_OFFSET_MINUTES * 60000,
  );
  const rangeStart = new Date(startOfTodayIst.getTime() - (rangeDays - 1) * DAY_MS);

  const [
    orderTotalsRows,
    statusRows,
    paymentRows,
    dailyRows,
    categoryRows,
    topProductRows,
    lowStockDocs,
    lowStockSareeDocs,
    recentOrders,
    customersCount,
    productsCount,
    activeProductsCount,
    lowStockCount,
    lowStockSareeCount,
    outOfStockCount,
  ] = await Promise.all([
    Order.aggregate([
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          paidOrders: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, 1, 0] } },
          totalRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$totalAmount', 0] },
          },
          activeOrders: {
            $sum: {
              $cond: [{ $in: ['$orderStatus', ['Placed', 'Packed', 'Shipped']] }, 1, 0],
            },
          },
          ordersToday: {
            $sum: { $cond: [{ $gte: ['$createdAt', startOfTodayIst] }, 1, 0] },
          },
          revenueToday: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$paymentStatus', 'Paid'] },
                    { $gte: ['$createdAt', startOfTodayIst] },
                  ],
                },
                '$totalAmount',
                0,
              ],
            },
          },
          revenueThisMonth: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$paymentStatus', 'Paid'] },
                    { $gte: ['$createdAt', startOfMonthIst] },
                  ],
                },
                '$totalAmount',
                0,
              ],
            },
          },
          ordersThisMonth: {
            $sum: { $cond: [{ $gte: ['$createdAt', startOfMonthIst] }, 1, 0] },
          },
          pendingToPackCount: {
            $sum: { $cond: [{ $eq: ['$orderStatus', 'Placed'] }, 1, 0] },
          },
        },
      },
    ]),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Order.aggregate([
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          revenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$totalAmount', 0] },
          },
        },
      },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: rangeStart } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: IST_TIMEZONE,
            },
          },
          orders: { $sum: 1 },
          paidOrders: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, 1, 0] } },
          revenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$totalAmount', 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: rangeStart }, paymentStatus: 'Paid' } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.category',
          name: { $first: '$items.categoryName' },
          revenue: { $sum: '$items.lineTotal' },
          units: { $sum: '$items.quantity' },
          orderIds: { $addToSet: '$_id' },
        },
      },
      {
        $project: {
          name: 1,
          revenue: { $round: ['$revenue', 2] },
          units: 1,
          orders: { $size: '$orderIds' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 8 },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: rangeStart }, paymentStatus: 'Paid' } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          slug: { $first: '$items.slug' },
          image: { $first: '$items.image' },
          revenue: { $sum: '$items.lineTotal' },
          units: { $sum: '$items.quantity' },
          orderIds: { $addToSet: '$_id' },
        },
      },
      {
        $project: {
          name: 1,
          slug: 1,
          image: 1,
          revenue: { $round: ['$revenue', 2] },
          units: 1,
          orders: { $size: '$orderIds' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
    ]),
    Product.find({
      isActive: true,
      $expr: {
        $lte: [
          '$stock',
          { $ifNull: ['$lowStockThreshold', config.store.defaultLowStockThreshold] },
        ],
      },
    })
      .sort({ stock: 1, name: 1 })
      .limit(10)
      .populate('category', 'name'),
    Product.find({ isActive: true, stock: { $lte: 2 } })
      .sort({ stock: 1, name: 1 })
      .limit(20)
      .populate('category', 'name'),
    Order.find()
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .populate('customer', 'name email phone'),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments({}),
    Product.countDocuments({ isActive: true }),
    Product.countDocuments({
      isActive: true,
      $expr: {
        $and: [
          { $gt: ['$stock', 0] },
          {
            $lte: [
              '$stock',
              { $ifNull: ['$lowStockThreshold', config.store.defaultLowStockThreshold] },
            ],
          },
        ],
      },
    }),
    Product.countDocuments({ isActive: true, stock: { $lte: 2 } }),
    Product.countDocuments({ isActive: true, stock: { $lte: 0 } }),
  ]);

  const totals = orderTotalsRows[0] || {};
  const totalOrders = totals.totalOrders || 0;
  const paidOrders = totals.paidOrders || 0;
  const totalRevenue = round2(totals.totalRevenue || 0);

  const overview = {
    totalRevenue,
    totalOrders,
    paidOrders,
    averageOrderValue: paidOrders > 0 ? round2(totalRevenue / paidOrders) : 0,
    ordersToday: totals.ordersToday || 0,
    revenueToday: round2(totals.revenueToday || 0),
    revenueThisMonth: round2(totals.revenueThisMonth || 0),
    ordersThisMonth: totals.ordersThisMonth || 0,
    pendingToPackCount: totals.pendingToPackCount || 0,
    activeOrders: totals.activeOrders || 0,
    customersCount,
    productsCount,
    activeProductsCount,
    lowStockCount,
    lowStockSareeCount,
    outOfStockCount,
  };

  const statusCounts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
  for (const row of statusRows) {
    if (row._id && row._id in statusCounts) statusCounts[row._id] = row.count;
  }

  const paymentMethods = Object.fromEntries(
    PAYMENT_METHODS.map((method) => [method, { count: 0, revenue: 0 }]),
  );
  for (const row of paymentRows) {
    if (row._id && paymentMethods[row._id]) {
      paymentMethods[row._id] = {
        count: row.count || 0,
        revenue: round2(row.revenue || 0),
      };
    }
  }

  const dailyByDate = new Map(dailyRows.map((row) => [row._id, row]));
  const dailySales = [];
  for (let index = 0; index < rangeDays; index += 1) {
    const dateKey = istDateKey(new Date(rangeStart.getTime() + index * DAY_MS));
    const row = dailyByDate.get(dateKey);
    dailySales.push({
      date: dateKey,
      orders: row?.orders || 0,
      paidOrders: row?.paidOrders || 0,
      revenue: round2(row?.revenue || 0),
    });
  }

  const categorySales = categoryRows.map((row) => ({
    categoryId: String(row._id),
    name: row.name || 'Uncategorised',
    revenue: round2(row.revenue || 0),
    units: row.units || 0,
    orders: row.orders || 0,
  }));

  const topProducts = topProductRows.map((row) => ({
    productId: String(row._id),
    name: row.name || '',
    slug: row.slug || '',
    image: row.image || '',
    revenue: round2(row.revenue || 0),
    units: row.units || 0,
    orders: row.orders || 0,
  }));

  const serializeLowStock = (product) => ({
    id: String(product._id),
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    stock: product.stock,
    lowStockThreshold: product.lowStockThreshold,
    category:
      typeof product.category === 'object' && product.category?.name
        ? product.category.name
        : '',
    image: product.coverImageUrl || '',
  });

  const lowStockProducts = lowStockDocs.map(serializeLowStock);
  const lowStockSarees = lowStockSareeDocs.map(serializeLowStock);

  return {
    generatedAt: new Date().toISOString(),
    rangeDays,
    rangeStart: rangeStart.toISOString(),
    overview,
    statusCounts,
    paymentMethods,
    dailySales,
    categorySales,
    topProducts,
    lowStockProducts,
    lowStockSarees,
    recentOrders: recentOrders.map((order) =>
      serializeOrder(order, { includeCustomer: true }),
    ),
  };
}
