import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const backendDir = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const root = new URL('../src', import.meta.url).href.replace(/\/$/, '');

let replSet;
let server;

try {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  const uri = replSet.getUri();
  process.env.ADMIN_EMAILS = 'admin@ui.test';
  process.env.MONGODB_URI = uri;
  delete process.env.MONGODB_DB_NAME;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'e2e-test-secret-that-is-definitely-long-enough-123456';
  process.env.CORS_ORIGINS = 'http://localhost:5173';
  process.env.DEV_MOCK_OTP = 'true';
  process.env.RATE_LIMIT_MAX = '5000';
  process.env.AUTH_RATE_LIMIT_MAX = '1000';
  process.env.OTP_SEND_RATE_LIMIT_MAX = '1000';
  process.env.OTP_VERIFY_RATE_LIMIT_MAX = '1000';
  process.env.PAYMENT_RATE_LIMIT_MAX = '1000';
  process.env.GOOGLE_CLIENT_ID = '';
  process.env.RAZORPAY_KEY_ID = 'rzp_test_fake_key';
  process.env.RAZORPAY_KEY_SECRET = 'fake_razorpay_secret';
  process.env.IMAGE_STORAGE = 'mock';
  process.env.SHIPPING_FEE = '79';
  process.env.FREE_SHIPPING_THRESHOLD = '1999';
  process.env.COD_FEE = '0';
  process.env.MAX_QTY_PER_ITEM = '10';

  // Create a legacy COD fixture for admin fulfillment coverage only.
  const { default: config } = await import(`${root}/config/env.js`);
  config.store.codEnabled = true;
  const { default: app } = await import(`${root}/app.js`);
  const { connectDB } = await import(`${root}/config/db.js`);
  const { default: User } = await import(`${root}/models/User.js`);

  await connectDB();
  server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function api(path, { method = 'GET', token, body } = {}) {
    const options = { method, headers: {} };
    if (token) options.headers.Authorization = `Bearer ${token}`;
    if (body instanceof FormData) {
      options.body = body;
    } else if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const response = await fetch(`${base}${path}`, options);
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: response.status, body: json };
  }

  await User.create({
    name: 'Admin UI Test',
    email: 'admin@ui.test',
    phone: '9000000000',
    password: 'AdminPass@123',
    role: 'admin',
    emailVerifiedAt: new Date(),
  });
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@ui.test', password: 'AdminPass@123' },
  });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  const adminToken = login.body.data.token;

  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Asha Rao', email: 'asha@ui.test', phone: '9876543210', password: 'Customer@123' },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  const customerToken = reg.body.data.token;

  const uploadForm = new FormData();
  uploadForm.append('image', new Blob([Buffer.from('fake-png-bytes')], { type: 'image/png' }), 'saree.png');
  uploadForm.append('folder', 'categories');
  const upload = await api('/api/admin/uploads', {
    method: 'POST',
    token: adminToken,
    body: uploadForm,
  });
  assert.equal(upload.status, 201, JSON.stringify(upload.body));
  const uploaded = upload.body.data.image;
  assert.ok(uploaded.url && uploaded.publicId);
  console.log('PASS upload image (FormData, categories folder)');

  const createCategoryPayload = {
    name: 'Silk Sarees',
    description: '',
    order: 0,
    isActive: true,
    image: null,
  };
  const categoryCreate = await api('/api/admin/categories', {
    method: 'POST',
    token: adminToken,
    body: createCategoryPayload,
  });
  assert.equal(categoryCreate.status, 201, JSON.stringify(categoryCreate.body));
  const category = categoryCreate.body.data.category;
  assert.equal(category.name, 'Silk Sarees');
  console.log('PASS category create with image:null');

  const categoryImage = await api(`/api/admin/categories/${category.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      name: 'Silk Sarees',
      description: 'Handwoven silk',
      order: 0,
      isActive: true,
      image: { url: uploaded.url, publicId: uploaded.publicId },
    },
  });
  assert.equal(categoryImage.status, 200, JSON.stringify(categoryImage.body));
  const categoryClear = await api(`/api/admin/categories/${category.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      name: 'Silk Sarees',
      description: 'Handwoven silk',
      order: 0,
      isActive: true,
      image: null,
    },
  });
  assert.equal(categoryClear.status, 200, JSON.stringify(categoryClear.body));
  assert.equal(categoryClear.body.data.category.image.url, '');
  console.log('PASS category update image set/clear');

  const productCreatePayload = {
    name: 'Kanchipuram Pure Silk Saree - Maroon',
    description: 'Handwoven Kanchipuram silk saree with gold zari border.',
    category: category.id,
    mrp: 6499,
    sellingPrice: 5499,
    fabric: 'Kanchipuram Silk',
    color: { name: 'Maroon', hex: '' },
    blousePiece: { included: true, details: 'Unstitched blouse piece (0.8 m) included' },
    length: '5.5 m',
    washCare: 'Dry clean only',
    occasion: '',
    images: [{ url: uploaded.url, publicId: uploaded.publicId, alt: '', isCover: true }],
    lowStockThreshold: 5,
    isFeatured: false,
    isActive: true,
    tags: [],
    saleStart: null,
    saleEnd: null,
    stock: 3,
  };
  const productCreate = await api('/api/admin/products', {
    method: 'POST',
    token: adminToken,
    body: productCreatePayload,
  });
  assert.equal(productCreate.status, 201, JSON.stringify(productCreate.body));
  const product = productCreate.body.data.product;
  assert.equal(product.discountPercent, 15);
  assert.equal(product.stock, 3);
  assert.equal(product.category.id, category.id);
  assert.equal(product.images[0].publicId, uploaded.publicId);
  console.log('PASS product create with ProductFormModal payload');

  const productUpdatePayload = {
    ...productCreatePayload,
    mrp: 5999,
    sellingPrice: 4799,
    color: { name: 'Maroon', hex: '#7B1E2B' },
    tags: ['silk', 'wedding'],
    saleStart: '2026-12-01T00:00:00.000Z',
    saleEnd: '2026-12-31T23:59:59.000Z',
    images: [
      { url: uploaded.url, publicId: uploaded.publicId, alt: 'Maroon silk saree', isCover: true },
      { url: 'https://example.com/detail.jpg', publicId: '', alt: 'Detail view', isCover: false },
    ],
  };
  delete productUpdatePayload.stock;
  const productUpdate = await api(`/api/admin/products/${product.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: productUpdatePayload,
  });
  assert.equal(productUpdate.status, 200, JSON.stringify(productUpdate.body));
  const updated = productUpdate.body.data.product;
  assert.equal(updated.stock, 3);
  assert.equal(updated.discountPercent, 20);
  assert.equal(updated.color.hex, '#7B1E2B');
  assert.equal(updated.images.length, 2);
  assert.ok(updated.saleStart && updated.saleEnd);
  console.log('PASS product update with ProductFormModal payload');

  const productUpdateNullSale = await api(`/api/admin/products/${product.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: { ...productUpdatePayload, saleStart: null, saleEnd: null },
  });
  assert.equal(productUpdateNullSale.status, 200, JSON.stringify(productUpdateNullSale.body));
  assert.equal(productUpdateNullSale.body.data.product.saleStart, null);
  assert.equal(productUpdateNullSale.body.data.product.saleEnd, null);
  console.log('PASS product update clears sale window with nulls');

  const restock = await api(`/api/admin/products/${product.id}/stock`, {
    method: 'PATCH',
    token: adminToken,
    body: { action: 'restock', quantity: 4, note: 'New lot from weaver' },
  });
  assert.equal(restock.status, 200, JSON.stringify(restock.body));
  assert.equal(restock.body.data.product.stock, 7);
  const adjust = await api(`/api/admin/products/${product.id}/stock`, {
    method: 'PATCH',
    token: adminToken,
    body: { action: 'adjust', quantity: -2, note: 'Damaged during handling' },
  });
  assert.equal(adjust.status, 200, JSON.stringify(adjust.body));
  assert.equal(adjust.body.data.product.stock, 5);
  const set = await api(`/api/admin/products/${product.id}/stock`, {
    method: 'PATCH',
    token: adminToken,
    body: { action: 'set', quantity: 6, note: 'Physical stock count' },
  });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.equal(set.body.data.product.stock, 6);
  console.log('PASS stock adjust restock/adjust/set with StockAdjustModal payloads');

  const logs = await api(
    `/api/admin/inventory-logs?page=1&limit=20&product=${product.id}&type=manual_adjustment`,
    { token: adminToken },
  );
  assert.equal(logs.status, 200, JSON.stringify(logs.body));
  assert.ok(logs.body.data.items.length >= 2);
  const log = logs.body.data.items[0];
  assert.equal(log.product.id, product.id);
  assert.ok(log.product.name && log.product.sku);
  assert.equal(log.actor.name, 'Admin UI Test');
  assert.equal(typeof log.delta, 'number');
  assert.ok(log.stockBefore !== undefined && log.stockAfter !== undefined);
  console.log('PASS inventory logs query shape');

  const address = {
    fullName: 'Asha Rao',
    phone: '9876543210',
    line1: '12 MG Road',
    city: 'Warangal',
    state: 'Telangana',
    pincode: '506001',
  };
  const orderCreate = await api('/api/orders', {
    method: 'POST',
    token: customerToken,
    body: {
      items: [{ product: product.id, quantity: 2 }],
      shippingAddress: address,
      paymentMethod: 'COD',
      idempotencyKey: 'ui-contract-order-1',
    },
  });
  assert.equal(orderCreate.status, 201, JSON.stringify(orderCreate.body));
  const order = orderCreate.body.data.order;

  const today = new Date().toISOString().slice(0, 10);
  const ordersList = await api(
    `/api/admin/orders?page=1&limit=20&sort=newest&status=Placed&paymentStatus=Pending&paymentMethod=COD&search=${encodeURIComponent(order.orderNumber)}&dateFrom=${today}&dateTo=${today}`,
    { token: adminToken },
  );
  assert.equal(ordersList.status, 200, JSON.stringify(ordersList.body));
  assert.equal(ordersList.body.data.items.length, 1);
  const listOrder = ordersList.body.data.items[0];
  assert.equal(listOrder.id, order.id);
  assert.equal(typeof listOrder.customer, 'object');
  assert.equal(listOrder.customer.name, 'Asha Rao');
  console.log('PASS admin orders list filters + date range');

  const detail = await api(`/api/admin/orders/${order.id}`, { token: adminToken });
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.order.customer.phone, '9876543210');
  console.log('PASS admin order detail');

  const pack = await api(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'Packed', note: 'Quality checked and packed' },
  });
  assert.equal(pack.status, 200, JSON.stringify(pack.body));
  const ship = await api(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      status: 'Shipped',
      note: 'Handed over to courier',
      tracking: {
        courier: 'Delhivery',
        trackingNumber: 'AWB123456789',
        trackingUrl: 'https://example.com/track/AWB123456789',
      },
    },
  });
  assert.equal(ship.status, 200, JSON.stringify(ship.body));
  assert.equal(ship.body.data.order.tracking.courier, 'Delhivery');
  const deliver = await api(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'Delivered', note: 'Delivered to customer' },
  });
  assert.equal(deliver.status, 200, JSON.stringify(deliver.body));
  assert.equal(deliver.body.data.order.paymentStatus, 'Paid');
  console.log('PASS order status Packed/Shipped/Delivered with tracking');

  const stats = await api('/api/admin/stats?days=90', { token: adminToken });
  assert.equal(stats.status, 200, JSON.stringify(stats.body));
  const s = stats.body.data.stats;
  assert.equal(s.rangeDays, 90);
  assert.equal(s.dailySales.length, 90);
  assert.equal(s.recentOrders[0].customer.name, 'Asha Rao');
  assert.ok(s.topProducts.length >= 1);
  assert.ok(s.lowStockProducts.some((item) => item.id === product.id));
  console.log('PASS dashboard stats contract');

  const productsList = await api(
    `/api/admin/products?page=1&limit=20&sort=name_asc&search=Kanchipuram&category=${category.id}&isActive=true`,
    { token: adminToken },
  );
  assert.equal(productsList.status, 200, JSON.stringify(productsList.body));
  assert.ok(productsList.body.data.items.some((item) => item.id === product.id));
  console.log('PASS admin products list query shape');

  const deleteProduct = await api(`/api/admin/products/${product.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deleteProduct.status, 200, JSON.stringify(deleteProduct.body));
  assert.equal(deleteProduct.body.data.id, product.id);
  const hiddenProduct = await api(`/api/admin/products/${product.id}`, { token: adminToken });
  assert.equal(hiddenProduct.status, 200, JSON.stringify(hiddenProduct.body));
  assert.equal(hiddenProduct.body.data.product.isActive, false);
  assert.equal(hiddenProduct.body.data.product.images[0].publicId, uploaded.publicId);
  const publicHidden = await api(`/api/products/${product.slug}`);
  assert.equal(publicHidden.status, 404, JSON.stringify(publicHidden.body));
  const deleteCategory = await api(`/api/admin/categories/${category.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deleteCategory.status, 200, JSON.stringify(deleteCategory.body));
  assert.equal(deleteCategory.body.data.id, category.id);
  const hiddenCategory = await api(`/api/admin/categories/${category.id}`, {
    token: adminToken,
  });
  assert.equal(hiddenCategory.status, 200, JSON.stringify(hiddenCategory.body));
  assert.equal(hiddenCategory.body.data.category.isActive, false);
  console.log('PASS soft-hide product/category (documents and media retained)');

  console.log('\nAll admin UI contract checks passed.');
} catch (error) {
  console.error('ADMIN UI CONTRACT FAILURE:', error?.stack || error);
  process.exitCode = 1;
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  try {
    const { disconnectDB } = await import(`${root}/config/db.js`);
    await disconnectDB();
  } catch {
    // ignore
  }
  if (replSet) await replSet.stop();
  process.exit(process.exitCode || 0);
}
