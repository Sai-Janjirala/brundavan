import {
  Boxes,
  CalendarDays,
  IndianRupee,
  MessageCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ErrorState, StatusBadge } from '../../components/common/ui';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage, isAbortError } from '../../lib/api';
import {
  customerWhatsAppUrl,
  formatCurrency,
  formatShortDateTime,
} from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type { DashboardStats, Order } from '../../types';

const RANGE_OPTIONS = [7, 30, 90];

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

function customerPhone(order: Order): string {
  if (order.customer && typeof order.customer === 'object') {
    return order.customer.phone || order.shippingAddress.phone || '';
  }
  return order.shippingAddress.phone || '';
}

export function AdminDashboardPage() {
  useDocumentTitle('Overview · Admin');

  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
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

  useEffect(() => {
    let cancelled = false;
    adminService
      .listOrders({ page: 1, limit: 5, status: 'Placed', sort: 'oldest' })
      .then((result) => {
        if (!cancelled) setPendingOrders(result.items || []);
      })
      .catch(() => {
        if (!cancelled) setPendingOrders([]);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const overview = stats?.overview;
  const lowStockList = stats
    ? (stats.lowStockSarees ?? stats.lowStockProducts.filter((product) => product.stock <= 2))
    : [];
  const lowStockCount = overview?.lowStockSareeCount ?? lowStockList.length;
  const monthRevenue = overview?.revenueThisMonth ?? 0;
  const monthOrders = overview?.ordersThisMonth ?? 0;
  const pendingCount = overview?.pendingToPackCount ?? pendingOrders.length;

  const kpis = overview
    ? [
        {
          label: "Today's revenue",
          value: formatCurrency(overview.revenueToday),
          hint: `${overview.ordersToday} ${overview.ordersToday === 1 ? 'order' : 'orders'} today`,
          icon: IndianRupee,
          tone: 'bg-emerald-50 text-emerald-700',
        },
        {
          label: 'This month',
          value: formatCurrency(monthRevenue),
          hint: `${monthOrders} ${monthOrders === 1 ? 'order' : 'orders'} this month`,
          icon: CalendarDays,
          tone: 'bg-sky-50 text-sky-700',
        },
        {
          label: 'Total orders',
          value: String(overview.totalOrders),
          hint: `${overview.activeOrders} active now`,
          icon: ShoppingBag,
          tone: 'bg-plum-100 text-plum-700',
        },
        {
          label: 'Pending to pack',
          value: String(pendingCount),
          hint: 'New orders waiting',
          icon: Package,
          tone: 'bg-amber-50 text-amber-700',
        },
        {
          label: 'Low stock (≤ 2)',
          value: String(lowStockCount),
          hint: 'Active sarees to restock',
          icon: TriangleAlert,
          tone: 'bg-rose-50 text-rose-700',
        },
        {
          label: 'Live products',
          value: String(overview.activeProductsCount),
          hint: `${overview.productsCount} total in catalogue`,
          icon: Boxes,
          tone: 'bg-gold-100 text-gold-800',
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Shop admin</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-plum-950 sm:text-3xl">
            Overview
          </h1>
          <p className="mt-0.5 text-xs text-plum-600 sm:text-sm">
            Today&apos;s sales, orders waiting to pack and low-stock sarees.
          </p>
        </div>
        <button
          type="button"
          className="btn-outline h-9 px-3.5 text-xs"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </header>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="card space-y-2.5 p-4">
                <div className="skeleton h-3 w-20 rounded-full" />
                <div className="skeleton h-7 w-28 rounded-full" />
                <div className="skeleton h-3 w-24 rounded-full" />
              </div>
            ))}
          </div>
          <div className="card skeleton h-56" />
        </div>
      ) : error || !stats || !overview ? (
        <div className="card">
          <ErrorState
            title="Couldn't load the overview"
            message={error || 'Dashboard statistics are unavailable right now.'}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <article key={kpi.label} className="card p-3.5 sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] leading-tight font-bold tracking-wide text-plum-500 uppercase sm:text-[11px]">
                        {kpi.label}
                      </p>
                      <p className="mt-1.5 font-display text-xl leading-tight font-bold text-plum-950 sm:text-2xl">
                        {kpi.value}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-plum-500 sm:text-xs">
                        {kpi.hint}
                      </p>
                    </div>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${kpi.tone}`}
                    >
                      <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-plum-900/10 px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="font-display text-lg font-bold text-plum-950 sm:text-xl">
                  Pending to pack
                </h2>
                <p className="text-[11px] text-plum-500 sm:text-xs">
                  Newest orders that need packing
                </p>
              </div>
              <Link to="/admin/orders" className="link-quiet text-xs">
                All orders
              </Link>
            </div>
            {pendingOrders.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-plum-500">
                All caught up — no orders waiting to be packed.
              </p>
            ) : (
              <ul className="divide-y divide-plum-900/10">
                {pendingOrders.map((order) => {
                  const phone = customerPhone(order);
                  return (
                    <li key={order.id} className="px-4 py-3.5 sm:px-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/admin/orders/${order.id}`}
                            className="font-bold text-plum-950 hover:text-plum-700"
                          >
                            #{order.orderNumber}
                          </Link>
                          <p className="mt-0.5 truncate text-sm font-semibold text-plum-900">
                            {customerName(order)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-plum-500">
                            {order.shippingAddress.city}, {order.shippingAddress.state} ·{' '}
                            {formatShortDateTime(order.createdAt)}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-bold text-plum-950">
                          {formatCurrency(order.totalAmount)}
                        </p>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <StatusBadge status={order.orderStatus} />
                        <StatusBadge status={order.paymentStatus} kind="payment" />
                        {phone ? (
                          <a
                            href={customerWhatsAppUrl(
                              phone,
                              `Hello ${customerName(order)}, this is Brundavan Fashions regarding your order #${order.orderNumber}.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            WhatsApp
                          </a>
                        ) : null}
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="btn-outline h-8 px-3 text-xs"
                        >
                          Pack / details
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-plum-900/10 px-4 py-3.5 sm:px-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-plum-950 sm:text-xl">
                    Low stock sarees
                  </h2>
                  <p className="text-[11px] text-plum-500 sm:text-xs">
                    Active sarees with stock of 2 or less
                  </p>
                </div>
                <Link to="/admin/products" className="link-quiet text-xs">
                  Products
                </Link>
              </div>
              {lowStockList.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-emerald-700">
                  All active sarees are healthily stocked.
                </p>
              ) : (
                <ul className="divide-y divide-plum-900/10">
                  {lowStockList.map((product) => (
                    <li
                      key={product.id}
                      className="flex items-center gap-3 px-4 py-3 sm:px-5"
                    >
                      <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-plum-900/10 bg-plum-100">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 to-gold-100 text-[8px] font-bold text-plum-700">
                            Saree
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-plum-950">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-plum-500">
                          {[product.sku, product.category].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                          product.stock <= 0
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {product.stock} left
                      </span>
                      <Link
                        to={`/admin/products?search=${encodeURIComponent(product.sku || product.name)}`}
                        className="link-quiet shrink-0 text-xs"
                      >
                        Restock
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-plum-950 sm:text-xl">
                    Revenue trend
                  </h2>
                  <p className="text-[11px] text-plum-500 sm:text-xs">
                    Paid revenue in the selected period
                  </p>
                </div>
                <div className="flex items-center gap-1" role="group" aria-label="Stats date range">
                  {RANGE_OPTIONS.map((option) => {
                    const active = days === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDays(option)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? 'bg-plum-800 text-white shadow-sm'
                            : 'border border-plum-900/10 bg-white text-plum-700 hover:bg-plum-50'
                        }`}
                      >
                        {option}d
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 h-48 w-full sm:h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={stats.dailySales}
                    margin={{ top: 8, right: 6, left: 0, bottom: 0 }}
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
                      tick={{ fontSize: 10, fill: '#6e3480' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e4cce9' }}
                      minTickGap={28}
                    />
                    <YAxis
                      tickFormatter={(value) => formatCompactCurrency(Number(value))}
                      tick={{ fontSize: 10, fill: '#6e3480' }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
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
          </div>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-plum-900/10 px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="font-display text-lg font-bold text-plum-950 sm:text-xl">
                  Recent orders
                </h2>
                <p className="text-[11px] text-plum-500 sm:text-xs">Latest 5 orders</p>
              </div>
              <Link to="/admin/orders" className="link-quiet text-xs">
                View all
              </Link>
            </div>
            {stats.recentOrders.length === 0 ? (
              <EmptyState
                icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
                title="No orders yet"
                description="New orders from the storefront will appear here."
              />
            ) : (
              <ul className="divide-y divide-plum-900/10">
                {stats.recentOrders.map((order) => (
                  <li key={order.id} className="px-4 py-3.5 sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="font-bold text-plum-950 hover:text-plum-700"
                        >
                          #{order.orderNumber}
                        </Link>
                        <p className="mt-0.5 truncate text-sm font-semibold text-plum-900">
                          {customerName(order)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-plum-500">
                          {formatShortDateTime(order.createdAt)} · {order.paymentMethod === 'COD' ? 'COD' : 'Razorpay'}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-plum-950">
                          {formatCurrency(order.totalAmount)}
                        </p>
                        <div className="mt-1 flex flex-wrap justify-end gap-1">
                          <StatusBadge status={order.orderStatus} />
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
