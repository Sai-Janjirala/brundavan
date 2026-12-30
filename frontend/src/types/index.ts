export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export type UserRole = 'customer' | 'admin';

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface AddressInput {
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  isAdmin?: boolean;
  addresses: Address[];
  avatarUrl?: string;
  authProviders?: string[];
  emailVerifiedAt?: string | null;
  phoneVerifiedAt?: string | null;
  isActive?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthPayload {
  user: User;
  token: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface OtpSendResponse {
  phone: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
  devOtp?: string;
}

export interface OtpVerifyInput {
  phone: string;
  otp: string;
  name?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: { url: string; publicId: string };
  order: number;
  isActive: boolean;
  productCount: number;
  activeProductCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductImage {
  url: string;
  publicId?: string;
  alt?: string;
  isCover?: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: { id: string; name: string; slug: string };
  sku: string;
  mrp: number;
  sellingPrice: number;
  discountPercent: number | null;
  saleStart: string | null;
  saleEnd: string | null;
  fabric: string;
  color: { name: string; hex: string };
  blousePiece: { included: boolean; details: string };
  length: string;
  washCare: string;
  occasion: string;
  images: ProductImage[];
  stock: number;
  lowStockThreshold: number;
  soldCount: number;
  isFeatured: boolean;
  isActive: boolean;
  tags: string[];
  effectivePrice: number;
  effectiveDiscountPercent: number;
  coverImageUrl: string;
  inStock: boolean;
  isLowStock: boolean;
  isSaleActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface ProductDetailData {
  product: Product;
  related: Product[];
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'discount';

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  price: number;
  mrp: number;
  quantity: number;
  stock: number;
  categoryName: string;
}

export interface ShippingAddressInput {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
}

export type OrderStatus = 'Placed' | 'Packed' | 'Shipped' | 'Delivered' | 'Cancelled';
export type PaymentMethod = 'Razorpay' | 'COD';
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';

export interface OrderItem {
  product: string;
  category?: string;
  categoryName: string;
  name: string;
  slug: string;
  image: string;
  sku: string;
  fabric: string;
  color: string;
  price: number;
  mrp: number | null;
  quantity: number;
  lineTotal: number;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  changedAt: string;
  changedBy: string | null;
  note: string;
}

export interface OrderTrackingEvent {
  status: string;
  location?: string;
  message?: string;
  at?: string | null;
}

export interface OrderTracking {
  provider?: string;
  courier?: string;
  courierId?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  awb?: string;
  labelUrl?: string;
  providerOrderId?: string;
  shipmentStatus?: string;
  statusCode?: string;
  lastLocation?: string;
  lastMessage?: string;
  events?: OrderTrackingEvent[];
  estimatedDeliveryDate?: string | null;
  bookedAt?: string | null;
  lastSyncedAt?: string | null;
  labelPending?: boolean;
  labelError?: string;
}

export interface ShipmentTracking {
  awb: string;
  status: string;
  statusCode?: string;
  location?: string;
  message?: string;
  courier?: string;
  orderNumber?: string;
  orderId?: string;
  estimatedDeliveryDate?: string | null;
  trackingUrl?: string | null;
  events: OrderTrackingEvent[];
  lastSyncedAt?: string | null;
  cached?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  customer: string | { id: string; name: string; email: string; phone: string };
  items: OrderItem[];
  shippingAddress: ShippingAddressInput;
  subtotal: number;
  shippingFee: number;
  codFee: number;
  discount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpay?: { orderId?: string; paymentId?: string };
  paidAt: string | null;
  orderStatus: OrderStatus;
  statusHistory: StatusHistoryEntry[];
  stockDeducted: boolean;
  stockDeductedAt: string | null;
  stockRestoredAt: string | null;
  tracking?: OrderTracking;
  customerNote?: string;
  cancelReason?: string;
  cancelledAt?: string | null;
  deliveredAt?: string | null;
  itemCount?: number;
  isPaid?: boolean;
  canBeCancelled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderPayload {
  items: { product: string; quantity: number }[];
  shippingAddress: ShippingAddressInput;
  paymentMethod: PaymentMethod;
  customerNote?: string;
  idempotencyKey?: string;
}

export interface PaymentConfig {
  configured: boolean;
  razorpayEnabled: boolean;
  codEnabled: boolean;
  keyId: string;
  currency: string;
  name: string;
  description: string;
  shippingFee: number;
  freeShippingThreshold: number;
  codFee: number;
}

export interface CodPaymentData {
  method: 'COD';
  gateway: null;
  orderId: string;
  orderNumber: string;
  amountPaise: number;
  totalAmount: number;
  currency: string;
}

export interface RazorpayPaymentData {
  method: 'Razorpay';
  gateway: 'razorpay';
  configured: boolean;
  keyId: string;
  razorpayOrderId: string;
  orderId: string;
  orderNumber: string;
  amountPaise: number;
  totalAmount: number;
  currency: string;
  description: string;
  prefill: { name: string; contact: string };
}

export type PaymentData = CodPaymentData | RazorpayPaymentData;

export interface CreateOrderResult {
  order: Order;
  payment: PaymentData;
}

export interface RazorpayVerifyPayload {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface ShopQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  sort?: ProductSort;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  featured?: boolean;
}

export type AdminProductSort =
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'stock_asc'
  | 'stock_desc'
  | 'sold_desc'
  | 'name_asc';

export type AdminOrderSort = 'newest' | 'oldest' | 'total_desc' | 'total_asc';

export type InventoryLogType =
  | 'restock'
  | 'manual_adjustment'
  | 'order_placed'
  | 'order_cancelled'
  | 'order_returned'
  | 'order_payment_failed';

export interface AdminProductQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  sort?: AdminProductSort;
  isActive?: boolean;
  isFeatured?: boolean;
  lowStock?: boolean;
  outOfStock?: boolean;
}

export interface AdminProductPayload {
  name: string;
  description: string;
  category: string;
  sku?: string;
  mrp: number;
  sellingPrice?: number;
  discountPercent?: number;
  fabric: string;
  color: { name: string; hex?: string };
  blousePiece?: { included?: boolean; details?: string };
  length?: string;
  washCare?: string;
  occasion?: string;
  images: ProductImage[];
  stock?: number;
  lowStockThreshold?: number;
  isFeatured?: boolean;
  isActive?: boolean;
  tags?: string[];
  saleStart?: string | null;
  saleEnd?: string | null;
}

export interface AdminCategoryPayload {
  name: string;
  description?: string;
  image?: { url: string; publicId?: string } | null;
  order?: number;
  isActive?: boolean;
}

export type StockAction = 'restock' | 'adjust' | 'set';

export interface StockAdjustPayload {
  action: StockAction;
  quantity: number;
  note?: string;
}

export interface UploadedImage {
  url: string;
  publicId: string;
  provider?: string;
  width?: number;
  height?: number;
}

export interface InventoryLogActor {
  id: string;
  name: string;
  email: string;
}

export interface InventoryLogProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
}

export interface InventoryLog {
  id: string;
  product: InventoryLogProduct | string | null;
  type: InventoryLogType;
  delta: number;
  stockBefore: number;
  stockAfter: number;
  order: string | null;
  actor: InventoryLogActor | null;
  note: string;
  createdAt: string;
}

export interface InventoryLogsQuery {
  page?: number;
  limit?: number;
  product?: string;
  type?: InventoryLogType;
}

export interface AdminOrdersQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: AdminOrderSort;
}

export interface UpdateOrderStatusPayload {
  status: OrderStatus;
  note?: string;
  tracking?: { courier?: string; trackingNumber?: string; trackingUrl?: string };
}

export interface CreateShipmentPayload {
  courierId?: string | null;
  weightGrams?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
}

export interface ShipmentInfo {
  provider: string;
  awb: string | null;
  courier: string | null;
  courierId: string | null;
  trackingUrl: string | null;
  labelUrl: string | null;
  labelPending: boolean;
  labelRetryable: boolean;
  providerOrderId: string | null;
  status: string | null;
  estimatedDeliveryDate: string | null;
  labelError?: string;
}

export interface ShipmentResponse {
  order: Order;
  shipment: ShipmentInfo;
  alreadyAvailable?: boolean;
}

export interface ShippingStatus {
  provider: string;
  configured: boolean;
  warehouseConfigured: boolean;
  warehouseName: string;
  pickupPincode: string;
  webhookConfigured: boolean;
  baseUrl?: string;
}

export interface DashboardOverview {
  totalRevenue: number;
  totalOrders: number;
  paidOrders: number;
  averageOrderValue: number;
  ordersToday: number;
  revenueToday: number;
  revenueThisMonth?: number;
  ordersThisMonth?: number;
  pendingToPackCount?: number;
  activeOrders: number;
  customersCount: number;
  productsCount: number;
  activeProductsCount: number;
  lowStockCount: number;
  lowStockSareeCount?: number;
  outOfStockCount: number;
}

export interface DailySalesPoint {
  date: string;
  orders: number;
  paidOrders: number;
  revenue: number;
}

export interface CategorySalesPoint {
  categoryId: string;
  name: string;
  revenue: number;
  units: number;
  orders: number;
}

export interface TopProductPoint {
  productId: string;
  name: string;
  slug: string;
  image: string;
  revenue: number;
  units: number;
  orders: number;
}

export interface LowStockProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  category: string;
  image: string;
}

export interface DashboardStats {
  generatedAt: string;
  rangeDays: number;
  rangeStart: string;
  overview: DashboardOverview;
  statusCounts: Record<OrderStatus, number>;
  paymentMethods: Record<PaymentMethod, { count: number; revenue: number }>;
  dailySales: DailySalesPoint[];
  categorySales: CategorySalesPoint[];
  topProducts: TopProductPoint[];
  lowStockProducts: LowStockProduct[];
  lowStockSarees?: LowStockProduct[];
  recentOrders: Order[];
}
