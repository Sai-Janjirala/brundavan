import {
  getRegisteredWarehouse,
  isNimbusPostConfigured,
} from '../src/config/nimbuspost.js';
import config from '../src/config/env.js';
import {
  getServiceability,
  resolveShipmentCourierForOrder,
} from '../src/services/shipping.service.js';

const API_BASE = (process.env.VERIFY_API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const DESTINATION_PINCODE = process.env.VERIFY_DESTINATION_PINCODE || '500081';
const PICKUP_PINCODE = config.nimbuspost.pickupPincode || '';

function normalize(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function isEkart(courier) {
  return ['courierName', 'courierCode', 'courierId'].some((field) =>
    normalize(courier?.[field]).includes('ekart'),
  );
}

function summarizeCourier(courier) {
  return {
    courierId: courier.courierId,
    courierCode: courier.courierCode || '',
    courierName: courier.courierName,
    totalCharge: courier.totalCharge,
    estimatedDays: courier.estimatedDays,
    estimatedDeliveryDate: courier.estimatedDeliveryDate,
    preferred: Boolean(courier.preferred),
  };
}

async function fetchJson(path) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: 'application/json' },
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body };
}

async function main() {
  console.log('=== NimbusPost verification (read-only + dry run) ===');
  console.log(
    JSON.stringify(
      {
        configured: isNimbusPostConfigured(),
        baseUrl: config.nimbuspost.baseUrl,
        warehouseName: config.nimbuspost.warehouseName,
        configuredPickupPincode: PICKUP_PINCODE || null,
        blockedCouriers: config.nimbuspost.blockedCouriers,
        preferredCouriers: config.nimbuspost.preferredCouriers,
        destinationPincode: DESTINATION_PINCODE,
        apiBase: API_BASE,
      },
      null,
      2,
    ),
  );

  if (!isNimbusPostConfigured()) {
    throw new Error(
      'NimbusPost is not configured. Set NIMBUSPOST_API_KEY and NIMBUSPOST_API_SECRET.',
    );
  }

  const warehouse = await getRegisteredWarehouse({ force: true });
  console.log('AUTH_OK', JSON.stringify({
    check: 'GET /warehouses with NIMBUSPOST_API_KEY + NIMBUSPOST_API_SECRET',
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    warehousePincode: warehouse.pincode,
    effectivePickupPincode: PICKUP_PINCODE || warehouse.pincode,
  }));

  const health = await fetchJson('/api/health');
  if (health.status !== 200 || health.body?.data?.db !== 'connected') {
    throw new Error(`Backend health check failed: HTTP ${health.status} ${JSON.stringify(health.body)}`);
  }
  console.log('BACKEND_HEALTH_OK', JSON.stringify({
    status: health.status,
    db: health.body.data.db,
    shipping: health.body.data.shipping,
  }));

  const query = new URLSearchParams({
    pincode: DESTINATION_PINCODE,
    weightGrams: '500',
    lengthCm: '30',
    widthCm: '25',
    heightCm: '5',
    paymentMethod: 'prepaid',
    orderAmount: '1499',
  });
  const serviceability = await fetchJson(`/api/shipping/serviceability?${query.toString()}`);
  if (serviceability.status !== 200) {
    throw new Error(
      `Serviceability check failed: HTTP ${serviceability.status} ${JSON.stringify(serviceability.body)}`,
    );
  }
  const data = serviceability.body?.data || {};
  const httpCouriers = Array.isArray(data.couriers) ? data.couriers : [];
  const httpHasEkart = httpCouriers.some(isEkart);
  const httpHasAlternative = httpCouriers.some((courier) => !isEkart(courier));
  console.log('SERVICEABILITY_READ_ONLY', JSON.stringify({
    endpoint: `${API_BASE}/api/shipping/serviceability`,
    httpStatus: serviceability.status,
    message: serviceability.body?.message,
    serviceable: data.serviceable,
    pickupOriginPincode: data.originPincode,
    destinationPincode: data.pincode,
    paymentMethod: data.paymentMethod,
    selectedCourier: data.selectedCourier ? summarizeCourier(data.selectedCourier) : null,
    courierCount: httpCouriers.length,
    couriers: httpCouriers.map(summarizeCourier),
    unavailableCount: data.unavailableCount,
    blockedCouriers: data.blockedCouriers,
    blockedCourierCount: data.blockedCourierCount,
    ekartExcluded: !httpHasEkart,
    alternativeCourierReturned: httpHasAlternative,
  }, null, 2));

  if (httpHasEkart) {
    throw new Error('Ekart was returned by the serviceability endpoint.');
  }
  if (!httpHasAlternative || !data.selectedCourier) {
    throw new Error('No alternative non-blocked courier was returned by the serviceability endpoint.');
  }

  // Compute a second read-only view through the same service helper used by booking.
  const directServiceability = await getServiceability({
    pincode: DESTINATION_PINCODE,
    weightGrams: 500,
    lengthCm: 30,
    widthCm: 25,
    heightCm: 5,
    paymentMethod: 'prepaid',
    orderAmount: 1499,
  });
  if (!directServiceability.selectedCourier || directServiceability.couriers.some(isEkart)) {
    throw new Error('Direct serviceability check failed courier blocklist/selection assertions.');
  }

  console.log('=== TEST ORDER CHECK: DRY RUN ONLY ===');
  console.log('No NimbusPost POST /shipments request is sent and no live courier pickup is booked.');
  const testOrder = {
    orderNumber: `TEST-DRYRUN-${Date.now()}`,
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
    totalAmount: 1499,
    subtotal: 1499,
    shippingFee: 0,
    codFee: 0,
    discount: 0,
    customer: { email: 'test-dryrun@example.invalid' },
    items: [
      {
        name: 'TEST DRY RUN ONLY - Kanchi Silk Saree',
        quantity: 1,
        price: 1499,
        sku: 'TEST-DRYRUN-SKU',
      },
    ],
    shippingAddress: {
      fullName: 'Test Customer (DRY RUN - NOT A REAL ORDER)',
      phone: '9876543210',
      line1: 'Test Address, Dry Run Only',
      line2: '',
      landmark: '',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: DESTINATION_PINCODE,
    },
  };
  const selection = await resolveShipmentCourierForOrder(testOrder, {
    weightGrams: 500,
    lengthCm: 30,
    widthCm: 25,
    heightCm: 5,
  });
  const selected = selection.selectedCourier;
  if (!selected) {
    throw new Error('Dry-run test order did not produce a selected courier.');
  }
  if (isEkart(selected)) {
    throw new Error('Dry-run test order selected a blocked Ekart courier.');
  }
  const dryRunCouriers = selection.couriers || [];
  if (dryRunCouriers.some(isEkart)) {
    throw new Error('Dry-run test order courier list still contains Ekart.');
  }
  console.log('TEST_ORDER_DRY_RUN', JSON.stringify({
    label: 'TEST ORDER DRY RUN - NOT BOOKED WITH NIMBUSPOST',
    orderNumber: testOrder.orderNumber,
    pickupOriginPincode: selection.originPincode,
    destinationPincode: selection.pincode,
    paymentMode: selection.paymentMethod,
    orderAmount: selection.orderAmount,
    selectedCourier: summarizeCourier(selected),
    courierCount: dryRunCouriers.length,
    couriers: dryRunCouriers.map(summarizeCourier),
    blockedCouriers: selection.blockedCouriers,
    ekartExcluded: !dryRunCouriers.some(isEkart),
    alternativeCourierReturned: dryRunCouriers.some((courier) => !isEkart(courier)),
    providerBookingCalled: false,
    pickupBooked: false,
  }, null, 2));

  console.log('VERIFICATION_PASS', JSON.stringify({
    auth: true,
    ekartExcluded: true,
    alternativeCourierSelected: selected.courierName,
    selectedCourierId: selected.courierId,
    liveShipmentCreated: false,
  }));
}

main().catch((error) => {
  console.error('VERIFICATION_FAILED', JSON.stringify({
    message: error?.message || String(error),
    code: error?.code || null,
    statusCode: error?.statusCode || null,
    errors: error?.errors || null,
  }, null, 2));
  process.exitCode = 1;
});
