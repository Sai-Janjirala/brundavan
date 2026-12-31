import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const backendDir = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const root = new URL('../src', import.meta.url).href.replace(/\/$/, '');

let replSet;
let server;
const failures = [];
let passed = 0;

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(`FAIL  ${name}`);
    console.error(error?.stack || error);
  }
}

function runSeed(extraEnv, args = []) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['src/seed/seed.js', ...args], {
      cwd: backendDir,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        ...extraEnv,
      },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

try {
  console.log('Starting MongoMemoryReplSet...');
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  let uri = replSet.getUri();
  console.log('MongoMemoryReplSet ready:', uri);
  const dbName = 'brundavan_e2e';
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DB_NAME = dbName;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'e2e-test-secret-that-is-definitely-long-enough-123456';
  process.env.CORS_ORIGINS = 'http://localhost:5173';
  process.env.OTP_PROVIDER = 'mock';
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
  process.env.ADMIN_EMAIL = 'seedadmin@test.local';
  process.env.ADMIN_EMAILS =
    ' SaiJanjirala07@GMAIL.COM , "SriLaxmiAgencies111@Gmail.Com" , otp.admin@test.local , session.admin@test.local , admin@test.local ';
  process.env.ADMIN_PHONE = '9000000001';
  process.env.ADMIN_PASSWORD = 'SeedAdmin@123';
  process.env.ADMIN_NAME = 'Seed Admin';

  const { default: app } = await import(`${root}/app.js`);
  const { default: config } = await import(`${root}/config/env.js`);
  const { connectDB } = await import(`${root}/config/db.js`);
  const { signAuthToken } = await import(`${root}/utils/token.js`);
  const { default: User } = await import(`${root}/models/User.js`);
  const { default: Product } = await import(`${root}/models/Product.js`);
  const { default: Order } = await import(`${root}/models/Order.js`);
  const { default: InventoryLog } = await import(`${root}/models/InventoryLog.js`);

  await connectDB();

  server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
    const options = { method, headers: { ...headers } };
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

  const adminUser = await User.create({
    name: 'Admin User',
    email: 'admin@test.local',
    phone: '9000000000',
    password: 'AdminPass@123',
    role: 'admin',
    emailVerifiedAt: new Date(),
  });

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@test.local', password: 'AdminPass@123' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data.token;

  const customerReg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Asha Rao', email: 'asha@test.local', phone: '9876543210', password: 'Customer@123' },
  });
  assert.equal(customerReg.status, 201);
  const customerToken = customerReg.body.data.token;
  const customerId = customerReg.body.data.user.id;

  const otherReg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Vikram Rao', email: 'vikram@test.local', password: 'Customer@123' },
  });
  assert.equal(otherReg.status, 201);
  const otherToken = otherReg.body.data.token;

  const shippingAddress = {
    fullName: 'Asha Rao',
    phone: '9876543210',
    line1: '12 MG Road',
    line2: 'Near Clock Tower',
    landmark: 'Opposite Bus Stand',
    city: 'Warangal',
    state: 'Telangana',
    pincode: '506001',
  };

  const state = {};

  await check('admin login returns admin role; customer register returns customer role', async () => {
    assert.equal(adminLogin.body.data.user.role, 'admin');
    assert.equal(customerReg.body.data.user.role, 'customer');
    assert.equal(customerReg.body.data.user.addresses.length, 0);
  });

  await check('admin guard blocks customer with 403', async () => {
    const res = await api('/api/admin/stats', { token: customerToken });
    assert.equal(res.status, 403);
  });

  await check('admin can list users but cannot bypass the allowlist', async () => {
    const forbiddenList = await api('/api/admin/users', { token: otherToken });
    assert.equal(forbiddenList.status, 403);

    const list = await api('/api/admin/users?search=vikram@test.local', { token: adminToken });
    assert.equal(list.status, 200, JSON.stringify(list.body));
    assert.equal(list.body.data.items.length, 1);
    assert.equal(list.body.data.items[0].email, 'vikram@test.local');
    const vikramId = list.body.data.items[0].id;

    const selfDemote = await api(`/api/admin/users/${adminUser._id}/role`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'customer' },
    });
    assert.equal(selfDemote.status, 400, JSON.stringify(selfDemote.body));

    const promote = await api(`/api/admin/users/${vikramId}/role`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'admin' },
    });
    assert.equal(promote.status, 403);
    assert.equal((await api('/api/admin/stats')).status, 401);
    // A previously granted database role and token cannot override the current list.
    await User.updateOne({ _id: vikramId }, { role: 'admin' });
    const me = await api('/api/auth/me', { token: otherToken });
    assert.equal(me.body.data.user.role, 'customer');
    assert.equal(me.body.data.user.isAdmin, false);
    assert.equal((await api('/api/admin/stats', { token: otherToken })).status, 403);
    await User.updateOne({ _id: vikramId }, { role: 'customer' });
  });

  await check('ADMIN_EMAILS creates new matching accounts as admin and grants admin access', async () => {
    const email = 'saijanjirala07@gmail.com';
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Promoted Admin',
        email,
        password: 'PromotedAdmin@123',
        role: 'customer',
      },
    });
    assert.equal(reg.status, 201, JSON.stringify(reg.body));
    assert.equal(reg.body.data.user.role, 'admin');

    const jwtPayload = JSON.parse(
      Buffer.from(reg.body.data.token.split('.')[1], 'base64url').toString('utf8'),
    );
    assert.equal(jwtPayload.role, 'admin');

    const persisted = await User.findOne({ email });
    assert.equal(persisted.role, 'admin');

    const stats = await api('/api/admin/stats', { token: reg.body.data.token });
    assert.equal(stats.status, 200);

    const spoofed = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Role Spoof',
        email: 'role.spoof@test.local',
        password: 'RoleSpoof@123',
        role: 'admin',
      },
    });
    assert.equal(spoofed.status, 201, JSON.stringify(spoofed.body));
    assert.equal(spoofed.body.data.user.role, 'customer', 'client-supplied role must be ignored');
    await User.deleteOne({ email: 'role.spoof@test.local' });
  });

  await check('ADMIN_EMAIL is always included and existing sessions promote on /auth/me', async () => {
    assert.ok(config.adminEmails.includes('seedadmin@test.local'));

    const sessionAdmin = await User.create({
      name: 'Session Admin',
      email: 'session.admin@test.local',
      password: 'SessionAdmin@123',
      role: 'customer',
    });
    const token = signAuthToken(sessionAdmin);
    const me = await api('/api/auth/me', { token });
    assert.equal(me.status, 200, JSON.stringify(me.body));
    assert.equal(me.body.data.user.role, 'admin');

    const persisted = await User.findById(sessionAdmin._id);
    assert.equal(persisted.role, 'admin');

    const stats = await api('/api/admin/stats', { token });
    assert.equal(stats.status, 200);
  });

  await check('Second ADMIN_EMAILS entry promotes an existing customer to admin on verified password login', async () => {
    const email = 'srilaxmiagencies111@gmail.com';
    await User.create({
      name: 'Login Admin',
      email,
      password: 'LoginAdmin@123',
      role: 'customer',
    });

    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'SriLaxmiAgencies111@GMAIL.com', password: 'LoginAdmin@123' },
    });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    assert.equal(login.body.data.user.role, 'admin');

    const jwtPayload = JSON.parse(
      Buffer.from(login.body.data.token.split('.')[1], 'base64url').toString('utf8'),
    );
    assert.equal(jwtPayload.role, 'admin');

    assert.equal(jwtPayload.isAdmin, true);
    assert.equal(login.body.data.user.isAdmin, true);
    const persisted = await User.findOne({ email });
    assert.equal(persisted.role, 'admin');
    assert.equal(persisted.isAdmin, true);
    const me = await api('/api/auth/me', { token: login.body.data.token });
    assert.equal(me.body.data.user.isAdmin, true);
    assert.equal(me.body.data.user.role, 'admin');

    const stats = await api('/api/admin/stats', { token: login.body.data.token });
    assert.equal(stats.status, 200);
  });

  await check('ADMIN_EMAILS promotes matching email on verified OTP login', async () => {
    const phone = '9000000002';
    await User.create({
      name: 'OTP Admin',
      email: 'otp.admin@test.local',
      phone,
      role: 'customer',
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
    });

    const sent = await api('/api/auth/otp/send', { method: 'POST', body: { phone } });
    assert.equal(sent.status, 200, JSON.stringify(sent.body));
    assert.ok(sent.body.data.devOtp);

    const verified = await api('/api/auth/otp/verify', {
      method: 'POST',
      body: { phone, otp: sent.body.data.devOtp },
    });
    assert.equal(verified.status, 200, JSON.stringify(verified.body));
    assert.equal(verified.body.data.user.role, 'admin');

    const persisted = await User.findOne({ phone });
    assert.equal(persisted.role, 'admin');
  });

  await check('create categories, reject duplicate name, prevent delete with products later', async () => {
    const silk = await api('/api/admin/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Silk Sarees', description: 'Pure silk sarees', order: 1 },
    });
    assert.equal(silk.status, 201);
    assert.equal(silk.body.data.category.slug, 'silk-sarees');
    state.silkCatId = silk.body.data.category.id;

    const cotton = await api('/api/admin/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Cotton Sarees', order: 2, image: { url: 'https://example.com/cat.jpg', publicId: 'mock/categories/cat' } },
    });
    assert.equal(cotton.status, 201);
    state.cottonCatId = cotton.body.data.category.id;
    assert.equal(cotton.body.data.category.image.url, 'https://example.com/cat.jpg');

    const dup = await api('/api/admin/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: '  silk   sarees ' },
    });
    assert.equal(dup.status, 409);

    const bad = await api('/api/admin/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'A', order: -1 },
    });
    assert.equal(bad.status, 422);

    const pub = await api('/api/categories');
    assert.equal(pub.status, 200);
    assert.equal(pub.body.data.categories.length, 2);
    assert.equal(pub.body.data.categories[0].name, 'Silk Sarees');
    assert.equal(pub.body.data.categories[0].productCount, 0);
  });

  const productPayload = (overrides = {}) => ({
    name: 'Kanchipuram Silk Saree - Maroon',
    description: 'Handwoven Kanchipuram silk saree with a gold zari border.',
    category: state.silkCatId,
    mrp: 8999,
    sellingPrice: 6499,
    fabric: 'Kanchipuram Silk',
    color: { name: 'Maroon', hex: '#7B1E2B' },
    images: [{ url: 'https://placehold.co/900x1200/7B1E2B/F9F3EA?text=Silk', alt: 'Maroon silk saree' }],
    stock: 10,
    lowStockThreshold: 2,
    isFeatured: true,
    tags: ['silk', 'wedding'],
    ...overrides,
  });

  await check('create products with derived pricing, unique slug, SKU conflict', async () => {
    const p1 = await api('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: productPayload({ sku: 'BRD-TEST-001' }),
    });
    assert.equal(p1.status, 201, JSON.stringify(p1.body));
    const product = p1.body.data.product;
    assert.equal(product.slug, 'kanchipuram-silk-saree-maroon');
    assert.equal(product.sellingPrice, 6499);
    assert.equal(product.discountPercent, 28);
    assert.equal(product.stock, 10);
    assert.equal(product.category.name, 'Silk Sarees');
    state.p1 = product;
    assert.equal(product.inStock, true);

    const log = await InventoryLog.findOne({ product: product.id, type: 'restock' });
    assert.ok(log);
    assert.equal(log.delta, 10);
    assert.equal(log.stockAfter, 10);

    const dupName = await api('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: productPayload({ sku: 'BRD-TEST-002', stock: 4 }),
    });
    assert.equal(dupName.status, 201);
    assert.equal(dupName.body.data.product.slug, 'kanchipuram-silk-saree-maroon-2');
    state.p1b = dupName.body.data.product;

    const dupSku = await api('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: productPayload({ name: 'Another Saree', sku: 'BRD-TEST-001' }),
    });
    assert.equal(dupSku.status, 409);

    const badCategory = await api('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: productPayload({ category: '507f1f77bcf86cd799439011' }),
    });
    assert.equal(badCategory.status, 422);

    const p2 = await api('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: productPayload({
        name: 'Handloom Cotton Saree - Mustard',
        description: 'Soft handloom cotton saree for daily wear.',
        category: state.cottonCatId,
        mrp: 1899,
        sellingPrice: 1299,
        fabric: 'Handloom Cotton',
        color: { name: 'Mustard', hex: '#D4A017' },
        sku: 'BRD-TEST-003',
        stock: 5,
        lowStockThreshold: 5,
        isFeatured: false,
        tags: ['cotton', 'handloom'],
      }),
    });
    assert.equal(p2.status, 201);
    state.p2 = p2.body.data.product;

    const party = await api('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: productPayload({
        name: 'Party Sequin Saree - Rose Gold',
        description: 'Shimmering party saree with sequin work.',
        category: state.cottonCatId,
        mrp: 5000,
        sellingPrice: 3000,
        sku: 'BRD-TEST-004',
        stock: 3,
        isFeatured: false,
        fabric: 'Georgette',
        color: { name: 'Rose Gold', hex: '#B76E79' },
        saleStart: '2099-01-01',
        saleEnd: '2099-12-31',
      }),
    });
    assert.equal(party.status, 201);
    state.party = party.body.data.product;
  });

  await check('public product listing: filters, search, sort, pagination, sale-window pricing', async () => {
    const all = await api('/api/products');
    assert.equal(all.status, 200);
    assert.equal(all.body.data.items.length, 4);
    assert.equal(all.body.data.pagination.total, 4);

    const page2 = await api('/api/products?limit=2&page=2&sort=price_asc');
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.items.length, 2);
    assert.equal(page2.body.data.pagination.totalPages, 2);
    assert.equal(page2.body.data.pagination.hasNextPage, false);

    const sorted = await api('/api/products?sort=price_asc');
    const prices = sorted.body.data.items.map((item) => item.effectivePrice);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));

    const featured = await api('/api/products?featured=true');
    assert.equal(featured.body.data.items.length, 2);
    assert.ok(featured.body.data.items.some((item) => item.id === state.p1.id));
    assert.equal(featured.body.data.items.some((item) => item.id === state.p2.id), false);

    const search = await api('/api/products?search=cotton');
    assert.equal(search.body.data.items.length, 1);
    assert.equal(search.body.data.items[0].id, state.p2.id);

    const byCat = await api('/api/products?category=silk-sarees');
    assert.equal(byCat.body.data.items.length, 2);

    const byColor = await api(`/api/products?color=${encodeURIComponent('rose gold')}`);
    assert.equal(byColor.body.data.items.length, 1);
    const party = byColor.body.data.items[0];
    assert.equal(party.effectivePrice, 5000, 'future sale should fall back to MRP');
    assert.equal(party.effectiveDiscountPercent, 0);
    assert.equal(party.saleStart instanceof String || typeof party.saleStart === 'string', true);

    const priceRange = await api('/api/products?minPrice=1000&maxPrice=2000');
    assert.equal(priceRange.body.data.items.length, 1);
    assert.equal(priceRange.body.data.items[0].id, state.p2.id);

    const inStockOnly = await api('/api/products?inStock=true');
    assert.equal(inStockOnly.body.data.items.length, 4);

    const detail = await api('/api/products/kanchipuram-silk-saree-maroon');
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.product.id, state.p1.id);
    assert.equal(detail.body.data.product.category.name, 'Silk Sarees');
    assert.ok(detail.body.data.related.some((item) => item.id === state.p1b.id));
    assert.equal(detail.body.data.related.some((item) => item.id === state.p2.id), false);

    const missing = await api('/api/products/does-not-exist');
    assert.equal(missing.status, 404);
  });

  await check('admin product list filters (lowStock/outOfStock/search) and update pricing patch', async () => {
    const low = await api('/api/admin/products?lowStock=true', { token: adminToken });
    assert.equal(low.status, 200);
    assert.deepEqual(low.body.data.items.map((item) => item.id), [state.p2.id]);

    const out = await api('/api/admin/products?outOfStock=true', { token: adminToken });
    assert.equal(out.status, 200);
    assert.equal(out.body.data.items.length, 0);

    const search = await api('/api/admin/products?search=BRD-TEST-003', { token: adminToken });
    assert.equal(search.body.data.items.length, 1);

    const sale = await api('/api/admin/products?search=Party', { token: adminToken });
    assert.equal(sale.body.data.items.length, 1);

    const upd = await api(`/api/admin/products/${state.party.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { saleStart: null, sellingPrice: 3500 },
    });
    assert.equal(upd.status, 200, JSON.stringify(upd.body));
    assert.equal(upd.body.data.product.saleStart, null);
    assert.equal(upd.body.data.product.sellingPrice, 3500);
    assert.equal(upd.body.data.product.discountPercent, 30);
    state.party = upd.body.data.product;

    const detail = await api('/api/products/party-sequin-saree-rose-gold');
    assert.equal(detail.body.data.product.effectivePrice, 3500);

    const byDiscount = await api('/api/admin/products', {
      method: 'PATCH',
      token: adminToken,
      body: {},
    });
    assert.equal(byDiscount.status, 404);

    const validBad = await api(`/api/admin/products/${state.party.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { saleStart: '2030-01-01', saleEnd: '2029-01-01' },
    });
    assert.equal(validBad.status, 422);

    const byPct = await api(`/api/admin/products/${state.party.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { discountPercent: 50 },
    });
    assert.equal(byPct.status, 200);
    assert.equal(byPct.body.data.product.sellingPrice, 2500);
    state.party = byPct.body.data.product;
  });

  await check('admin category update/delete guards', async () => {
    const upd = await api(`/api/admin/categories/${state.cottonCatId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { description: 'Updated cotton description', order: 5, image: null },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.data.category.image.url, '');
    assert.equal(upd.body.data.category.productCount, 2);

    const del = await api(`/api/admin/categories/${state.cottonCatId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(del.status, 409);

    const emptyCat = await api('/api/admin/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Temporary Category' },
    });
    const delEmpty = await api(`/api/admin/categories/${emptyCat.body.data.category.id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delEmpty.status, 200);
    assert.equal(delEmpty.body.data.id, emptyCat.body.data.category.id);
  });

  await check('admin image upload works and rejects non-image files', async () => {
    const form = new FormData();
    form.append('image', new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: 'image/png' }), 'saree.png');
    form.append('folder', 'products');
    const ok = await api('/api/admin/uploads', { method: 'POST', token: adminToken, body: form });
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    assert.match(ok.body.data.image.url, /^https:\/\/placehold\.co\//);
    assert.match(ok.body.data.image.publicId, /^mock\/products\//);

    const badForm = new FormData();
    badForm.append('image', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    const bad = await api('/api/admin/uploads', { method: 'POST', token: adminToken, body: badForm });
    assert.equal(bad.status, 400);

    const customerTry = await api('/api/admin/uploads', { method: 'POST', token: customerToken, body: form });
    assert.equal(customerTry.status, 403);
  });

  await check('customer address book CRUD and /auth/me serialization', async () => {
    const a1 = await api('/api/users/addresses', {
      method: 'POST',
      token: customerToken,
      body: {
        fullName: 'Asha Rao',
        phone: '9876543210',
        line1: '12 MG Road',
        city: 'Warangal',
        state: 'Telangana',
        pincode: '506001',
      },
    });
    assert.equal(a1.status, 201, JSON.stringify(a1.body));
    assert.equal(a1.body.data.address.isDefault, true);
    assert.equal(a1.body.data.addresses.length, 1);
    const addr1 = a1.body.data.address.id;

    const a2 = await api('/api/users/addresses', {
      method: 'POST',
      token: customerToken,
      body: { ...shippingAddress, label: 'Office', isDefault: true },
    });
    assert.equal(a2.status, 201);
    assert.equal(a2.body.data.address.isDefault, true);
    assert.equal(a2.body.data.addresses.find((a) => a.id === addr1).isDefault, false);
    const addr2 = a2.body.data.address.id;

    const upd = await api(`/api/users/addresses/${addr1}`, {
      method: 'PUT',
      token: customerToken,
      body: { isDefault: true, label: 'Home' },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.data.address.isDefault, true);
    assert.equal(upd.body.data.addresses.find((a) => a.id === addr2).isDefault, false);

    const bad = await api('/api/users/addresses', {
      method: 'POST',
      token: customerToken,
      body: { fullName: 'A', phone: '123', line1: '', city: '', state: '', pincode: '000000' },
    });
    assert.equal(bad.status, 422);

    const del = await api(`/api/users/addresses/${addr2}`, {
      method: 'DELETE',
      token: customerToken,
    });
    assert.equal(del.status, 200);
    assert.equal(del.body.data.addresses.length, 1);

    const me = await api('/api/auth/me', { token: customerToken });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.addresses.length, 1);
    assert.equal(me.body.data.user.addresses[0].id, addr1);
    assert.equal(me.body.data.user.addresses[0]._id, undefined);

    const missing = await api(`/api/users/addresses/${addr2}`, {
      method: 'DELETE',
      token: customerToken,
    });
    assert.equal(missing.status, 404);
  });

  await check('online-only checkout blocks new COD orders and customer cancellations', async () => {
    const settings = await api('/api/payments/config');
    assert.equal(settings.body.data.codEnabled, false);
    const result = await api('/api/orders', {
      method: 'POST', token: customerToken,
      body: { items: [{ product: state.p1.id, quantity: 1 }], shippingAddress, paymentMethod: 'COD' },
    });
    assert.equal(result.status, 403, JSON.stringify(result.body));
    const blocked = await api(`/api/orders/${state.p1.id}/cancel`, {
      method: 'POST', token: customerToken, body: { reason: 'Ordered by mistake' },
    });
    assert.equal(blocked.status, 403, JSON.stringify(blocked.body));
  });

  // Exercise legacy order management independently of the default storefront policy.
  config.store.codEnabled = true;
  config.store.customerCancellation = true;
  await check('COD order placement deducts stock, snapshots items, computes totals, and is idempotent', async () => {
    const res = await api('/api/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        items: [
          { product: state.p1.id, quantity: 2 },
          { product: state.p1.id, quantity: 1 },
          { product: state.p2.id, quantity: 1 },
        ],
        shippingAddress,
        paymentMethod: 'COD',
        customerNote: 'Please pack carefully',
        idempotencyKey: 'cod-idem-key-0001',
      },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const order = res.body.data.order;
    assert.equal(order.orderStatus, 'Placed');
    assert.equal(order.paymentStatus, 'Pending');
    assert.equal(order.paymentMethod, 'COD');
    assert.equal(order.items.length, 2);
    assert.equal(order.items.find((i) => i.product === state.p1.id).quantity, 3);
    assert.equal(order.items.find((i) => i.product === state.p1.id).price, 6499);
    assert.equal(order.items.find((i) => i.product === state.p1.id).categoryName, 'Silk Sarees');
    assert.equal(order.items.find((i) => i.product === state.p1.id).image, 'https://placehold.co/900x1200/7B1E2B/F9F3EA?text=Silk');
    assert.equal(order.subtotal, 3 * 6499 + 1299);
    assert.equal(order.shippingFee, 0);
    assert.equal(order.totalAmount, 3 * 6499 + 1299);
    assert.equal(order.stockDeducted, true);
    assert.equal(res.body.data.payment.method, 'COD');
    assert.equal(res.body.data.payment.amountPaise, (3 * 6499 + 1299) * 100);
    assert.match(order.orderNumber, /^BRD-\d{6}-[A-Z0-9]{5}$/);
    state.order1 = order;

    const p1After = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1After.body.data.product.stock, 7);
    assert.equal(p1After.body.data.product.soldCount, 3);
    const p2After = await api(`/api/admin/products/${state.p2.id}`, { token: adminToken });
    assert.equal(p2After.body.data.product.stock, 4);
    assert.equal(p2After.body.data.product.soldCount, 1);

    const replay = await api('/api/orders', {
      method: 'POST',
      token: customerToken,
      headers: { 'Idempotency-Key': 'cod-idem-key-0001' },
      body: {
        items: [{ product: state.p2.id, quantity: 1 }],
        shippingAddress,
        paymentMethod: 'COD',
      },
    });
    assert.equal(replay.status, 200, JSON.stringify(replay.body));
    assert.equal(replay.body.data.order.id, order.id);
    assert.equal(replay.body.data.order.orderNumber, order.orderNumber);
    const p1Replay = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1Replay.body.data.product.stock, 7, 'replay must not deduct stock again');

    const conflict = await api('/api/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        items: [{ product: state.p1.id, quantity: 1 }],
        shippingAddress,
        paymentMethod: 'Razorpay',
        idempotencyKey: 'cod-idem-key-0001',
      },
    });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.code, 'CHECKOUT_CONFLICT');
  });

  await check('orders enforce stock limits and max quantity; shipping fee below threshold', async () => {
    const tooMany = await api('/api/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        items: [{ product: state.p1.id, quantity: 6 }, { product: state.p1.id, quantity: 5 }],
        shippingAddress,
        paymentMethod: 'COD',
      },
    });
    assert.equal(tooMany.status, 422);

    const shortage = await api('/api/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        items: [{ product: state.party.id, quantity: 4 }],
        shippingAddress,
        paymentMethod: 'COD',
      },
    });
    assert.equal(shortage.status, 409);
    assert.equal(shortage.body.code, 'INSUFFICIENT_STOCK');

    const small = await api('/api/orders', {
      method: 'POST',
      token: otherToken,
      body: {
        items: [{ product: state.p2.id, quantity: 1 }],
        shippingAddress: { ...shippingAddress, fullName: 'Vikram Rao', phone: '9876500000' },
        paymentMethod: 'COD',
      },
    });
    assert.equal(small.status, 201, JSON.stringify(small.body));
    assert.equal(small.body.data.order.subtotal, 1299);
    assert.equal(small.body.data.order.shippingFee, 79);
    assert.equal(small.body.data.order.totalAmount, 1378);
    state.smallOrder = small.body.data.order;
  });

  await check('customer order listing/detail isolation and cancellation', async () => {
    const mine = await api('/api/orders', { token: customerToken });
    assert.equal(mine.status, 200);
    assert.equal(mine.body.data.pagination.total, 1);
    assert.equal(mine.body.data.items[0].id, state.order1.id);

    const other = await api('/api/orders', { token: otherToken });
    assert.equal(other.body.data.items.length, 1);
    assert.equal(other.body.data.items[0].id, state.smallOrder.id);

    const steal = await api(`/api/orders/${state.order1.id}`, { token: otherToken });
    assert.equal(steal.status, 404);

    const cancelOther = await api(`/api/orders/${state.smallOrder.id}/cancel`, {
      method: 'POST',
      token: otherToken,
      body: { reason: 'Ordered by mistake' },
    });
    assert.equal(cancelOther.status, 200, JSON.stringify(cancelOther.body));
    const cancelled = cancelOther.body.data.order;
    assert.equal(cancelled.orderStatus, 'Cancelled');
    assert.equal(cancelled.cancelReason, 'Ordered by mistake');
    assert.equal(cancelled.paymentStatus, 'Pending');
    assert.equal(cancelled.stockRestoredAt !== null, true);

    const p2 = await api(`/api/admin/products/${state.p2.id}`, { token: adminToken });
    assert.equal(p2.body.data.product.stock, 4, 'cancelled COD order should restore stock');
    assert.equal(p2.body.data.product.soldCount, 1);

    const again = await api(`/api/orders/${state.smallOrder.id}/cancel`, {
      method: 'POST',
      token: otherToken,
    });
    assert.equal(again.status, 409);

    const log = await InventoryLog.findOne({ order: state.smallOrder.id, type: 'order_cancelled' });
    assert.ok(log);
    assert.equal(log.delta, 1);
  });

  await check('admin order listing/filtering and COD fulfilment lifecycle with return', async () => {
    const list = await api(`/api/admin/orders?status=Placed&search=${state.order1.orderNumber}`, {
      token: adminToken,
    });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.items.length, 1);
    assert.equal(list.body.data.items[0].customer.name, 'Asha Rao');
    assert.equal(list.body.data.items[0].customer.email, 'asha@test.local');

    const invalid = await api(`/api/admin/orders/${state.order1.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Delivered' },
    });
    assert.equal(invalid.status, 409);
    assert.equal(invalid.body.code, 'INVALID_STATUS_TRANSITION');

    const packed = await api(`/api/admin/orders/${state.order1.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Packed', note: 'Packed at store' },
    });
    assert.equal(packed.status, 200, JSON.stringify(packed.body));
    assert.equal(packed.body.data.order.orderStatus, 'Packed');

    const shipped = await api(`/api/admin/orders/${state.order1.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        status: 'Shipped',
        tracking: {
          courier: 'Delhivery',
          trackingNumber: 'DLV123456',
          trackingUrl: 'https://track.example.com/DLV123456',
        },
      },
    });
    assert.equal(shipped.status, 200);
    assert.equal(shipped.body.data.order.tracking.courier, 'Delhivery');
    assert.equal(shipped.body.data.order.tracking.trackingNumber, 'DLV123456');

    const custCancel = await api(`/api/orders/${state.order1.id}/cancel`, {
      method: 'POST',
      token: customerToken,
    });
    assert.equal(custCancel.status, 409);
    assert.equal(custCancel.body.code, 'ORDER_NOT_CANCELLABLE');

    const delivered = await api(`/api/admin/orders/${state.order1.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Delivered' },
    });
    assert.equal(delivered.status, 200, JSON.stringify(delivered.body));
    assert.equal(delivered.body.data.order.orderStatus, 'Delivered');
    assert.equal(delivered.body.data.order.paymentStatus, 'Paid');
    assert.equal(delivered.body.data.order.paidAt !== null, true);
    assert.ok(delivered.body.data.order.statusHistory.at(-1).note.includes('Cash on delivery collected'));

    const returned = await api(`/api/admin/orders/${state.order1.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Cancelled', note: 'Customer returned the saree' },
    });
    assert.equal(returned.status, 200, JSON.stringify(returned.body));
    const order = returned.body.data.order;
    assert.equal(order.orderStatus, 'Cancelled');
    assert.equal(order.paymentStatus, 'Refunded');
    assert.equal(order.cancelReason, 'Customer returned the saree');
    assert.equal(order.stockDeducted, false);
    assert.ok(order.stockRestoredAt);

    const p1 = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1.body.data.product.stock, 10);
    assert.equal(p1.body.data.product.soldCount, 0);
    const p2 = await api(`/api/admin/products/${state.p2.id}`, { token: adminToken });
    assert.equal(p2.body.data.product.stock, 5);
    assert.equal(p2.body.data.product.soldCount, 0);

    const logs = await api(`/api/admin/inventory-logs?product=${state.p1.id}&type=order_returned`, {
      token: adminToken,
    });
    assert.equal(logs.status, 200);
    assert.equal(logs.body.data.items.length, 1);
    assert.equal(logs.body.data.items[0].delta, 3);
    assert.equal(logs.body.data.items[0].order, state.order1.id);

    const terminal = await api(`/api/admin/orders/${state.order1.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Placed' },
    });
    assert.equal(terminal.status, 409);
  });

  await check('shipped order cannot be cancelled by customer; new order for Razorpay flow setup', async () => {
    const res = await api('/api/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        items: [{ product: state.p1.id, quantity: 1 }],
        shippingAddress,
        paymentMethod: 'COD',
      },
    });
    assert.equal(res.status, 201);
    state.shippedOrder = res.body.data.order;
    await api(`/api/admin/orders/${state.shippedOrder.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Packed' },
    });
    const shipped = await api(`/api/admin/orders/${state.shippedOrder.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Shipped', tracking: { courier: 'India Post', trackingNumber: 'IP999' } },
    });
    assert.equal(shipped.status, 200);

    const cancel = await api(`/api/orders/${state.shippedOrder.id}/cancel`, {
      method: 'POST',
      token: customerToken,
    });
    assert.equal(cancel.status, 409);
    assert.equal(cancel.body.code, 'ORDER_NOT_CANCELLABLE');

    const p1 = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1.body.data.product.stock, 9);
  });

  await check('admin stock adjustment actions + inventory log listing', async () => {
    const before = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    const startStock = before.body.data.product.stock;

    const restock = await api(`/api/admin/products/${state.p1.id}/stock`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'restock', quantity: 5, note: 'New arrival' },
    });
    assert.equal(restock.status, 200, JSON.stringify(restock.body));
    assert.equal(restock.body.data.product.stock, startStock + 5);
    assert.equal(restock.body.data.log.type, 'restock');
    assert.equal(restock.body.data.log.delta, 5);
    assert.equal(restock.body.data.log.stockBefore, startStock);
    assert.equal(restock.body.data.log.stockAfter, startStock + 5);
    assert.equal(restock.body.data.log.actor.name, 'Admin User');

    const adjust = await api(`/api/admin/products/${state.p1.id}/stock`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'adjust', quantity: -2 },
    });
    assert.equal(adjust.status, 200);
    assert.equal(adjust.body.data.product.stock, startStock + 3);
    assert.equal(adjust.body.data.log.type, 'manual_adjustment');
    assert.equal(adjust.body.data.log.delta, -2);

    const setSame = await api(`/api/admin/products/${state.p1.id}/stock`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'set', quantity: startStock + 3 },
    });
    assert.equal(setSame.status, 400);

    const negative = await api(`/api/admin/products/${state.p1.id}/stock`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'set', quantity: -1 },
    });
    assert.equal(negative.status, 422);

    const tooMuch = await api(`/api/admin/products/${state.p1.id}/stock`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'adjust', quantity: -1000 },
    });
    assert.equal(tooMuch.status, 409);
    assert.equal(tooMuch.body.code, 'INSUFFICIENT_STOCK');

    const set = await api(`/api/admin/products/${state.p1.id}/stock`, {
      method: 'PATCH',
      token: adminToken,
      body: { action: 'set', quantity: 8 },
    });
    assert.equal(set.status, 200);
    assert.equal(set.body.data.product.stock, 8);
    assert.equal(set.body.data.log.delta, 8 - (startStock + 3));

    const logs = await api(`/api/admin/inventory-logs?product=${state.p1.id}&limit=5`, {
      token: adminToken,
    });
    assert.equal(logs.status, 200);
    assert.equal(logs.body.data.items.length, 5);
    assert.equal(logs.body.data.items[0].type, 'manual_adjustment');
    assert.equal(logs.body.data.items[0].product.name, 'Kanchipuram Silk Saree - Maroon');
  });

  await check('Razorpay payment verification settles order, deducts stock, is idempotent and rejects bad signatures', async () => {
    const p1 = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1.body.data.product.stock, 8);
    const price = p1.body.data.product.effectivePrice;

    const local = await Order.create({
      customer: customerId,
      items: [
        {
          product: state.p1.id,
          category: state.silkCatId,
          categoryName: 'Silk Sarees',
          name: p1.body.data.product.name,
          slug: p1.body.data.product.slug,
          image: p1.body.data.product.coverImageUrl,
          sku: p1.body.data.product.sku,
          fabric: p1.body.data.product.fabric,
          color: p1.body.data.product.color.name,
          price,
          mrp: p1.body.data.product.mrp,
          quantity: 1,
        },
      ],
      shippingAddress,
      subtotal: price,
      shippingFee: 0,
      codFee: 0,
      discount: 0,
      totalAmount: price,
      paymentMethod: 'Razorpay',
      paymentStatus: 'Pending',
      orderStatus: 'Placed',
      razorpay: { orderId: 'order_test_rzp_0001' },
    });
    state.razorpayOrder = local.toJSON();
    state.razorpayOrder.id = String(local._id);

    const rzpOrderId = 'order_test_rzp_0001';
    const rzpPaymentId = 'pay_test_rzp_0001';
    const signature = crypto
      .createHmac('sha256', 'fake_razorpay_secret')
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');

    const badSig = await api('/api/payments/verify', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: state.razorpayOrder.id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: 'a'.repeat(64),
      },
    });
    assert.equal(badSig.status, 400);

    const otherUser = await api('/api/payments/verify', {
      method: 'POST',
      token: otherToken,
      body: {
        orderId: state.razorpayOrder.id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: signature,
      },
    });
    assert.equal(otherUser.status, 404);

    const wrongOrder = await api('/api/payments/verify', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: state.razorpayOrder.id,
        razorpayOrderId: 'order_test_other',
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: crypto
          .createHmac('sha256', 'fake_razorpay_secret')
          .update(`order_test_other|${rzpPaymentId}`)
          .digest('hex'),
      },
    });
    assert.equal(wrongOrder.status, 400);

    const verified = await api('/api/payments/verify', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: state.razorpayOrder.id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: signature,
      },
    });
    assert.equal(verified.status, 200, JSON.stringify(verified.body));
    const order = verified.body.data.order;
    assert.equal(order.paymentStatus, 'Paid');
    assert.equal(order.stockDeducted, true);
    assert.equal(order.razorpay.orderId, rzpOrderId);
    assert.equal(order.razorpay.paymentId, rzpPaymentId);
    assert.equal(order.razorpay.signature, undefined);
    assert.ok(order.paidAt);
    assert.ok(order.statusHistory.at(-1).note.includes('Payment received via Razorpay'));

    const p1After = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1After.body.data.product.stock, 7);
    assert.equal(p1After.body.data.product.soldCount, 2);

    const replay = await api('/api/payments/verify', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: state.razorpayOrder.id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: signature,
      },
    });
    assert.equal(replay.status, 200);
    assert.ok(replay.body.message.includes('already verified'));
    const p1Replay = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1Replay.body.data.product.stock, 7);
  });

  await check('analytics dashboard returns consistent aggregated stats', async () => {
    const statsRes = await api('/api/admin/stats?days=7', { token: adminToken });
    assert.equal(statsRes.status, 200, JSON.stringify(statsRes.body));
    const stats = statsRes.body.data.stats;
    assert.equal(stats.rangeDays, 7);
    assert.equal(stats.dailySales.length, 7);
    const dates = stats.dailySales.map((d) => d.date);
    assert.deepEqual(dates, [...dates].sort());
    const todayIst = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    assert.equal(dates.at(-1), todayIst);

    const totalOrders = await Order.countDocuments({});
    assert.equal(stats.overview.totalOrders, totalOrders);
    assert.equal(stats.overview.productsCount, 4);
    assert.equal(stats.overview.customersCount, 2);
    assert.equal(stats.overview.activeOrders, 2);
    assert.equal(Object.keys(stats.statusCounts).sort().join(','), ['Cancelled', 'Delivered', 'Packed', 'Placed', 'Shipped'].sort().join(','));
    assert.equal(stats.statusCounts.Cancelled, 2);
    assert.equal(stats.statusCounts.Placed, 1);
    assert.equal(stats.statusCounts.Shipped, 1);
    assert.equal(stats.paymentMethods.COD.count, 3);
    assert.equal(stats.paymentMethods.Razorpay.count, 1);
    assert.ok(stats.overview.totalRevenue > 0);
    assert.equal(stats.overview.paidOrders, 1);
    assert.ok(stats.categorySales.length >= 1);
    assert.ok(stats.topProducts.length >= 1);
    assert.equal(stats.topProducts[0].units, 1);
    assert.ok(stats.recentOrders.length >= 1);
    assert.equal(typeof stats.recentOrders[0].customer, 'object');
    assert.ok(stats.lowStockProducts.some((p) => p.id === state.p2.id));

    const badDays = await api('/api/admin/stats?days=200', { token: adminToken });
    assert.equal(badDays.status, 422);
  });

  await check('paid Razorpay order lifecycle: fulfilment guard, cancel with refund pending note', async () => {
    const cancelPaid = await api(`/api/admin/orders/${state.razorpayOrder.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Packed' },
    });
    assert.equal(cancelPaid.status, 200);
    const shipped = await api(`/api/admin/orders/${state.razorpayOrder.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Shipped', tracking: { courier: 'BlueDart', trackingNumber: 'BD123' } },
    });
    assert.equal(shipped.status, 200);

    const returned = await api(`/api/admin/orders/${state.razorpayOrder.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Cancelled', note: 'Out of stock after dispatch' },
    });
    assert.equal(returned.status, 200, JSON.stringify(returned.body));
    const order = returned.body.data.order;
    assert.equal(order.orderStatus, 'Cancelled');
    assert.equal(order.paymentStatus, 'Refunded');
    assert.ok(order.statusHistory.at(-1).note.includes('Razorpay dashboard'));
    const p1 = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1.body.data.product.stock, 8);
    assert.equal(p1.body.data.product.soldCount, 1);
  });

  await check('unpaid Razorpay order: admin cannot pack; cancelling does not touch stock', async () => {
    const price = 2500;
    const local = await Order.create({
      customer: customerId,
      items: [
        {
          product: state.party.id,
          category: state.cottonCatId,
          categoryName: 'Cotton Sarees',
          name: state.party.name,
          slug: state.party.slug,
          image: state.party.coverImageUrl,
          sku: state.party.sku,
          fabric: state.party.fabric,
          color: state.party.color.name,
          price,
          mrp: state.party.mrp,
          quantity: 1,
        },
      ],
      shippingAddress,
      subtotal: price,
      shippingFee: 0,
      codFee: 0,
      discount: 0,
      totalAmount: price,
      paymentMethod: 'Razorpay',
      paymentStatus: 'Pending',
      orderStatus: 'Placed',
      razorpay: { orderId: 'order_test_rzp_0002' },
    });

    const pack = await api(`/api/admin/orders/${local._id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Packed' },
    });
    assert.equal(pack.status, 409);
    assert.equal(pack.body.code, 'PAYMENT_PENDING');

    const cancel = await api(`/api/admin/orders/${local._id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Cancelled', note: 'Payment never completed' },
    });
    assert.equal(cancel.status, 200);
    const order = cancel.body.data.order;
    assert.equal(order.orderStatus, 'Cancelled');
    assert.equal(order.paymentStatus, 'Pending');
    assert.equal(order.stockDeducted, false);
    assert.equal(order.stockRestoredAt, null);
  });

  await check('late payment for cancelled Razorpay order marks Refunded (or REFUND_PENDING on gateway failure)', async () => {
    const local = await Order.findOne({ 'razorpay.orderId': 'order_test_rzp_0002' });
    const rzpOrderId = 'order_test_rzp_0002';
    const rzpPaymentId = 'pay_test_rzp_0002';
    const signature = crypto
      .createHmac('sha256', 'fake_razorpay_secret')
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');

    const res = await api('/api/payments/verify', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: String(local._id),
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: signature,
      },
    });
    assert.ok([409, 500].includes(res.status), `unexpected status ${res.status}: ${JSON.stringify(res.body)}`);
    const updated = await Order.findById(local._id);
    assert.ok(['Refunded', 'Paid'].includes(updated.paymentStatus));
    assert.equal(updated.razorpay.paymentId, rzpPaymentId);
    if (res.status === 409) {
      assert.equal(updated.orderStatus, 'Cancelled');
      assert.equal(updated.paymentStatus, 'Refunded');
      assert.equal(res.body.code, 'REFUNDED_ORDER_CANCELLED');
    } else {
      assert.equal(updated.paymentStatus, 'Paid');
      assert.equal(res.body.code, 'REFUND_PENDING');
    }
  });

  await check('Razorpay order creation cleans up local order when gateway rejects keys', async () => {
    const stock = await api(`/api/admin/products/${state.party.id}`, { token: adminToken });
    const before = await Order.countDocuments({});
    const res = await api('/api/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        items: [{ product: state.p1.id, quantity: 1 }],
        shippingAddress,
        paymentMethod: 'Razorpay',
      },
    });
    assert.equal(res.status, 502, JSON.stringify(res.body));
    const after = await Order.countDocuments({});
    assert.equal(after, before, 'failed Razorpay order should be cleaned up');
    const p1 = await api(`/api/admin/products/${state.p1.id}`, { token: adminToken });
    assert.equal(p1.body.data.product.stock, 8, 'Razorpay orders must not deduct stock before payment');
  });

  await check('seed script refuses without --confirm-seed and in production', async () => {
    const baseEnv = {
      MONGODB_URI: uri,
      MONGODB_DB_NAME: 'brundavan_seed_guard',
      SEED_DEMO_DATA: 'true',
      JWT_SECRET: 'seed-test-secret-that-is-definitely-long-enough-123456',
    };

    const refused = await runSeed(baseEnv);
    assert.notEqual(refused.code, 0, 'seed must fail without --confirm-seed');
    assert.match(refused.stderr + refused.stdout, /--confirm-seed/);

    const refusedProd = await runSeed({ ...baseEnv, NODE_ENV: 'production' }, ['--confirm-seed']);
    assert.notEqual(refusedProd.code, 0, 'seed must fail when NODE_ENV=production');
    assert.match(refusedProd.stderr + refusedProd.stdout, /production/i);
  });

  await check('legacy product documents can toggle visibility safely', async () => {
    const legacyInsert = await Product.collection.insertOne({
      name: 'Legacy Client Saree',
      slug: 'legacy-client-saree',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const legacyId = String(legacyInsert.insertedId);

    const hide = await api(`/api/admin/products/${legacyId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(hide.status, 200, JSON.stringify(hide.body));
    assert.equal(hide.body.data.product.isActive, false);

    const publicHidden = await api('/api/products/legacy-client-saree');
    assert.equal(publicHidden.status, 404, JSON.stringify(publicHidden.body));

    const show = await api(`/api/admin/products/${legacyId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: true },
    });
    assert.equal(show.status, 200, JSON.stringify(show.body));
    assert.equal(show.body.data.product.isActive, true);

    const publicVisible = await api('/api/products/legacy-client-saree');
    assert.equal(publicVisible.status, 200, JSON.stringify(publicVisible.body));
    assert.equal(publicVisible.body.data.product.id, legacyId);
  });

  await check('seed script creates admin, categories and demo products idempotently', async () => {
    const seedEnv = {
      MONGODB_URI: uri,
      MONGODB_DB_NAME: 'brundavan_seed_e2e',
      SEED_DEMO_DATA: 'true',
      JWT_SECRET: 'seed-test-secret-that-is-definitely-long-enough-123456',
    };

    const first = await runSeed(seedEnv, ['--confirm-seed']);
    assert.equal(first.code, 0, first.stderr || first.stdout);
    assert.ok(first.stdout.includes('Admin created'), first.stdout);
    assert.ok(first.stdout.includes('5 created'), first.stdout);
    assert.ok(first.stdout.includes('6 created'), first.stdout);

    const second = await runSeed(seedEnv, ['--confirm-seed']);
    assert.equal(second.code, 0, second.stderr || second.stdout);
    assert.ok(second.stdout.includes('Admin skipped (already exists)'), second.stdout);
    assert.ok(second.stdout.includes('skipped (categories already exist)'), second.stdout);
    assert.ok(second.stdout.includes('Demo products: skipped (products already exist)'), second.stdout);
  });

  await check('admin user document sanity', async () => {
    const fresh = await User.findById(adminUser._id).select('+password');
    assert.equal(fresh.role, 'admin');
    assert.ok(await fresh.comparePassword('AdminPass@123'));
  });
} catch (error) {
  console.error('E2E SETUP FAILURE:', error);
  failures.push('E2E setup');
} finally {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  try {
    const { disconnectDB } = await import(`${root}/config/db.js`);
    await disconnectDB();
  } catch {
    // ignore
  }
  if (replSet) await replSet.stop();
  console.log(`\n${passed} checks passed, ${failures.length} failed.`);
  if (failures.length > 0) {
    console.error('Failed:', failures.join(' | '));
    process.exit(1);
  }
  process.exit(0);
}
