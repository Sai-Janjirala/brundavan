import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const backendDir = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const root = new URL('../src', import.meta.url).href.replace(/\/$/, '');
const WEBHOOK_SECRET = 'fake_webhook_secret_for_tests';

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

function sign(rawBody, secret = WEBHOOK_SECRET) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

try {
  console.log('Starting MongoMemoryReplSet...');
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  const uri = replSet.getUri();
  process.env.MONGODB_URI = uri;
  delete process.env.MONGODB_DB_NAME;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'webhook-test-secret-that-is-definitely-long-enough-123456';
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
  process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
  process.env.IMAGE_STORAGE = 'mock';
  process.env.SHIPPING_FEE = '79';
  process.env.FREE_SHIPPING_THRESHOLD = '1999';
  process.env.COD_FEE = '0';
  process.env.MAX_QTY_PER_ITEM = '10';

  const { default: app } = await import(`${root}/app.js`);
  const { connectDB } = await import(`${root}/config/db.js`);
  const { getRazorpayClient } = await import(`${root}/config/razorpay.js`);
  const { default: User } = await import(`${root}/models/User.js`);
  const { default: Category } = await import(`${root}/models/Category.js`);
  const { default: Product } = await import(`${root}/models/Product.js`);
  const { default: Order } = await import(`${root}/models/Order.js`);
  const { default: InventoryLog } = await import(`${root}/models/InventoryLog.js`);

  await connectDB();

  const razorpayClient = getRazorpayClient();
  const refundCalls = [];
  const successRefund = async (paymentId, params) => {
    refundCalls.push({ paymentId, params });
    return {
      id: `rfnd_test_${refundCalls.length}`,
      amount: params.amount,
      status: 'processed',
    };
  };
  Object.defineProperty(razorpayClient.payments, 'refund', {
    value: successRefund,
    configurable: true,
    writable: true,
  });

  server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function api(path, { method = 'GET', body, rawBody, headers = {} } = {}) {
    const options = { method, headers: { ...headers } };
    if (rawBody !== undefined) {
      options.body = rawBody;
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

  async function sendWebhook(eventPayload, { omitSignature = false, signature, secret } = {}) {
    const rawBody = JSON.stringify(eventPayload);
    const headers = { 'Content-Type': 'application/json' };
    if (!omitSignature) {
      headers['x-razorpay-signature'] = signature ?? sign(rawBody, secret);
    }
    return api('/api/payments/webhook', { method: 'POST', headers, rawBody });
  }

  const customer = await User.create({
    name: 'Webhook Customer',
    email: 'webhook-customer@test.local',
    phone: '9876501234',
    password: 'Customer@123',
    role: 'customer',
    emailVerifiedAt: new Date(),
  });
  const category = await Category.create({
    name: 'Webhook Test Sarees',
    description: 'Category for webhook tests',
    isActive: true,
    order: 1,
  });

  let productSeq = 0;
  async function makeProduct({ stock = 5, sellingPrice = 2500 } = {}) {
    productSeq += 1;
    return Product.create({
      name: `Webhook Test Saree ${productSeq}`,
      description: 'Handwoven test saree for webhook settlement checks.',
      category: category._id,
      mrp: sellingPrice + 500,
      sellingPrice,
      fabric: 'Test Silk',
      color: { name: 'Maroon', hex: '#7B1E2B' },
      stock,
      lowStockThreshold: 1,
      images: [
        {
          url: `https://placehold.co/900x1200/4A0E5C/F3C64F?text=Test+${productSeq}`,
          alt: 'Test saree',
          isCover: true,
        },
      ],
    });
  }

  const shippingAddress = {
    fullName: 'Webhook Customer',
    phone: '9876501234',
    line1: '12 MG Road',
    line2: '',
    landmark: '',
    city: 'Warangal',
    state: 'Telangana',
    pincode: '506001',
  };

  let orderSeq = 0;
  async function makeOrder(product, { totalAmount = 2500, status = 'Placed' } = {}) {
    orderSeq += 1;
    const order = await Order.create({
      customer: customer._id,
      items: [
        {
          product: product._id,
          category: category._id,
          categoryName: category.name,
          name: product.name,
          slug: product.slug,
          image: product.coverImageUrl,
          sku: product.sku,
          fabric: product.fabric,
          color: product.color?.name || 'Maroon',
          price: totalAmount,
          mrp: product.mrp,
          quantity: 1,
        },
      ],
      shippingAddress,
      subtotal: totalAmount,
      shippingFee: totalAmount >= 1999 ? 0 : 79,
      codFee: 0,
      discount: 0,
      totalAmount,
      paymentMethod: 'Razorpay',
      paymentStatus: 'Pending',
      orderStatus: 'Placed',
      razorpay: { orderId: `order_webhook_test_${String(orderSeq).padStart(4, '0')}` },
    });
    if (status === 'Cancelled') {
      order.applyStatus('Cancelled', { changedBy: null, note: 'Cancelled in test setup' });
      order.cancelReason = 'Cancelled in test setup';
      await order.save();
    }
    return order;
  }

  function paymentCapturedEvent({ razorpayOrderId, razorpayPaymentId, amountPaise = 250000, currency = 'INR', status = 'captured' }) {
    return {
      entity: 'event',
      account_id: 'acc_test',
      event: 'payment.captured',
      contains: ['payment'],
      payload: {
        payment: {
          entity: {
            id: razorpayPaymentId,
            entity: 'payment',
            amount: amountPaise,
            currency,
            status,
            order_id: razorpayOrderId,
            method: 'upi',
            captured: status === 'captured',
            notes: {},
          },
        },
      },
      created_at: Math.floor(Date.now() / 1000),
    };
  }

  function orderPaidEvent({ razorpayOrderId, razorpayPaymentId, amountPaise = 250000, currency = 'INR' }) {
    return {
      entity: 'event',
      account_id: 'acc_test',
      event: 'order.paid',
      contains: ['order', 'payment'],
      payload: {
        order: {
          entity: {
            id: razorpayOrderId,
            entity: 'order',
            amount: amountPaise,
            amount_paid: amountPaise,
            currency,
            status: 'paid',
          },
        },
        payment: {
          entity: {
            id: razorpayPaymentId,
            entity: 'payment',
            amount: amountPaise,
            currency,
            status: 'captured',
            order_id: razorpayOrderId,
            captured: true,
            notes: {},
          },
        },
      },
      created_at: Math.floor(Date.now() / 1000),
    };
  }

  await check('webhook rejects missing/incorrect signatures and acknowledges unsupported events', async () => {
    const event = paymentCapturedEvent({
      razorpayOrderId: 'order_webhook_test_unknown',
      razorpayPaymentId: 'pay_webhook_test_unknown',
    });

    const missing = await sendWebhook(event, { omitSignature: true });
    assert.equal(missing.status, 400);
    assert.equal(missing.body.success, false);

    const bad = await sendWebhook(event, { signature: 'a'.repeat(64) });
    assert.equal(bad.status, 400);

    const wrongSecret = await sendWebhook(event, { secret: 'wrong_secret' });
    assert.equal(wrongSecret.status, 400);

    const unsupported = await sendWebhook({
      entity: 'event',
      event: 'payment.failed',
      payload: { payment: { entity: { id: 'pay_x', order_id: 'order_x', amount: 100, currency: 'INR' } } },
    });
    assert.equal(unsupported.status, 200);
    assert.equal(unsupported.body.data.received, true);
    assert.equal(unsupported.body.data.ignored, true);
    assert.equal(unsupported.body.data.reason, 'event_not_handled');
  });

  let settledOrder;
  let settledProduct;
  let settledPaymentId;

  await check('payment.captured settles a pending order, deducts stock once, and is idempotent', async () => {
    settledProduct = await makeProduct({ stock: 5 });
    settledOrder = await makeOrder(settledProduct);
    settledPaymentId = 'pay_webhook_test_settled_1';
    const rzpOrderId = settledOrder.razorpay.orderId;

    const res = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: settledPaymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.received, true);
    assert.equal(res.body.data.status, 'settled');
    assert.equal(res.body.data.event, 'payment.captured');

    const fresh = await Order.findById(settledOrder._id);
    assert.equal(fresh.paymentStatus, 'Paid');
    assert.equal(fresh.orderStatus, 'Placed');
    assert.equal(fresh.stockDeducted, true);
    assert.ok(fresh.stockDeductedAt);
    assert.ok(fresh.paidAt);
    assert.equal(fresh.razorpay.orderId, rzpOrderId);
    assert.equal(fresh.razorpay.paymentId, settledPaymentId);
    assert.equal(fresh.razorpay.signature, undefined);
    assert.ok(fresh.statusHistory.at(-1).note.includes('Payment received via Razorpay webhook (payment.captured)'));

    const product = await Product.findById(settledProduct._id);
    assert.equal(product.stock, 4);
    assert.equal(product.soldCount, 1);
    const logs = await InventoryLog.find({ order: settledOrder._id, type: 'order_placed' });
    assert.equal(logs.length, 1);
    assert.ok(logs[0].note.includes('Payment received via Razorpay webhook (payment.captured)'));

    const duplicate = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: settledPaymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.data.status, 'already_processed');

    const orderPaidDuplicate = await sendWebhook(
      orderPaidEvent({
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: settledPaymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(orderPaidDuplicate.status, 200);
    assert.equal(orderPaidDuplicate.body.data.status, 'already_processed');

    const productAfter = await Product.findById(settledProduct._id);
    assert.equal(productAfter.stock, 4);
    assert.equal(productAfter.soldCount, 1);
    const logsAfter = await InventoryLog.find({ order: settledOrder._id, type: 'order_placed' });
    assert.equal(logsAfter.length, 1);
  });

  await check('webhook rejects amount/currency mismatches and ignores unknown orders', async () => {
    const product = await makeProduct({ stock: 5 });
    const order = await makeOrder(product);

    const wrongAmount = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: order.razorpay.orderId,
        razorpayPaymentId: 'pay_webhook_test_wrong_amount',
        amountPaise: 249900,
      }),
    );
    assert.equal(wrongAmount.status, 400, JSON.stringify(wrongAmount.body));

    const wrongCurrency = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: order.razorpay.orderId,
        razorpayPaymentId: 'pay_webhook_test_wrong_currency',
        amountPaise: 250000,
        currency: 'USD',
      }),
    );
    assert.equal(wrongCurrency.status, 400, JSON.stringify(wrongCurrency.body));

    const untouchedOrder = await Order.findById(order._id);
    assert.equal(untouchedOrder.paymentStatus, 'Pending');
    assert.equal(untouchedOrder.stockDeducted, false);
    const untouchedProduct = await Product.findById(product._id);
    assert.equal(untouchedProduct.stock, 5);

    const unknownOrder = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: 'order_webhook_test_does_not_exist',
        razorpayPaymentId: 'pay_webhook_test_unknown_order',
        amountPaise: 250000,
      }),
    );
    assert.equal(unknownOrder.status, 200);
    assert.equal(unknownOrder.body.data.ignored, true);
    assert.equal(unknownOrder.body.data.reason, 'order_not_found');
  });

  await check('order.paid settles a pending order', async () => {
    const product = await makeProduct({ stock: 3 });
    const order = await makeOrder(product);
    const paymentId = 'pay_webhook_test_order_paid_1';

    const res = await sendWebhook(
      orderPaidEvent({
        razorpayOrderId: order.razorpay.orderId,
        razorpayPaymentId: paymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'settled');
    assert.equal(res.body.data.event, 'order.paid');

    const fresh = await Order.findById(order._id);
    assert.equal(fresh.paymentStatus, 'Paid');
    assert.equal(fresh.razorpay.paymentId, paymentId);
    assert.equal(fresh.stockDeducted, true);
    assert.ok(fresh.statusHistory.at(-1).note.includes('Payment received via Razorpay webhook (order.paid)'));

    const freshProduct = await Product.findById(product._id);
    assert.equal(freshProduct.stock, 2);
    assert.equal(freshProduct.soldCount, 1);
  });

  await check('a duplicate second payment on a paid order is auto-refunded without touching stock', async () => {
    const beforeRefundCalls = refundCalls.length;
    const duplicatePaymentId = 'pay_webhook_test_duplicate_2';
    const res = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: settledOrder.razorpay.orderId,
        razorpayPaymentId: duplicatePaymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'duplicate_refunded');

    assert.equal(refundCalls.length, beforeRefundCalls + 1);
    assert.equal(refundCalls.at(-1).paymentId, duplicatePaymentId);
    assert.equal(refundCalls.at(-1).params.amount, 250000);

    const fresh = await Order.findById(settledOrder._id);
    assert.equal(fresh.paymentStatus, 'Paid');
    assert.equal(fresh.razorpay.paymentId, settledPaymentId);
    assert.ok(fresh.statusHistory.at(-1).note.includes('Duplicate Razorpay payment'));
    assert.ok(fresh.statusHistory.at(-1).note.includes('auto-refunded'));

    const product = await Product.findById(settledProduct._id);
    assert.equal(product.stock, 4);
    assert.equal(product.soldCount, 1);
    const logs = await InventoryLog.find({ order: settledOrder._id, type: 'order_placed' });
    assert.equal(logs.length, 1);
  });

  await check('late payment on a cancelled order is auto-refunded and marked Refunded idempotently', async () => {
    const product = await makeProduct({ stock: 5 });
    const order = await makeOrder(product, { status: 'Cancelled' });
    const paymentId = 'pay_webhook_test_late_1';
    const beforeRefundCalls = refundCalls.length;

    const res = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: order.razorpay.orderId,
        razorpayPaymentId: paymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'auto_refunded');
    assert.equal(res.body.data.outcome, 'refunded_order_cancelled');

    assert.equal(refundCalls.length, beforeRefundCalls + 1);
    assert.equal(refundCalls.at(-1).paymentId, paymentId);

    const fresh = await Order.findById(order._id);
    assert.equal(fresh.orderStatus, 'Cancelled');
    assert.equal(fresh.paymentStatus, 'Refunded');
    assert.equal(fresh.razorpay.paymentId, paymentId);
    assert.equal(fresh.stockDeducted, false);
    assert.ok(fresh.statusHistory.at(-1).note.includes('Late payment auto-refunded'));

    const productAfter = await Product.findById(product._id);
    assert.equal(productAfter.stock, 5);

    const replay = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: order.razorpay.orderId,
        razorpayPaymentId: paymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(replay.status, 200);
    assert.equal(replay.body.data.status, 'already_processed');
    assert.equal(refundCalls.length, beforeRefundCalls + 1);
  });

  await check('out-of-stock payment capture is auto-refunded and cancels the order', async () => {
    const product = await makeProduct({ stock: 1 });
    const order = await makeOrder(product);
    await Product.updateOne({ _id: product._id }, { $set: { stock: 0 } });
    const paymentId = 'pay_webhook_test_oos_1';
    const beforeRefundCalls = refundCalls.length;

    const res = await sendWebhook(
      paymentCapturedEvent({
        razorpayOrderId: order.razorpay.orderId,
        razorpayPaymentId: paymentId,
        amountPaise: 250000,
      }),
    );
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'auto_refunded');
    assert.equal(res.body.data.outcome, 'refunded_out_of_stock');
    assert.equal(refundCalls.length, beforeRefundCalls + 1);

    const fresh = await Order.findById(order._id);
    assert.equal(fresh.orderStatus, 'Cancelled');
    assert.equal(fresh.paymentStatus, 'Refunded');
    assert.equal(fresh.stockDeducted, false);
    assert.equal(fresh.cancelReason, 'Items went out of stock before payment could be confirmed.');
    assert.equal(fresh.razorpay.paymentId, paymentId);
    assert.ok(fresh.statusHistory.at(-1).note.includes('Payment auto-refunded'));
    assert.ok(fresh.statusHistory.at(-1).note.includes('out of stock'));

    const logs = await InventoryLog.find({ order: order._id });
    assert.equal(logs.length, 0);
  });

  await check('a failed gateway refund leaves the order Paid with a manual refund note and still acknowledges the webhook', async () => {
    const product = await makeProduct({ stock: 5 });
    const order = await makeOrder(product, { status: 'Cancelled' });
    const paymentId = 'pay_webhook_test_refund_fail_1';

    await Object.defineProperty(razorpayClient.payments, 'refund', {
      value: async () => {
        throw { error: { description: 'Gateway unavailable' } };
      },
      configurable: true,
      writable: true,
    });

    let res;
    try {
      res = await sendWebhook(
        paymentCapturedEvent({
          razorpayOrderId: order.razorpay.orderId,
          razorpayPaymentId: paymentId,
          amountPaise: 250000,
        }),
      );
    } finally {
      await Object.defineProperty(razorpayClient.payments, 'refund', {
        value: successRefund,
        configurable: true,
        writable: true,
      });
    }

    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'refund_pending');

    const fresh = await Order.findById(order._id);
    assert.equal(fresh.orderStatus, 'Cancelled');
    assert.equal(fresh.paymentStatus, 'Paid');
    assert.equal(fresh.razorpay.paymentId, paymentId);
    assert.ok(fresh.paidAt);
    assert.ok(fresh.statusHistory.at(-1).note.includes('Refund pending manual processing'));
  });

  await check('production config requires RAZORPAY_WEBHOOK_SECRET', async () => {
    const env = {
      ...process.env,
      NODE_ENV: 'production',
      CORS_ORIGINS: 'https://brundavan.pages.dev',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/brundavan',
      JWT_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
      RAZORPAY_KEY_ID: 'rzp_test_dummy',
      RAZORPAY_KEY_SECRET: 'dummysecret',
      OTP_PROVIDER: 'none',
      DEV_MOCK_OTP: 'false',
      IMAGE_STORAGE: 'cloudinary',
      CLOUDINARY_CLOUD_NAME: 'dummy',
      CLOUDINARY_API_KEY: 'dummy',
      CLOUDINARY_API_SECRET: 'dummy',
      NIMBUSPOST_API_KEY: 'dummy',
      NIMBUSPOST_API_SECRET: 'dummy',
      NIMBUSPOST_WAREHOUSE_NAME: 'dummy',
      NIMBUSPOST_WEBHOOK_SECRET: 'dummy_webhook_secret',
    };
    delete env.RAZORPAY_WEBHOOK_SECRET;
    const result = spawnSync(process.execPath, ['-e', "import('./src/config/env.js')"], {
      cwd: backendDir,
      env,
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('RAZORPAY_WEBHOOK_SECRET is required in production'));
  });

  await check('production config requires NIMBUSPOST_WEBHOOK_SECRET and validates CORS origins', async () => {
    const baseEnv = {
      ...process.env,
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/brundavan',
      JWT_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
      RAZORPAY_KEY_ID: 'rzp_test_dummy',
      RAZORPAY_KEY_SECRET: 'dummysecret',
      RAZORPAY_WEBHOOK_SECRET: 'dummy_webhook_secret',
      OTP_PROVIDER: 'none',
      DEV_MOCK_OTP: 'false',
      IMAGE_STORAGE: 'cloudinary',
      CLOUDINARY_CLOUD_NAME: 'dummy',
      CLOUDINARY_API_KEY: 'dummy',
      CLOUDINARY_API_SECRET: 'dummy',
      NIMBUSPOST_API_KEY: 'dummy',
      NIMBUSPOST_API_SECRET: 'dummy',
      NIMBUSPOST_WAREHOUSE_NAME: 'dummy',
    };
    const missingWebhookEnv = { ...baseEnv, CORS_ORIGINS: 'https://brundavan.pages.dev' };
    delete missingWebhookEnv.NIMBUSPOST_WEBHOOK_SECRET;
    const missingWebhook = spawnSync(
      process.execPath,
      ['-e', "import('./src/config/env.js')"],
      { cwd: backendDir, env: missingWebhookEnv, encoding: 'utf8' },
    );
    assert.notEqual(missingWebhook.status, 0);
    assert.ok(
      `${missingWebhook.stdout}\n${missingWebhook.stderr}`.includes(
        'NIMBUSPOST_WEBHOOK_SECRET is required in production',
      ),
    );

    const aliasResult = spawnSync(
      process.execPath,
      [
        '-e',
        "import('./src/config/env.js').then(({ default: c }) => console.log(JSON.stringify(c.corsOrigins)))",
      ],
      {
        cwd: backendDir,
        env: {
          ...baseEnv,
          NIMBUSPOST_WEBHOOK_SECRET: 'dummy_webhook_secret',
          CORS_ORIGINS: '',
          CORS_ORIGIN: 'https://brundavan.pages.dev/',
        },
        encoding: 'utf8',
      },
    );
    assert.equal(aliasResult.status, 0, `${aliasResult.stdout}\n${aliasResult.stderr}`);
    assert.deepEqual(JSON.parse(aliasResult.stdout.trim().split('\n').at(-1)), [
      'https://brundavan.pages.dev',
    ]);

    const invalidOrigin = spawnSync(
      process.execPath,
      ['-e', "import('./src/config/env.js')"],
      {
        cwd: backendDir,
        env: {
          ...baseEnv,
          NIMBUSPOST_WEBHOOK_SECRET: 'dummy_webhook_secret',
          CORS_ORIGINS: 'https://brundavan.pages.dev/shop',
        },
        encoding: 'utf8',
      },
    );
    assert.notEqual(invalidOrigin.status, 0);
    assert.ok(
      `${invalidOrigin.stdout}\n${invalidOrigin.stderr}`.includes('Invalid CORS origin'),
    );
  });
} catch (error) {
  console.error(error?.stack || error);
  failures.push('unexpected setup failure');
} finally {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  const { disconnectDB } = await import(`${root}/config/db.js`).catch(() => ({ disconnectDB: null }));
  if (disconnectDB) await disconnectDB().catch(() => {});
  if (replSet) await replSet.stop().catch(() => {});
}

console.log(`\n${passed} checks passed, ${failures.length} failed.`);
if (failures.length) process.exitCode = 1;
