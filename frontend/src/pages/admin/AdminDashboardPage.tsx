import {
  Boxes,
  Clock3,
  IndianRupee,
  Package,
  ShoppingBag,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState, StatusBadge } from '../../components/common/ui';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage, isAbortError } from '../../lib/api';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type {
  DashboardStats,
  Order,
  OrderStatus,
  PaymentMethod,
} from '../../types';

const RANGE_OPTIONS = [7, 30, 90];

const STATUS_ORDER: OrderStatus[] = ['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const STATUS_COLORS: Record<OrderStatus, string> = {
  Placed: '#e0a92e',
  Packed: '#0284c7',
  Shipped: '#4f46e5',
  Delivered: '#059669',
  Cancelled: '#e11d48',
};

const PAYMENT_ORDER: PaymentMethod[] = ['Razorpay', 'COD'];
const PAYMENT_COLORS: Record<PaymentMethod, string> = {
  Razorpay: '#4a0e5c',
  COD: '#e0a92e',
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatChartDate(value: string): string {
  const parts = value.split('-');
  if (parts.length !== 3) return value;
  const month = MONTHS[Number(parts[1]) - 1];
  return month ? `${Number(parts[2])} ${month}` : value;
}

function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  return `₹${Math.round(value)}`;
}

function customerName(order: Order): string {
  if (order.customer && typeof order.customer === 'object') {
    return order.customer.name || 'Customer';
  }
  return order.shippingAddress.fullName || 'Customer';
}

function customerMeta(order: Order): string {
  if (order.customer && typeof order.customer === 'object') {
    return [order.customer.phone, order.customer.email].filter(Boolean).join(' · ');
  }
  return order.shippingAddress.phone || '';
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="flex h-56 items-center justify-center rounded-xl bg-cream-100/60 px-4 text-center text-sm text-plum-500">
      {message}
    </div>
  );
}

export function AdminDashboardPage() {
  useDocumentTitle('Admin Dashboard');

  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    adminService
      .getStats(days, controller.signal)
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((err: unknown) => {
        if (!active || isAbortError(err)) return;
        setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [days, reloadKey]);

  const statusData = stats
    ? STATUS_ORDER.map((status) => ({
        name: status,
        value: stats.statusCounts?.[status] ?? 0,
      }))
    : [];
  const statusTotal = statusData.reduce((sum, item) => sum + item.value, 0);

  const paymentData = stats
    ? PAYMENT_ORDER.map((method) => ({
        name: method === 'COD' ? 'Cash on Delivery' : 'Online (Razorpay)',
        method,
        count: stats.paymentMethods?.[method]?.count ?? 0,
        revenue: stats.paymentMethods?.[method]?.revenue ?? 0,
      }))
    : [];
  const paymentTotal = paymentData.reduce((sum, item) => sum + item.count, 0);

  const overview = stats?.overview;

  const kpis = overview
    ? [
        {
          label: 'Total revenue',
          value: formatCurrency(overview.totalRevenue),
          hint: `Avg. order ${formatCurrency(overview.averageOrderValue)}`,
          icon: IndianRupee,
          tone: 'bg-emerald-50 text-emerald-700',
        },
        {
          label: 'Total orders',
          value: String(overview.totalOrders),
          hint: `${overview.paidOrders} paid · ${overview.activeOrders} active`,
          icon: ShoppingBag,
          tone: 'bg-plum-100 text-plum-700',
        },
        {
          label: 'Orders today',
          value: String(overview.ordersToday),
          hint: `Revenue ${formatCurrency(overview.revenueToday)}`,
          icon: Clock3,
          tone: 'bg-sky-50 text-sky-700',
        },
        {
          label: 'Active orders',
          value: String(overview.activeOrders),
          hint: 'Placed, packed or shipped',
          icon: Package,
          tone: 'bg-indigo-50 text-indigo-700',
        },
        {
          label: 'Customers',
          value: String(overview.customersCount),
          hint: 'Registered customers',
          icon: Users,
          tone: 'bg-gold-100 text-gold-700',
        },
        {
          label: 'Products',
          value: String(overview.productsCount),
          hint: `${overview.activeProductsCount} active in store`,
          icon: Boxes,
          tone: 'bg-cream-200 text-plum-800',
        },
        {
          label: 'Low stock',
          value: String(overview.lowStockCount),
          hint: 'At or below threshold',
          icon: TriangleAlert,
          tone: 'bg-amber-50 text-amber-700',
        },
        {
          label: 'Out of stock',
          value: String(overview.outOfStockCount),
          hint: 'Needs restocking',
          icon: TriangleAlert,
          tone: 'bg-rose-50 text-rose-700',
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Admin overview</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-plum-600">
            Live store performance, stock health and recent orders.
          </p>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Stats date range">
          <span className="mr-1 text-xs font-semibold tracking-wide text-plum-500 uppercase">
            Range
          </span>
          {RANGE_OPTIONS.map((option) => {
            const active = days === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => setDays(option)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-plum-800 text-white shadow-sm'
                    : 'border border-plum-900/10 bg-white text-plum-700 hover:bg-plum-50'
                }`}
              >
                {option} days
              </button>
            );
          })}
        </div>
      </header>

      {loading ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="card space-y-3 p-4">
                <div className="skeleton h-3 w-24 rounded-full" />
                <div className="skeleton h-7 w-32 rounded-full" />
                <div className="skeleton h-3 w-36 rounded-full" />
              </div>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="card skeleton h-80 xl:col-span-2" />
            <div className="card skeleton h-80" />
          </div>
        </div>
      ) : error || !stats || !overview ? (
        <div className="card">
          <ErrorState
            title="Couldn't load the dashboard"
            message={error || 'Dashboard statistics are unavailable right now.'}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <article key={kpi.label} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold tracking-wide text-plum-500 uppercase">
                        {kpi.label}
                      </p>
                      <p className="mt-1.5 font-display text-2xl font-bold text-plum-950">
                        {kpi.value}
                      </p>
                      <p className="mt-1 text-xs text-plum-500">{kpi.hint}</p>
                    </div>
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kpi.tone}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <section className="card p-5 xl:col-span-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-plum-950">Revenue trend</h2>
                  <p className="mt-0.5 text-xs text-plum-500">
                    Paid revenue over the last {stats.rangeDays} days (IST)
                  </p>
                </div>
                <p className="text-xs font-semibold text-plum-600">
                  Generated {formatDateTime(stats.generatedAt)}
                </p>
              </div>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={stats.dailySales}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="adminRevenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#864c97" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#864c97" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ead7b8" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(value) => formatChartDate(String(value))}
                      tick={{ fontSize: 11, fill: '#6e3480' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e4cce9' }}
                      minTickGap={24}
                    />
                    <YAxis
                      tickFormatter={(value) => formatCompactCurrency(Number(value))}
                      tick={{ fontSize: 11, fill: '#6e3480' }}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      labelFormatter={(label) => formatChartDate(String(label))}
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid #e4cce9',
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#5b106e"
                      strokeWidth={2.5}
                      fill="url(#adminRevenueFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="card p-5">
              <h2 className="font-display text-xl font-bold text-plum-950">Orders by status</h2>
              <p className="mt-0.5 text-xs text-plum-500">All orders, all time</p>
              {statusTotal === 0 ? (
                <div className="mt-4">
                  <ChartEmpty message="No orders yet. Once customers order, status breakdown will appear here." />
                </div>
              ) : (
                <>
                  <div className="mt-2 h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusData.filter((item) => item.value > 0)}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {statusData
                            .filter((item) => item.value > 0)
                            .map((item) => (
                              <Cell
                                key={item.name}
                                fill={STATUS_COLORS[item.name as OrderStatus]}
                              />
                            ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #e4cce9',
                            fontSize: 12,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-2 space-y-2">
                    {statusData.map((item) => (
                      <li
                        key={item.name}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="flex items-center gap-2 text-plum-700">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: STATUS_COLORS[item.name as OrderStatus] }}
                            aria-hidden="true"
                          />
                          {item.name}
                        </span>
                        <span className="font-bold text-plum-950">{item.value}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <section className="card p-5">
              <h2 className="font-display text-xl font-bold text-plum-950">Payment mix</h2>
              <p className="mt-0.5 text-xs text-plum-500">Orders by payment method</p>
              {paymentTotal === 0 ? (
                <div className="mt-4">
                  <ChartEmpty message="No payment data yet." />
                </div>
              ) : (
                <>
                  <div className="mt-2 h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={paymentData.filter((item) => item.count > 0)}
                          dataKey="count"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={44}
                          outerRadius={72}
                          paddingAngle={2}
                        >
                          {paymentData
                            .filter((item) => item.count > 0)
                            .map((item) => (
                              <Cell
                                key={item.method}
                                fill={PAYMENT_COLORS[item.method]}
                              />
                            ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #e4cce9',
                            fontSize: 12,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-2 space-y-2.5">
                    {paymentData.map((item) => (
                      <li key={item.method} className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2 text-plum-700">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: PAYMENT_COLORS[item.method] }}
                            aria-hidden="true"
                          />
                          {item.name}
                        </span>
                        <span className="text-right">
                          <span className="font-bold text-plum-950">{item.count}</span>
                          <span className="ml-1.5 text-xs text-plum-500">
                            {formatCurrency(item.revenue)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section className="card p-5 xl:col-span-2">
              <h2 className="font-display text-xl font-bold text-plum-950">Category sales</h2>
              <p className="mt-0.5 text-xs text-plum-500">
                Paid revenue by category in the selected period
              </p>
              {stats.categorySales.length === 0 ? (
                <div className="mt-4">
                  <ChartEmpty message="No paid sales in this period yet." />
                </div>
              ) : (
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.categorySales}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#ead7b8" vertical={false} />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 10, fill: '#6e3480' }}
                        tickLine={false}
                        axisLine={{ stroke: '#e4cce9' }}
                        interval={0}
                        angle={-16}
                        textAnchor="end"
                        height={52}
                      />
                      <YAxis
                        tickFormatter={(value) => formatCompactCurrency(Number(value))}
                        tick={{ fontSize: 11, fill: '#6e3480' }}
                        tickLine={false}
                        axisLine={false}
                        width={56}
                      />
                      <Tooltip
                        formatter={(value) => formatCurrency(Number(value))}
                        cursor={{ fill: 'rgba(74, 14, 92, 0.06)' }}
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid #e4cce9',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="revenue" name="Revenue" fill="#4a0e5c" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <section className="card p-5 xl:col-span-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-plum-950">Top products</h2>
                  <p className="mt-0.5 text-xs text-plum-500">
                    Best sellers by paid revenue in the selected period
                  </p>
                </div>
              </div>
              {stats.topProducts.length === 0 ? (
                <p className="mt-4 rounded-xl bg-cream-100/60 px-4 py-6 text-center text-sm text-plum-500">
                  No paid sales in this period yet.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-plum-900/10">
                  {stats.topProducts.map((item, index) => (
                    <li
                      key={item.productId}
                      className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <span className="w-5 shrink-0 text-center text-sm font-bold text-plum-400">
                        {index + 1}
                      </span>
                      <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-plum-900/10 bg-plum-100">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 to-gold-100 text-[8px] font-bold text-plum-700">
                            Saree
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-plum-950">{item.name}</p>
                        <p className="mt-0.5 text-xs text-plum-500">
                          {item.units} unit(s) · {item.orders} order(s)
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-bold text-plum-950">
                        {formatCurrency(item.revenue)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-plum-950">Low stock alerts</h2>
                  <p className="mt-0.5 text-xs text-plum-500">Active products needing attention</p>
                </div>
              </div>
              {stats.lowStockProducts.length === 0 ? (
                <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-6 text-center text-sm text-emerald-800">
                  All active products are healthily stocked.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-plum-900/10">
                  {stats.lowStockProducts.map((product) => (
                    <li
                      key={product.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-plum-950">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-plum-500">
                          {[product.sku, product.category].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                            product.stock <= 0
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {product.stock}
                        </span>
                        <Link
                          to={`/admin/products?search=${encodeURIComponent(product.sku || product.name)}`}
                          className="link-quiet text-xs"
                        >
                          Manage
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-plum-900/10 px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-bold text-plum-950">Recent orders</h2>
                <p className="mt-0.5 text-xs text-plum-500">Latest 5 orders across the store</p>
              </div>
              <Link to="/admin/orders" className="link-quiet text-xs">
                View all orders
              </Link>
            </div>
            {stats.recentOrders.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-plum-500">No orders yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-cream-100/60 text-[11px] font-bold tracking-wide text-plum-500 uppercase">
                    <tr>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Placed</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-plum-900/10">
                    {stats.recentOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-cream-50">
                        <td className="px-5 py-3">
                          <p className="font-bold text-plum-950">#{order.orderNumber}</p>
                          <p className="mt-0.5 text-xs text-plum-500">
                            {order.itemCount ?? order.items.reduce((sum, item) => sum + item.quantity, 0)}{' '}
                            item(s)
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-plum-900">{customerName(order)}</p>
                          <p className="mt-0.5 text-xs text-plum-500">{customerMeta(order)}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-plum-700">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold whitespace-nowrap text-plum-950">
                          {formatCurrency(order.totalAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs font-semibold text-plum-700">
                              {order.paymentMethod}
                            </span>
                            <StatusBadge status={order.paymentStatus} kind="payment" />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={order.orderStatus} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            to={`/admin/orders/${order.id}`}
                            className="btn-outline h-8 px-3.5 text-xs"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
