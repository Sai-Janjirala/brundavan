import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const backendDir = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const root = new URL('../src', import.meta.url).href.replace(/\/$/, '');

let replSet;
let server;
let disconnectDB;

const originalFetch = globalThis.fetch.bind(globalThis);
const nimbusCalls = [];
let shipmentSequence = 0;
let warehouseFailuresRemaining = 0;
let labelFailuresRemaining = 0;
let holdShipments = null;
const WEBHOOK_SECRET = 'test-nimbus-webhook-secret';

const countNimbusCalls = (method, suffix) =>
  nimbusCalls.filter(
    (call) => call.method === method && call.url.split('?')[0].endsWith(suffix),
  ).length;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleNimbusRequest(url, init = {}) {
  const method = String(init.method || 'GET').toUpperCase();
  const headers = init.headers || {};
  const body = init.body ? JSON.parse(String(init.body)) : undefined;
  nimbusCalls.push({ url, method, headers, body });

  if (method === 'GET' && url.endsWith('/warehouses')) {
    if (warehouseFailuresRemaining > 0) {
      warehouseFailuresRemaining -= 1;
      return jsonResponse({ success: false, message: 'Warehouse service unavailable' }, 503);
    }
    return jsonResponse({
      success: true,
      data: [
        {
          warehouse_id: 'wh-test-1',
          warehouse_code: 'WH-001',
          name: 'Test Warehouse',
          display_name: 'Test Warehouse',
          status: 'active',
          is_primary: true,
          address: { pincode: 560001, city: 'Bengaluru', state: 'KA' },
        },
      ],
    });
  }

  if (method === 'POST' && url.endsWith('/serviceability')) {
    return jsonResponse({
      success: true,
      data: {
        totalChargeableGrams: 750,
        available: [
          {
            courierId: 'c-expensive',
            courierCode: 'expensive',
            courierName: 'Expensive Express',
            courierType: 'surface',
            tatDays: 2,
            result: {
              chargeableGrams: 750,
              shippingChargesPaise: 15000,
              codChargesPaise: 0,
              surchargesPaise: 0,
              totalPaise: 15000,
            },
          },
          {
            courierId: 'c-cheap',
            courierCode: 'cheap',
            courierName: 'Cheap Express',
            courierType: 'surface',
            tatDays: 5,
            result: {
              chargeableGrams: 750,
              shippingChargesPaise: 9950,
              codChargesPaise: 0,
              surchargesPaise: 0,
              totalPaise: 9950,
            },
          },
        ],
        excluded: [
          {
            courierId: 'c-disabled',
            courierName: 'Disabled Courier',
            reason: 'COURIER_DISABLED',
          },
        ],
      },
    });
  }

  if (method === 'POST' && url.endsWith('/shipments')) {
    if (holdShipments) {
      const hold = holdShipments;
      holdShipments = null;
      hold.onStarted();
      await hold.releasePromise;
    }
    shipmentSequence += 1;
    const awb = `NP00000${shipmentSequence}AWB`;
    const orderId = `np-order-${shipmentSequence}`;
    const booking = {
      order_id: orderId,
      awb,
      courier_id: 'courier-provider-1',
      courier_name: 'Delhivery',
    };
    if (shipmentSequence === 1) {
      booking.label_url = `https://labels.test/${awb}.pdf`;
    }
    return jsonResponse({
      success: true,
      data: {
        order: { order_id: orderId, order_status: 'booked' },
        booking,
      },
    });
  }

  if (method === 'POST' && url.endsWith('/shipments/labels')) {
    if (labelFailuresRemaining > 0) {
      labelFailuresRemaining -= 1;
      return jsonResponse({ success: false, message: 'Label service unavailable' }, 503);
    }
    const [id] = Array.isArray(body?.ids) ? body.ids : [];
    return jsonResponse({
      success: true,
      data: { url: `https://labels.test/${id}.pdf` },
    });
  }

  if (method === 'GET' && url.endsWith('/tracking/AWB123456')) {
    return jsonResponse({
      success: true,
      data: {
        orderNumber: 'BRD-260101-ABCDE',
        orderId: 'np-order-track',
        shipment: {
          awb: 'AWB123456',
          courierName: 'Delhivery',
          edd: '2027-01-05',
        },
        latest: {
          shipStatus: 'Out for delivery',
          statusCode: 'OFD',
          location: 'Bengaluru',
          message: 'Out for delivery',
        },
        scans: [
          {
            status: 'Picked up',
            location: 'Hyderabad',
            remark: 'Picked up from seller',
            timestamp: '2027-01-01T10:00:00.000Z',
          },
          {
            status: 'Out for delivery',
            location: 'Bengaluru',
            remark: 'Out for delivery',
            timestamp: '2027-01-04T08:30:00.000Z',
          },
        ],
      },
    });
  }

  if (method === 'GET' && url.endsWith('/tracking/UNKNOWN999')) {
    return jsonResponse({ success: false, message: 'AWB not found' }, 404);
  }

  throw new Error(`Unexpected NimbusPost mock request: ${method} ${url}`);
}

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input?.url || String(input);
  if (url.startsWith('https://api-v2.nimbuspost.com/')) {
    return handleNimbusRequest(url, init);
  }
  return originalFetch(input, init);
};

try {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  process.env.MONGODB_URI = replSet.getUri();
  delete process.env.MONGODB_DB_NAME;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'shipping-test-secret-that-is-definitely-long-enough-123456';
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
  process.env.NIMBUSPOST_API_KEY = 'test-nimbus-key';
  process.env.NIMBUSPOST_API_SECRET = 'test-nimbus-secret';
  process.env.NIMBUSPOST_WAREHOUSE_NAME = 'Test Warehouse';
  process.env.NIMBUSPOST_PICKUP_PINCODE = '560001';
  process.env.NIMBUSPOST_BASE_URL = 'https://api-v2.nimbuspost.com/v2';
  process.env.NIMBUSPOST_TRACKING_CACHE_MINUTES = '5';
  process.env.NIMBUSPOST_WEBHOOK_SECRET = WEBHOOK_SECRET;

  const { default: app } = await import(`${root}/app.js`);
  const { resetNimbusPostCache } = await import(`${root}/config/nimbuspost.js`);
  const dbModule = await import(`${root}/config/db.js`);
  const { connectDB } = dbModule;
  disconnectDB = dbModule.disconnectDB;
  const { default: mongoose } = await import('mongoose');
  const { default: User } = await import(`${root}/models/User.js`);
  const { default: Order } = await import(`${root}/models/Order.js`);

  await connectDB();
  server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function api(path, { method = 'GET', token, body } = {}) {
    const options = { method, headers: {} };
    if (token) options.headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const response = await originalFetch(`${base}${path}`, options);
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
    name: 'Shipping Admin',
    email: 'shipping-admin@test.local',
    phone: '9000000000',
    password: 'AdminPass@123',
    role: 'admin',
    emailVerifiedAt: new Date(),
  });
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'shipping-admin@test.local', password: 'AdminPass@123' },
  });
  assert.equal(adminLogin.status, 200, JSON.stringify(adminLogin.body));
  const adminToken = adminLogin.body.data.token;

  const customer = await User.create({
    name: 'Asha Rao',
    email: 'shipping-customer@test.local',
    phone: '9876543210',
    password: 'Customer@123',
    emailVerifiedAt: new Date(),
  });
  const customerLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'shipping-customer@test.local', password: 'Customer@123' },
  });
  assert.equal(customerLogin.status, 200, JSON.stringify(customerLogin.body));
  const customerToken = customerLogin.body.data.token;

  function createOrder(overrides = {}) {
    return Order.create({
      customer: customer._id,
      items: [
        {
          product: new mongoose.Types.ObjectId(),
          category: new mongoose.Types.ObjectId(),
          categoryName: 'Sarees',
          name: 'Kanchi Silk Saree',
          slug: 'kanchi-silk-saree',
          sku: 'SKU-001',
          price: 1200,
          quantity: 1,
        },
      ],
      shippingAddress: {
        fullName: 'Asha Rao',
        phone: '9876543210',
        line1: '12 MG Road',
        line2: 'Near Metro',
        landmark: '',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      },
      paymentMethod: 'COD',
      paymentStatus: 'Pending',
      shippingFee: 0,
      codFee: 0,
      ...overrides,
    });
  }

  const health = await api('/api/health');
  assert.equal(health.status, 200, JSON.stringify(health.body));
  assert.deepEqual(health.body.data.shipping, {
    provider: 'nimbuspost',
    configured: true,
    warehouseConfigured: true,
  });
  console.log('PASS health reports NimbusPost configuration');

  const serviceability = await api(
    '/api/shipping/serviceability?pincode=110001&weightGrams=500&paymentMethod=COD&orderAmount=1499',
  );
  assert.equal(serviceability.status, 200, JSON.stringify(serviceability.body));
  const serviceData = serviceability.body.data;
  assert.equal(serviceData.serviceable, true);
  assert.equal(serviceData.pincode, '110001');
  assert.equal(serviceData.originPincode, '560001');
  assert.equal(serviceData.paymentMethod, 'cod');
  assert.equal(serviceData.orderAmount, 1499);
  assert.equal(serviceData.couriers.length, 2);
  assert.equal(serviceData.couriers[0].courierId, 'c-cheap');
  assert.equal(serviceData.couriers[0].totalCharge, 99.5);
  assert.equal(serviceData.couriers[0].totalChargePaise, 9950);
  assert.equal(serviceData.couriers[0].estimatedDeliveryDate.length, 10);
  assert.equal(serviceData.unavailableCount, 1);
  assert.equal(serviceData.unavailableCouriers[0].reason, 'COURIER_DISABLED');

  const warehouseCall = nimbusCalls.find(
    (call) => call.method === 'GET' && call.url.endsWith('/warehouses'),
  );
  assert.ok(warehouseCall, 'expected GET /warehouses');
  assert.equal(warehouseCall.headers['x-api-key'], 'test-nimbus-key');
  assert.equal(warehouseCall.headers['x-api-secret'], 'test-nimbus-secret');
  assert.equal(warehouseCall.headers.Authorization, undefined);

  const serviceCall = nimbusCalls.find(
    (call) => call.method === 'POST' && call.url.endsWith('/serviceability'),
  );
  assert.ok(serviceCall, 'expected POST /serviceability');
  assert.equal(serviceCall.body.pickupPincode, '560001');
  assert.equal(serviceCall.body.deliveryPincode, '110001');
  assert.equal(serviceCall.body.paymentMode, 'cod');
  assert.deepEqual(serviceCall.body.packages, [
    { weight: 500, length: 30, width: 25, height: 5 },
  ]);
  assert.equal(serviceCall.body.orderValuePaise, 149900);
  console.log('PASS serviceability/rates uses PIN code, package and payment mode');

  const badPin = await api('/api/shipping/serviceability?pincode=12');
  assert.equal(badPin.status, 422, JSON.stringify(badPin.body));
  console.log('PASS serviceability validates PIN code');

  const warehouseCallsBeforeCache = countNimbusCalls('GET', '/warehouses');
  const cachedServiceability = await api('/api/shipping/serviceability?pincode=110001');
  assert.equal(cachedServiceability.status, 200, JSON.stringify(cachedServiceability.body));
  assert.equal(countNimbusCalls('GET', '/warehouses'), warehouseCallsBeforeCache);
  resetNimbusPostCache();
  warehouseFailuresRemaining = 1;
  const failedWarehouse = await api('/api/shipping/serviceability?pincode=110001');
  assert.equal(failedWarehouse.status, 502, JSON.stringify(failedWarehouse.body));
  assert.equal(countNimbusCalls('GET', '/warehouses'), warehouseCallsBeforeCache + 1);
  const recoveredWarehouse = await api('/api/shipping/serviceability?pincode=110001');
  assert.equal(recoveredWarehouse.status, 200, JSON.stringify(recoveredWarehouse.body));
  assert.equal(countNimbusCalls('GET', '/warehouses'), warehouseCallsBeforeCache + 2);
  const cachedAgain = await api('/api/shipping/serviceability?pincode=110001');
  assert.equal(cachedAgain.status, 200, JSON.stringify(cachedAgain.body));
  assert.equal(countNimbusCalls('GET', '/warehouses'), warehouseCallsBeforeCache + 2);
  console.log('PASS failed warehouse lookup is not cached and retries cleanly');

  const trackingOrder = await createOrder({
    paymentMethod: 'COD',
    paymentStatus: 'Paid',
    tracking: {
      provider: 'NimbusPost',
      awb: 'AWB123456',
      trackingNumber: 'AWB123456',
      courier: 'Delhivery',
      trackingUrl: 'https://track.nimbuspost.com/AWB123456',
    },
  });

  const tracking = await api('/api/shipping/track/AWB123456');
  assert.equal(tracking.status, 200, JSON.stringify(tracking.body));
  const track = tracking.body.data.tracking;
  assert.equal(track.awb, 'AWB123456');
  assert.equal(track.status, 'Out for delivery');
  assert.equal(track.statusCode, 'OFD');
  assert.equal(track.courier, 'Delhivery');
  assert.equal(track.location, 'Bengaluru');
  assert.equal(track.estimatedDeliveryDate, '2027-01-05T00:00:00.000Z');
  assert.equal(track.trackingUrl, 'https://track.nimbuspost.com/AWB123456');
  assert.equal(track.events.length, 2);
  assert.equal(track.events[0].status, 'Out for delivery');
  assert.equal(track.events[1].status, 'Picked up');
  assert.equal(track.cached, false);
  assert.ok(track.lastSyncedAt);
  const storedTrackingOrder = await Order.findById(trackingOrder._id);
  assert.ok(storedTrackingOrder.tracking.lastSyncedAt instanceof Date);
  assert.equal(storedTrackingOrder.tracking.shipmentStatus, 'Out for delivery');
  assert.equal(storedTrackingOrder.tracking.events.length, 2);
  assert.equal(storedTrackingOrder.tracking.lastLocation, 'Bengaluru');
  assert.equal(countNimbusCalls('GET', '/tracking/AWB123456'), 1);

  const cachedTracking = await api('/api/shipping/track/AWB123456');
  assert.equal(cachedTracking.status, 200, JSON.stringify(cachedTracking.body));
  assert.equal(cachedTracking.body.data.tracking.cached, true);
  assert.equal(cachedTracking.body.data.tracking.status, 'Out for delivery');
  assert.equal(cachedTracking.body.data.tracking.events.length, 2);
  assert.equal(countNimbusCalls('GET', '/tracking/AWB123456'), 1);
  console.log('PASS tracking by AWB normalizes, persists lastSyncedAt, and serves fresh cache');

  const webhookPayload = JSON.stringify({
    event: 'shipment.updated',
    data: {
      awb: 'AWB123456',
      status: 'Delivered',
      location: 'Bengaluru',
      message: 'Delivered to customer',
      scans: [
        {
          status: 'Delivered',
          location: 'Bengaluru',
          message: 'Delivered to customer',
          timestamp: '2027-01-06T09:00:00.000Z',
        },
      ],
    },
  });
  const signWebhook = (payload) =>
    crypto.createHmac('sha256', WEBHOOK_SECRET).update(payload).digest('hex');
  const missingSignatureRes = await originalFetch(`${base}/api/shipping/webhook/nimbuspost`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: webhookPayload,
  });
  assert.equal(missingSignatureRes.status, 400);
  const invalidSignatureRes = await originalFetch(`${base}/api/shipping/webhook/nimbuspost`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-nimbuspost-signature': 'deadbeef',
    },
    body: webhookPayload,
  });
  assert.equal(invalidSignatureRes.status, 400);

  const webhookRes = await originalFetch(`${base}/api/shipping/webhook/nimbuspost`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-nimbuspost-signature': signWebhook(webhookPayload),
    },
    body: webhookPayload,
  });
  const webhookBody = await webhookRes.json();
  assert.equal(webhookRes.status, 200, JSON.stringify(webhookBody));
  assert.equal(webhookBody.data.updated, true);
  assert.equal(webhookBody.data.status, 'Delivered');
  const webhookText = JSON.stringify(webhookBody);
  assert.ok(!webhookText.includes(WEBHOOK_SECRET));
  assert.ok(!webhookText.includes('test-nimbus-secret'));
  assert.ok(!webhookText.includes('test-nimbus-key'));
  const afterWebhookOrder = await Order.findById(trackingOrder._id);
  assert.equal(afterWebhookOrder.tracking.shipmentStatus, 'Delivered');
  assert.ok(afterWebhookOrder.tracking.lastSyncedAt instanceof Date);
  assert.ok(afterWebhookOrder.tracking.lastSyncedAt.getTime() >= storedTrackingOrder.tracking.lastSyncedAt.getTime());
  const cachedAfterWebhook = await api('/api/shipping/track/AWB123456');
  assert.equal(cachedAfterWebhook.status, 200, JSON.stringify(cachedAfterWebhook.body));
  assert.equal(cachedAfterWebhook.body.data.tracking.status, 'Delivered');
  assert.equal(cachedAfterWebhook.body.data.tracking.cached, true);
  assert.equal(countNimbusCalls('GET', '/tracking/AWB123456'), 1);
  console.log('PASS signed NimbusPost webhook updates tracking/lastSyncedAt and rejects bad signatures');

  const unknownTracking = await api('/api/shipping/track/UNKNOWN999');
  assert.equal(unknownTracking.status, 404, JSON.stringify(unknownTracking.body));
  const invalidTracking = await api('/api/shipping/track/AB');
  assert.equal(invalidTracking.status, 422, JSON.stringify(invalidTracking.body));
  console.log('PASS tracking handles unknown and invalid AWBs');

  const codOrder = await createOrder({
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
    discount: 100,
  });
  const codShipment = await api(`/api/admin/orders/${codOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {
      courierId: 'courier-9',
      weightGrams: 700,
      lengthCm: 35,
      widthCm: 25,
      heightCm: 6,
    },
  });
  assert.equal(codShipment.status, 201, JSON.stringify(codShipment.body));
  const codAwb = codShipment.body.data.shipment.awb;
  assert.ok(codAwb);
  assert.equal(codShipment.body.data.shipment.courier, 'Delhivery');
  assert.equal(codShipment.body.data.shipment.labelUrl, `https://labels.test/${codAwb}.pdf`);
  assert.equal(codShipment.body.data.order.tracking.provider, 'NimbusPost');
  assert.equal(codShipment.body.data.order.tracking.awb, codAwb);
  assert.equal(codShipment.body.data.order.tracking.trackingNumber, codAwb);
  assert.equal(codShipment.body.data.order.tracking.courier, 'Delhivery');
  assert.equal(codShipment.body.data.order.tracking.labelUrl, `https://labels.test/${codAwb}.pdf`);
  assert.equal(codShipment.body.data.order.tracking.providerOrderId, 'np-order-1');

  const codCall = nimbusCalls.filter(
    (call) => call.method === 'POST' && call.url.endsWith('/shipments'),
  )[0];
  assert.equal(codCall.body.order_number, codOrder.orderNumber);
  assert.equal(codCall.body.order_type, 'b2c');
  assert.equal(codCall.body.payment_mode, 'cod');
  assert.equal(codCall.body.order_collectable_amount, 1100);
  assert.equal(codOrder.totalAmount, 1100);
  assert.equal(codCall.body.warehouse_id, 'wh-test-1');
  assert.equal(codCall.body.courier_id, 'courier-9');
  assert.equal(codCall.body.shipping_address.name, 'Asha Rao');
  assert.equal(codCall.body.shipping_address.phone, 9876543210);
  assert.equal(codCall.body.shipping_address.pincode, 560001);
  assert.equal(codCall.body.shipping_address.state, 'KA');
  assert.equal(codCall.body.shipping_address.address, '12 MG Road');
  assert.equal(codCall.body.shipping_address.address_opt, 'Near Metro');
  assert.equal(codCall.body.shipping_address.email, 'shipping-customer@test.local');
  assert.deepEqual(codCall.body.items, [
    { name: 'Kanchi Silk Saree', qty: 1, price: 1200, tax_rate: 0, sku: 'SKU-001' },
  ]);
  assert.deepEqual(codCall.body.package, { weight: 0.7, length: 35, width: 25, height: 6 });

  const storedCod = await Order.findById(codOrder._id);
  assert.equal(storedCod.tracking.awb, codAwb);
  assert.equal(storedCod.tracking.courier, 'Delhivery');
  assert.equal(storedCod.tracking.labelUrl, `https://labels.test/${codAwb}.pdf`);
  console.log('PASS COD shipment creation saves AWB, courier and label URL');

  const shipmentCountBeforeDuplicate = nimbusCalls.filter(
    (call) => call.method === 'POST' && call.url.endsWith('/shipments'),
  ).length;
  const duplicate = await api(`/api/admin/orders/${codOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(duplicate.status, 409, JSON.stringify(duplicate.body));
  assert.equal(duplicate.body.code, 'SHIPMENT_EXISTS');
  assert.equal(
    nimbusCalls.filter((call) => call.method === 'POST' && call.url.endsWith('/shipments')).length,
    shipmentCountBeforeDuplicate,
  );
  console.log('PASS duplicate shipment is rejected without calling NimbusPost');

  const beforePaymentGuards = countNimbusCalls('POST', '/shipments');

  const mismatchedOrder = await createOrder({ paymentMethod: 'COD', paymentStatus: 'Pending' });
  await Order.updateOne({ _id: mismatchedOrder._id }, { $set: { totalAmount: 999 } });
  const mismatchedRes = await api(`/api/admin/orders/${mismatchedOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(mismatchedRes.status, 409, JSON.stringify(mismatchedRes.body));
  assert.equal(mismatchedRes.body.code, 'ORDER_TOTAL_MISMATCH');

  const negativeOrder = await createOrder({ paymentMethod: 'COD', paymentStatus: 'Pending' });
  await Order.updateOne({ _id: negativeOrder._id }, { $set: { totalAmount: -1 } });
  const negativeRes = await api(`/api/admin/orders/${negativeOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(negativeRes.status, 422, JSON.stringify(negativeRes.body));
  assert.equal(negativeRes.body.code, 'INVALID_ORDER_AMOUNT');

  const cancelledOrder = await createOrder({
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
    orderStatus: 'Cancelled',
  });
  const cancelledRes = await api(`/api/admin/orders/${cancelledOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(cancelledRes.status, 409, JSON.stringify(cancelledRes.body));
  assert.equal(cancelledRes.body.code, 'ORDER_CANCELLED');

  const refundedOrder = await createOrder({
    paymentMethod: 'Razorpay',
    paymentStatus: 'Refunded',
  });
  const refundedRes = await api(`/api/admin/orders/${refundedOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(refundedRes.status, 409, JSON.stringify(refundedRes.body));
  assert.equal(refundedRes.body.code, 'ORDER_REFUNDED');

  const partialRefundOrder = await createOrder({
    paymentMethod: 'Razorpay',
    paymentStatus: 'Paid',
    refundStatus: 'partial',
    refundedAmount: 200,
  });
  const partialRefundRes = await api(`/api/admin/orders/${partialRefundOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(partialRefundRes.status, 409, JSON.stringify(partialRefundRes.body));
  assert.equal(partialRefundRes.body.code, 'ORDER_PARTIALLY_REFUNDED');

  const badStateOrder = await createOrder({
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
    shippingAddress: {
      fullName: 'Asha Rao',
      phone: '9876543210',
      line1: '12 MG Road',
      line2: '',
      landmark: '',
      city: 'Bengaluru',
      state: 'Atlantis',
      pincode: '560001',
    },
  });
  const badStateRes = await api(`/api/admin/orders/${badStateOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(badStateRes.status, 422, JSON.stringify(badStateRes.body));
  assert.equal(badStateRes.body.errors?.[0]?.field, 'shippingAddress.state');
  assert.equal(countNimbusCalls('POST', '/shipments'), beforePaymentGuards);
  console.log('PASS COD total/refund/cancelled/address guards reject before booking');

  const prepaidOrder = await createOrder({
    paymentMethod: 'Razorpay',
    paymentStatus: 'Paid',
    shippingFee: 79,
  });
  const prepaidShipment = await api(`/api/admin/orders/${prepaidOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(prepaidShipment.status, 201, JSON.stringify(prepaidShipment.body));
  const prepaidCall = nimbusCalls.filter(
    (call) => call.method === 'POST' && call.url.endsWith('/shipments'),
  )[1];
  assert.equal(prepaidCall.body.order_number, prepaidOrder.orderNumber);
  assert.equal(prepaidCall.body.payment_mode, 'prepaid');
  assert.equal(prepaidCall.body.order_collectable_amount, 0);
  assert.equal(prepaidCall.body.courier_id, undefined);
  assert.deepEqual(prepaidCall.body.package, { weight: 0.5, length: 30, width: 25, height: 5 });
  assert.equal(prepaidShipment.body.data.shipment.labelUrl, 'https://labels.test/np-order-2.pdf');
  const storedPrepaid = await Order.findById(prepaidOrder._id);
  assert.equal(storedPrepaid.tracking.labelUrl, 'https://labels.test/np-order-2.pdf');
  const labelCall = nimbusCalls.find(
    (call) => call.method === 'POST' && call.url.endsWith('/shipments/labels'),
  );
  assert.deepEqual(labelCall.body, { ids: ['np-order-2'] });
  console.log('PASS prepaid shipment creation uses prepaid mode, zero collectable amount, and label fallback');

  const stateAliasOrder = await createOrder({
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
    shippingAddress: {
      fullName: 'Asha Rao',
      phone: '9876543210',
      line1: '  12   MG Road ',
      line2: '',
      landmark: '',
      city: ' Bhubaneswar ',
      state: '  orissa ',
      pincode: '751001',
    },
  });
  const stateAliasRes = await api(`/api/admin/orders/${stateAliasOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(stateAliasRes.status, 201, JSON.stringify(stateAliasRes.body));
  const stateAliasCall = nimbusCalls.filter(
    (call) => call.method === 'POST' && call.url.endsWith('/shipments'),
  )[2];
  assert.equal(stateAliasCall.body.shipping_address.state, 'OD');
  assert.equal(stateAliasCall.body.shipping_address.city, 'Bhubaneswar');
  assert.equal(stateAliasCall.body.shipping_address.address, '12 MG Road');
  console.log('PASS state/pincode/address variants normalize before booking');

  const labelRetryOrder = await createOrder({
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
  });
  const shipmentsBeforeLabelFailure = countNimbusCalls('POST', '/shipments');
  labelFailuresRemaining = 2;
  const labelFailureRes = await api(`/api/admin/orders/${labelRetryOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(labelFailureRes.status, 201, JSON.stringify(labelFailureRes.body));
  assert.equal(labelFailureRes.body.data.shipment.labelPending, true);
  assert.equal(labelFailureRes.body.data.shipment.labelRetryable, true);
  assert.equal(labelFailureRes.body.data.shipment.labelUrl, null);
  assert.ok(labelFailureRes.body.data.shipment.labelError);
  assert.ok(labelFailureRes.body.data.order.tracking.awb);
  assert.equal(
    labelFailureRes.body.data.order.tracking.trackingNumber,
    labelFailureRes.body.data.order.tracking.awb,
  );
  assert.ok(labelFailureRes.body.data.order.tracking.courier);
  assert.ok(labelFailureRes.body.data.order.tracking.trackingUrl);
  assert.ok(labelFailureRes.body.data.order.tracking.providerOrderId);
  assert.equal(countNimbusCalls('POST', '/shipments'), shipmentsBeforeLabelFailure + 1);
  const storedLabelFailure = await Order.findById(labelRetryOrder._id);
  assert.equal(storedLabelFailure.tracking.labelPending, true);
  assert.equal(storedLabelFailure.tracking.bookingStatus, 'booked');

  const labelRetryRes = await api(
    `/api/admin/orders/${labelRetryOrder.id}/shipment/label`,
    { method: 'POST', token: adminToken, body: {} },
  );
  assert.equal(labelRetryRes.status, 200, JSON.stringify(labelRetryRes.body));
  assert.equal(labelRetryRes.body.data.shipment.labelPending, false);
  assert.equal(
    labelRetryRes.body.data.shipment.labelUrl,
    `https://labels.test/${storedLabelFailure.tracking.providerOrderId}.pdf`,
  );
  assert.equal(labelRetryRes.body.data.order.tracking.labelUrl, labelRetryRes.body.data.shipment.labelUrl);
  assert.equal(countNimbusCalls('POST', '/shipments'), shipmentsBeforeLabelFailure + 1);
  const storedLabelRetried = await Order.findById(labelRetryOrder._id);
  assert.equal(storedLabelRetried.tracking.labelPending, false);
  assert.equal(storedLabelRetried.tracking.bookingStatus, 'booked');
  console.log('PASS label failure after booking persists booking and retries label without re-booking');

  const concurrentOrder = await createOrder({
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
  });
  const shipmentsBeforeConcurrent = countNimbusCalls('POST', '/shipments');
  let releaseShipment;
  const releasePromise = new Promise((resolve) => {
    releaseShipment = resolve;
  });
  let markStarted;
  const startedPromise = new Promise((resolve) => {
    markStarted = resolve;
  });
  holdShipments = {
    onStarted: () => markStarted(),
    releasePromise,
  };
  const firstConcurrentPromise = api(`/api/admin/orders/${concurrentOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  await startedPromise;
  const secondConcurrent = await api(`/api/admin/orders/${concurrentOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  releaseShipment();
  const firstConcurrent = await firstConcurrentPromise;
  assert.equal(secondConcurrent.status, 409, JSON.stringify(secondConcurrent.body));
  assert.equal(secondConcurrent.body.code, 'SHIPMENT_IN_PROGRESS');
  assert.equal(firstConcurrent.status, 201, JSON.stringify(firstConcurrent.body));
  assert.equal(countNimbusCalls('POST', '/shipments'), shipmentsBeforeConcurrent + 1);
  const storedConcurrent = await Order.findById(concurrentOrder._id);
  assert.equal(
    storedConcurrent.tracking.awb,
    firstConcurrent.body.data.shipment.awb,
  );
  assert.equal(storedConcurrent.tracking.bookingStatus, 'booked');
  assert.ok(!storedConcurrent.tracking.bookingLockedAt);
  console.log('PASS concurrent double-tap shipment creation is rejected with one provider booking');

  const adminShippingStatus = await api('/api/admin/shipping/status', { token: adminToken });
  assert.equal(adminShippingStatus.status, 200, JSON.stringify(adminShippingStatus.body));
  assert.equal(adminShippingStatus.body.data.configured, true);
  const publicResponses = JSON.stringify([
    health.body,
    serviceability.body,
    tracking.body,
    codShipment.body,
    adminShippingStatus.body,
  ]);
  assert.ok(!publicResponses.includes('test-nimbus-key'));
  assert.ok(!publicResponses.includes('test-nimbus-secret'));
  console.log('PASS API responses never expose NimbusPost secrets');

  const unpaidOrder = await createOrder({ paymentMethod: 'Razorpay', paymentStatus: 'Pending' });
  const unpaidShipment = await api(`/api/admin/orders/${unpaidOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(unpaidShipment.status, 409, JSON.stringify(unpaidShipment.body));
  assert.equal(unpaidShipment.body.code, 'PAYMENT_PENDING');
  console.log('PASS unpaid online order cannot be shipped');

  const forbidden = await api(`/api/admin/orders/${unpaidOrder.id}/shipment`, {
    method: 'POST',
    token: customerToken,
    body: {},
  });
  assert.equal(forbidden.status, 403, JSON.stringify(forbidden.body));

  const invalidWeight = await api(`/api/admin/orders/${unpaidOrder.id}/shipment`, {
    method: 'POST',
    token: adminToken,
    body: { weightGrams: 0 },
  });
  assert.equal(invalidWeight.status, 422, JSON.stringify(invalidWeight.body));
  console.log('PASS shipment route enforces admin access and parcel validation');

  const productionEnv = {
    ...process.env,
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/brundavan',
    JWT_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
    RAZORPAY_KEY_ID: 'rzp_test_dummy',
    RAZORPAY_KEY_SECRET: 'dummy-razorpay-secret',
    RAZORPAY_WEBHOOK_SECRET: 'dummy-razorpay-webhook-secret',
    IMAGE_STORAGE: 'cloudinary',
    CLOUDINARY_CLOUD_NAME: 'dummy',
    CLOUDINARY_API_KEY: 'dummy',
    CLOUDINARY_API_SECRET: 'dummy-cloudinary-secret',
    OTP_PROVIDER: 'msg91',
    DEV_MOCK_OTP: 'false',
    MSG91_AUTH_KEY: 'dummy',
    MSG91_TEMPLATE_ID: 'dummy',
    NIMBUSPOST_API_KEY: 'dummy-nimbus-key',
    NIMBUSPOST_API_SECRET: 'dummy-nimbus-secret',
    NIMBUSPOST_WAREHOUSE_NAME: 'brundavan fashions',
    NIMBUSPOST_WEBHOOK_SECRET: '',
    CORS_ORIGINS: '',
    CORS_ORIGIN: 'https://brundavanfashions.in/',
  };
  const missingShippingSecret = spawnSync(
    process.execPath,
    ['-e', "import('./src/config/env.js')"],
    { cwd: backendDir, env: productionEnv, encoding: 'utf8' },
  );
  assert.notEqual(missingShippingSecret.status, 0);
  assert.ok(
    `${missingShippingSecret.stdout}\n${missingShippingSecret.stderr}`.includes(
      'NIMBUSPOST_WEBHOOK_SECRET is required in production',
    ),
  );
  productionEnv.NIMBUSPOST_WEBHOOK_SECRET = 'prod-webhook-secret';
  const productionConfig = spawnSync(
    process.execPath,
    [
      '-e',
      "import('./src/config/env.js').then(({ default: c }) => console.log(JSON.stringify({ cors: c.corsOrigins, cache: c.nimbuspost.trackingCacheMinutes, webhook: Boolean(c.nimbuspost.webhookSecret) })))",
    ],
    { cwd: backendDir, env: productionEnv, encoding: 'utf8' },
  );
  assert.equal(productionConfig.status, 0, productionConfig.stderr);
  assert.deepEqual(JSON.parse(productionConfig.stdout.trim()), {
    cors: ['https://brundavanfashions.in'],
    cache: 5,
    webhook: true,
  });
  console.log('PASS production config requires NimbusPost webhook secret and accepts CORS_ORIGIN alias');
} finally {
  globalThis.fetch = originalFetch;
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  if (disconnectDB) {
    await disconnectDB().catch(() => {});
  }
  if (replSet) {
    await replSet.stop().catch(() => {});
  }
}
