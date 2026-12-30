# Brundavan Fashions

Production-ready e-commerce platform for **Brundavan Fashions**, a handpicked saree boutique in Hanamkonda, Warangal, Telangana. The repository contains a customer storefront, three-method authentication, a COD/Razorpay checkout with transactional stock control, and a full self-service admin dashboard.

- **Storefront:** home, catalog with search/filters/sort, product details, cart, checkout, account/addresses, order history and order detail.
- **Authentication:** email + password, Google Sign-In, and phone OTP (MSG91, Twilio, or local mock).
- **Payments:** Cash on Delivery and Razorpay checkout with server-side signature verification and idempotency.
- **Admin dashboard:** `/admin` with analytics, products, categories, orders, stock adjustments, and inventory audit logs.
- **Stock integrity:** MongoDB transactions for order placement/cancellation plus an append-only inventory log.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript 7, Tailwind CSS v4, React Router 7, Recharts, Lucide, `@react-oauth/google` |
| Backend | Node.js 20.19+, Express 4, Mongoose 9, JWT, bcryptjs, express-validator, Helmet, express-rate-limit |
| Database | MongoDB Atlas (replica set; required for transactions) |
| Integrations | Razorpay, Google Identity Services, MSG91 or Twilio OTP, Cloudinary |
| Deployment | Netlify (`frontend/`) + Render (`backend/`, configured by `render.yaml`) |

## Repository Structure

```
brundavan/
├── backend/                 # Express + MongoDB API
│   ├── src/
│   │   ├── config/          # env, db, cloudinary, razorpay, google
│   │   ├── controllers/     # request handlers
│   │   ├── middleware/      # auth, admin, validation, upload, rate limits, errors
│   │   ├── models/          # User, Category, Product, Order, OtpToken, InventoryLog
│   │   ├── providers/otp/   # mock, MSG91, Twilio SMS adapters
│   │   ├── routes/          # /api route modules
│   │   ├── services/        # business logic, stock, payments, analytics, storage
│   │   ├── seed/            # admin/category/demo-product seeding
│   │   └── validators/      # express-validator chains
│   ├── tests/               # API E2E, admin contract, and webhook contract suites
│   ├── .env.example
│   └── package.json
├── frontend/                # React storefront + admin dashboard
│   ├── src/
│   │   ├── components/      # common, catalog, checkout, auth, orders, admin
│   │   ├── context/         # Auth, Cart, Toast, AuthModal
│   │   ├── pages/           # storefront and admin pages
│   │   ├── services/        # typed API clients
│   │   └── lib/             # config, api client, formatting, validation, Razorpay
│   ├── .env.example
│   ├── netlify.toml         # Netlify build + SPA rewrites for BrowserRouter
│   └── package.json
├── render.yaml              # Render Blueprint for the backend service
└── README.md
```

All application code, dependencies, and environment templates live under `backend/` and `frontend/`. The repository root contains only this `README.md`, `.gitignore`, and `render.yaml`.

## Prerequisites

- Node.js **20.19 or newer** and npm (Node 22 LTS recommended)
- A MongoDB **replica set**. MongoDB Atlas (even the free M0 tier) is recommended and is the simplest option. A standalone local `mongod` cannot run multi-document transactions, so order placement/stock deduction will fail against it.
- Optional for full local parity: Razorpay test keys, Google OAuth client ID, Cloudinary account, MSG91/Twilio credentials. All are optional in development.

## Local Development

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Minimum values to edit in `backend/.env`:

```dotenv
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/brundavan?retryWrites=true&w=majority
MONGODB_DB_NAME=brundavan
JWT_SECRET=<at-least-32-random-characters>
ADMIN_NAME=Brundavan Admin
ADMIN_EMAIL=admin@brundavanfashions.in
ADMIN_PHONE=9876543210
ADMIN_PASSWORD=ChangeMe@123
```

Defaults in `.env.example` already give a working local setup:

- `NODE_ENV=development`, `PORT=5000`, `CORS_ORIGINS=http://localhost:5173`
- `OTP_PROVIDER=mock`, `DEV_MOCK_OTP=true` — the API returns `devOtp` for local testing and logs it to the console
- `IMAGE_STORAGE=mock` — uploads return branded placeholder URLs without Cloudinary
- Razorpay is disabled when keys are blank; COD still works

Seed the admin account and default categories (Silk, Cotton, Pochampally, Gadwal, Designer) into a **local/temporary** database, then start the API:

```bash
npm run seed -- --confirm-seed
npm run dev
```

Seeding is refused by default. It requires the explicit `--confirm-seed` flag, a non-production runtime (`NODE_ENV` not `production`, not Render), and a local MongoDB URI. For an explicit non-production staging database only, additionally set `SEED_ALLOW_REMOTE_DB=true`. Never run seed against production Atlas; manage admin roles with `ADMIN_EMAILS` or `PATCH /api/admin/users/:id/role`.

To also create demo products on the first seed:

```bash
# macOS/Linux
SEED_DEMO_DATA=true npm run seed -- --confirm-seed

# Windows PowerShell
$env:SEED_DEMO_DATA="true"; npm run seed -- --confirm-seed
```

Seeding notes:

- Seed is create-only and never overwrites an existing admin account/password or existing catalog documents.
- Default categories are created only when the categories collection is empty.
- Demo products are created only when `SEED_DEMO_DATA=true` and their demo SKUs do not already exist.
- Startup (`npm start` / Render) never seeds, cleans up, or deletes collections.
- Admin product/category delete endpoints soft-hide (`isActive: false`) and retain Atlas documents, order references, and Cloudinary media.
- Back up products read-only before any migration/deploy review: `npm run db:export-products` writes a timestamped JSON file to the gitignored `backups/` folder (or `--out <dir>` / `EXPORT_DIR`). No secrets or customer data are included.
- The API is at `http://localhost:5000/api`; health check: `http://localhost:5000/api/health`.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. The defaults in `frontend/.env.example` point at `http://localhost:5000/api` and show the Google button only when `VITE_GOOGLE_CLIENT_ID` is set. With `OTP_PROVIDER=mock`, use the `devOtp` code returned by the API (or printed in the backend console) for phone sign-in.

Admin dashboard: open `http://localhost:5173/admin` and sign in with the seeded admin email and password. Change the default password before production.

## Environment Reference

### Backend (`backend/.env`)

Full annotations live in [`backend/.env.example`](backend/.env.example). Key variables:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development` or `production`. Production enables strict config validation. |
| `PORT` | API port (default `5000`; Render uses `10000`). |
| `TRUST_PROXY` | Set `true` behind Render/any reverse proxy so rate limits and IPs are correct. |
| `CORS_ORIGINS` | Comma-separated allowed browser origins, no trailing slash (for example `https://brundavan.netlify.app,https://brundavanfashions.in,https://www.brundavanfashions.in`). Required in production; `CORS_ORIGIN` is accepted as an alias. |
| `MONGODB_URI`, `MONGODB_DB_NAME` | Atlas connection string and optional database name override. |
| `JWT_SECRET` | At least 32 characters. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN`, `COOKIE_NAME`, `COOKIE_SAME_SITE`, `COOKIE_SECURE`, `COOKIE_MAX_AGE_DAYS` | Session/cookie settings. Cross-site Netlify → Render needs `COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true`. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD`, `SEED_DEMO_DATA` | Seeding configuration. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Required in production. Test keys work locally. |
| `RAZORPAY_WEBHOOK_SECRET` | Required in production. Verifies `X-Razorpay-Signature` on `POST /api/payments/webhook`; copy the secret from the Razorpay Dashboard webhook configuration. |
| `NIMBUSPOST_API_KEY`, `NIMBUSPOST_API_SECRET` | Required in production. NimbusPost Dashboard API credentials, sent server-side as `x-api-key` / `x-api-secret`. Never expose these to the frontend. Leave both blank to disable shipping endpoints in development. |
| `NIMBUSPOST_WAREHOUSE_NAME` | Required in production. Exact name of the registered warehouse (NimbusPost → Warehouses). Warehouse ID is resolved automatically via `GET /warehouses`. |
| `NIMBUSPOST_PICKUP_PINCODE` | Optional origin pincode for rate lookups. Falls back to the registered warehouse pincode (`506002` for `brundavan fashions`). |
| `NIMBUSPOST_BASE_URL`, `NIMBUSPOST_DEFAULT_*` | Optional API base URL (default `https://api-v2.nimbuspost.com/v2`) and default parcel weight/dimensions used when not specified on a request. |
| `NIMBUSPOST_TRACKING_CACHE_MINUTES` | Optional freshness window for saved tracking status (default `5`; `0` disables cached tracking responses). |
| `NIMBUSPOST_WEBHOOK_SECRET` | Required in production. HMAC-SHA256 secret for `POST /api/shipping/webhook/nimbuspost`, sent as `x-nimbuspost-signature`. Endpoint returns 503 when unset in development. |
| `GOOGLE_CLIENT_ID` | Google OAuth Web Client ID; must match the frontend value. Leave blank to disable Google sign-in. |
| `IMAGE_STORAGE` | `mock` (development placeholders) or `cloudinary`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | Required when `IMAGE_STORAGE=cloudinary`. `CLOUDINARY_FOLDER` is the base folder (default `brundavan`); uploads go to `<folder>/products` and `<folder>/categories`. |
| `OTP_PROVIDER`, `DEV_MOCK_OTP` | `mock`, `msg91`, `twilio`, or `none`. `none` disables phone OTP sign-in (email/password and Google still work) and needs no SMS keys. Production rejects `mock` and `DEV_MOCK_OTP=true`. |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_SENDER_ID` | Required only when `OTP_PROVIDER=msg91`. Get the Auth Key from the MSG91 panel (**Authkey** in the top row or username menu → Create New) and the Template ID from **SMS → Templates** (or **OTP → Templates**), using an OTP template with the `OTP` variable (`##OTP##`). Indian SMS also requires a DLT-approved sender ID and template mapped in MSG91. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` / `TWILIO_MESSAGING_SERVICE_SID` | Required when `OTP_PROVIDER=twilio`. |
| `OTP_TTL_MINUTES`, `OTP_LENGTH`, `OTP_MAX_VERIFY_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_SENDS_PER_WINDOW`, `OTP_SEND_WINDOW_MINUTES`, `OTP_HASH_SECRET` | OTP lifetime, hashing, and abuse controls. |
| `SHIPPING_FEE`, `FREE_SHIPPING_THRESHOLD`, `COD_FEE` | Storefront totals in INR (defaults: 79, 1999, 0). |
| `DEFAULT_LOW_STOCK_THRESHOLD`, `MAX_QTY_PER_ITEM`, `MAX_UPLOAD_SIZE_MB` | Inventory and upload limits (defaults: 5, 10, 5 MB). |
| `RATE_LIMIT_*`, `AUTH_RATE_LIMIT_MAX`, `OTP_*_RATE_LIMIT_MAX`, `PAYMENT_RATE_LIMIT_MAX` | Per-IP request limits. |

Production startup fails fast if required values are missing or insecure: `MONGODB_URI`, `JWT_SECRET` (< 32 chars), `CORS_ORIGINS`, Razorpay keys and webhook secret, NimbusPost API key/secret, warehouse name and webhook secret, a real OTP provider (unless `OTP_PROVIDER=none`), Cloudinary keys when selected, or `DEV_MOCK_OTP=true`.

### Frontend (`frontend/.env`)

See [`frontend/.env.example`](frontend/.env.example). Vite variables are embedded at build time; redeploy after changing them.

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Backend API base including `/api`, no trailing slash. |
| `VITE_BRAND_NAME`, `VITE_WHATSAPP_NUMBER`, `VITE_STORE_PHONE`, `VITE_STORE_EMAIL`, `VITE_STORE_ADDRESS` | Brand and contact details. WhatsApp number uses international format without `+` or spaces. |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Web Client ID. Leave empty to hide the Google button. |
| `VITE_RAZORPAY_KEY_ID` | Public Razorpay Key ID. Checkout always prefers live config from `GET /api/payments/config`; never put the Key Secret in frontend env. |

## Admin Dashboard

Routes under `/admin` (lazy-loaded and code-split; Recharts is only loaded for the dashboard):

- `/admin` — analytics: revenue/order overview, status breakdown, payment-method split, daily sales, category and top-product performance, low-stock list, recent orders.
- `/admin/products` — search/filter/paginate products, create/edit/delete, upload up to 8 images, set cover image, sale window, blouse-piece details, featured/tags, and low-stock threshold.
- `/admin/categories` — create/edit/delete categories, upload/clear category images, active/order controls.
- `/admin/orders` — search/filter by status, payment status, payment method, and date range; open order detail to update status, add tracking, add notes, and cancel where allowed.
- `/admin/inventory` — filterable inventory audit log (`restock`, `manual_adjustment`, `order_placed`, `order_cancelled`, `order_returned`, `order_payment_failed`).

Stock is managed through `PATCH /api/admin/products/:id/stock` using `restock`, `adjust`, or `set` operations; every change writes an inventory log. Products can be created with initial stock, but stock cannot be edited through the normal product update endpoint.

## Business Rules

- Amounts are stored in whole INR rupees; Razorpay orders are created in paise.
- Shipping: `SHIPPING_FEE` (default 79) applies below `FREE_SHIPPING_THRESHOLD` (default 1999); `COD_FEE` defaults to 0. The frontend reads these from `GET /api/payments/config`. NimbusPost is used for courier serviceability/rates, admin shipment booking, and AWB tracking; the NimbusPost API key/secret stay on the backend only.
- Admin shipment booking (`POST /api/admin/orders/:id/shipment`) supports prepaid and COD orders, resolves the configured warehouse with a 5-minute cache that never stores failed lookups, saves AWB/tracking number, courier, tracking URL, and NimbusPost order ID on `order.tracking` **before** fetching the label, and rejects cancelled/delivered orders, unpaid online orders, failed/refunded/partially refunded payments, orders that already have a shipment (`409 SHIPMENT_EXISTS`), and concurrent double-taps (`409 SHIPMENT_IN_PROGRESS`). If label download fails after booking, the booking remains saved with `labelPending: true`; retry with `POST /api/admin/orders/:id/shipment/label` without re-booking. Prepaid shipments always send `order_collectable_amount: 0`; COD shipments send the validated payable total after discounts. It does not auto-advance order status.
- Tracking (`GET /api/shipping/track/:awb`) saves normalized status/events and `order.tracking.lastSyncedAt`, serves cached tracking within `NIMBUSPOST_TRACKING_CACHE_MINUTES`, and `POST /api/shipping/webhook/nimbuspost` updates saved tracking after HMAC signature verification.
- COD orders reserve/deduct stock atomically when placed. Razorpay orders deduct stock only after browser verification (`POST /api/payments/verify`) or a verified webhook (`POST /api/payments/webhook`) settles payment; both paths are idempotent and write stock audit logs inside MongoDB transactions.
- Order statuses: `Placed → Packed → Shipped → Delivered`, or `Cancelled` per allowed transitions. Payment statuses: `Pending`, `Paid`, `Failed`, `Refunded`. Cancelling restores stock when it was reserved; cancelling a paid order marks payment `Refunded` (staff must process the actual Razorpay refund in the Razorpay dashboard or arrange a COD refund). COD `Delivered` marks payment `Paid`.
- If a Razorpay payment is verified or captured after its order was cancelled or while stock is unavailable, the API attempts an automatic Razorpay refund. If the gateway refund succeeds, the order is marked `Refunded`; if the gateway refund fails, the order is kept `Paid` with a manual refund-pending note. An extra payment captured on an already-paid order is also auto-refunded without touching stock.
- Razorpay webhooks verify the HMAC signature over the raw request body, validate order/amount/currency, and acknowledge unsupported or duplicate events with `200` to prevent retry storms.
- Razorpay orders that are still unpaid cannot be marked `Packed`, `Shipped`, or `Delivered`. Unpaid Razorpay orders have no stock reserved.
- Free-text admin search is regex-escaped; request bodies are stripped of `$`/dotted keys and prototype-pollution keys; all write endpoints are validated with `express-validator`.
- Global, auth, OTP-send, OTP-verify, and order/payment rate limits are enabled by default.

## API Overview

Base path: `/api`. Responses use `{ success, message, data }`; errors use `{ success: false, message, errors?, code? }` with `422` validation errors shaped as `errors: [{ field, message }]`. Protected endpoints accept `Authorization: Bearer <token>` (the API also sets an httpOnly `bf_token` cookie). Admin endpoints require an authenticated user with role `admin`.

| Area | Endpoints |
| --- | --- |
| Health | `GET /api/health` (also `GET /health`) |
| Auth | `POST /api/auth/register`, `POST /login`, `POST /google`, `POST /otp/send`, `POST /otp/verify`, `POST /logout`, `GET /me` |
| Catalog | `GET /api/categories`, `GET /api/categories/:slug`, `GET /api/products`, `GET /api/products/:slug` |
| Account | `GET/POST /api/users/addresses`, `PUT/DELETE /api/users/addresses/:addressId` |
| Orders | `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel` |
| Payments | `GET /api/payments/config`, `POST /api/payments/verify` (protected), `POST /api/payments/webhook` (Razorpay signature-verified, no bearer auth) |
| Shipping | `GET /api/shipping/serviceability` / `GET /api/shipping/rates` (query `pincode`, optional `weightGrams`, `lengthCm`, `widthCm`, `heightCm`, `paymentMethod=prepaid|cod`, `orderAmount`), `GET /api/shipping/track/:awb`, `POST /api/shipping/webhook/nimbuspost` (HMAC signature-verified) |
| Admin | `GET /api/admin/stats`, `POST /api/admin/uploads`, `/api/admin/categories` CRUD, `/api/admin/products` CRUD + `PATCH /:id/stock`, `/api/admin/orders` list/detail + `PATCH /:id/status` + `POST /:id/shipment` + `POST /:id/shipment/label`, `GET /api/admin/shipping/status`, `GET /api/admin/inventory-logs` |

Checkout flow: create order via `POST /api/orders` (body includes `items`, `shippingAddress`, `paymentMethod`, optional `customerNote`, optional `idempotencyKey`). For Razorpay, open Razorpay Checkout with the returned payment payload, then submit the result to `POST /api/payments/verify`. The Razorpay webhook (`payment.captured` / `order.paid`) settles the order server-side if the browser closes before verification; whichever path runs first wins and the other is a no-op. For COD the order is confirmed immediately.

## Production Deployment

### Backend on Render

The repository includes a Render Blueprint at [`render.yaml`](render.yaml) that provisions a Node web service named `brundavan-api` from `rootDir: backend` with build `npm ci --omit=dev`, start `npm start`, and health check `/api/health`.

1. Create a MongoDB Atlas cluster, database user, and network access rule for Render (or Atlas's Render integration / static outbound IPs).
2. In Render, choose **New → Blueprint**, select this repository, and apply `render.yaml`.
3. Fill in every `sync: false` variable in the Render dashboard:
   - `MONGODB_URI`, `CORS_ORIGINS` (for example `https://brundavan.netlify.app,https://brundavanfashions.in,https://www.brundavanfashions.in`, no trailing slash)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `NIMBUSPOST_API_KEY`, `NIMBUSPOST_API_SECRET`, `NIMBUSPOST_PICKUP_PINCODE` (`506002` or leave blank to use the warehouse pincode), `NIMBUSPOST_WEBHOOK_SECRET` (required in production for the signed tracking webhook). `NIMBUSPOST_WAREHOUSE_NAME` is already set to `brundavan fashions` in `render.yaml`.
   - `GOOGLE_CLIENT_ID` (optional)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` (strong password; `ADMIN_NAME` defaults to `Brundavan Admin`)
   - Phone OTP is disabled by default in `render.yaml` (`OTP_PROVIDER=none`), so no MSG91 keys are needed. To enable phone OTP, set `OTP_PROVIDER=msg91` and add `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID` (OTP template containing `##OTP##` / the `OTP` variable), optionally changing `MSG91_SENDER_ID`.
4. `render.yaml` already sets `NODE_ENV=production`, `PORT=10000`, `TRUST_PROXY=true`, `COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true`, `IMAGE_STORAGE=cloudinary`, `OTP_PROVIDER=none`, `DEV_MOCK_OTP=false`, and `CLOUDINARY_FOLDER=brundavan`. If you prefer Twilio for phone OTP, change `OTP_PROVIDER` to `twilio` and add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER` or `TWILIO_MESSAGING_SERVICE_SID`.
5. Render generates `JWT_SECRET` automatically; copy it only into secure storage if you need to share sessions across services.
6. Never run seed against production. `npm start` and Render startup are zero-seed/zero-cleanup; provision admins with `ADMIN_EMAILS` or the admin user role endpoint, and export a read-only product backup (`npm run db:export-products`) before any migration. See [`HANDOVER_DEPLOY_CHECKLIST.md`](HANDOVER_DEPLOY_CHECKLIST.md).
7. Deploy and confirm `https://<service>.onrender.com/api/health` returns `200` with `db: "connected"`.
8. In the Razorpay Dashboard, add a webhook pointing to `https://<service>.onrender.com/api/payments/webhook`, subscribe to `payment.captured` and `order.paid`, and set the same signing secret as `RAZORPAY_WEBHOOK_SECRET` in Render. Ensure automatic payment capture is enabled in Razorpay (the endpoint handles captured payments, not `payment.authorized`).
9. In the NimbusPost Dashboard, add a tracking webhook pointing to `https://<service>.onrender.com/api/shipping/webhook/nimbuspost` with the `x-nimbuspost-signature` header carrying the same signing secret as `NIMBUSPOST_WEBHOOK_SECRET` in Render.

Manual Render setup without the Blueprint uses the same root directory, build (`npm ci --omit=dev`), start (`npm start`), health path (`/api/health`), and environment variables.

Render's free plan spins down after inactivity, which adds a cold-start delay on the first API request; use a paid instance for a customer-facing launch.

### Frontend on Netlify

1. In Netlify, import this repository and set **Base directory** to `frontend` (the root `netlify.toml` also points to `frontend` for monorepo builds).
2. Build command `npm run build`, publish directory `dist`. [`frontend/netlify.toml`](frontend/netlify.toml) redirects all paths to `/index.html` so React Router deep links work on refresh.
3. Add environment variables for the Production deploy (and Preview if desired):
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api` (production builds fail fast if this is missing)
   - `VITE_BRAND_NAME`, `VITE_WHATSAPP_NUMBER`, `VITE_STORE_PHONE`, `VITE_STORE_EMAIL`, `VITE_STORE_ADDRESS`
   - `VITE_GOOGLE_CLIENT_ID` (same Web Client ID as backend, optional)
   - `VITE_RAZORPAY_KEY_ID` (public Key ID; live config is still read from the API)
4. Add the Netlify site URL, GoDaddy custom domain, and `www` variant to:
   - Backend `CORS_ORIGINS` (comma-separated, exact origins, no trailing slash), for example:
     `CORS_ORIGINS=https://brundavan.netlify.app,https://brundavanfashions.in,https://www.brundavanfashions.in`
   - Google Cloud OAuth **Authorised JavaScript origins**
5. In GoDaddy DNS, point the domain at Netlify (Netlify Domain management shows the exact A/ALIAS or nameserver values), enable HTTPS, and set the primary domain. Redeploy the frontend after changing `VITE_*` variables so they are embedded in the new build.
6. Verify: storefront loads products, login/registration and OTP work, COD and Razorpay test orders complete, `/admin` loads for the admin user, and refreshing `/shop` or `/orders/<id>` does not 404.

### Go-Live Checklist

- [ ] Atlas production cluster with backups/alerts and least-privilege database user; Render network access configured.
- [ ] Production admin verified via `ADMIN_EMAILS` or the admin role endpoint (never seed production); default development password never used in production.
- [ ] `JWT_SECRET` at least 32 random characters; production config starts cleanly with `NODE_ENV=production`.
- [ ] If phone OTP is enabled: real OTP provider configured with an approved SMS template, `DEV_MOCK_OTP=false`, OTP send verified on a real Indian mobile number; otherwise `OTP_PROVIDER=none` and the OTP button is hidden.
- [ ] Razorpay live keys and webhook secret installed; webhook URL configured for `payment.captured` + `order.paid` and a test delivery succeeds; small live test order completed and verified; refund process agreed for paid cancellations.
- [ ] Cloudinary credentials set; product/category uploads and deletions work; assets land under `brundavan/products` and `brundavan/categories`.
- [ ] NimbusPost API key/secret, registered warehouse name, and webhook signing secret set; serviceability/rates return couriers, a test order shipment returns AWB/courier/label URL and saves them on the order, AWB tracking works, and the signed shipping webhook updates tracking.
- [ ] NimbusPost wallet has sufficient balance for shipment booking; keep warehouse name/pickup pincode in sync with the NimbusPost dashboard.
- [ ] Google OAuth client configured for the production domain (if used); `VITE_GOOGLE_CLIENT_ID` and backend `GOOGLE_CLIENT_ID` match.
- [ ] `CORS_ORIGINS` contains only production Netlify/custom-domain origins (no trailing slash); cookie settings (`none` + secure) verified for cross-site auth.
- [ ] Store contact/WhatsApp details and shipping/COD rules reviewed in env.
- [ ] Frontend build/lint pass; backend `npm test` passes; `GET /api/health` healthy.
- [ ] No `.env` or secrets committed to git.

## Verification Commands

```bash
# Backend tests (self-contained: spins up an in-memory MongoDB replica set)
cd backend
npm test              # E2E + admin UI contract + webhook contract
npm run test:e2e
npm run test:admin
npm run test:webhook

# Backend syntax smoke
node --check src/server.js

# Frontend
cd frontend
npm run build    # tsc --noEmit && vite build
npm run lint     # oxlint
```

The backend suites use `mongodb-memory-server`, so no external MongoDB is needed; the first run downloads a local `mongod` binary if it is not already cached. The tests are development-only (`devDependencies`) and are not included in production runtime behavior.

## Production Notes and Limitations

- **Razorpay settlement uses browser verification plus webhooks.** `POST /api/payments/verify` settles immediately during an active checkout, while `POST /api/payments/webhook` handles captured payments server-side if the browser closes or verification fails. Webhooks are HMAC-verified against `RAZORPAY_WEBHOOK_SECRET`, validate amount/currency, and are idempotent with browser verification. Only `payment.captured` and `order.paid` are processed; other events (including `payment.authorized` and `payment.failed`) are acknowledged and ignored. Keep auto-capture enabled in Razorpay.
- **Paid-order cancellations need staff action.** Cancelling a paid order sets its payment status to `Refunded` for record-keeping; the actual money refund must then be initiated in the Razorpay dashboard (or arranged for COD). The separate late-payment/out-of-stock path (browser verification or webhook) attempts an automatic Razorpay refund and leaves a manual refund-pending note on the order if that call fails; duplicate payments on already-paid orders are auto-refunded the same way.
- **Order notifications are not automated.** The storefront provides WhatsApp contact links; OTP SMS is the only outbound messaging integration.
- **Cloudinary is strongly recommended in production.** `IMAGE_STORAGE=mock` returns placeholder image URLs suitable for local development/demo only.
- **Transactions require a replica set.** Do not point production at a standalone MongoDB instance; use Atlas or a properly configured replica set.
- **Root scaffold is not deployed.** Only `backend/` and `frontend/` are part of the production system.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Transaction numbers are only allowed on a replica set member or mongos` | Use MongoDB Atlas or a local replica set; standalone `mongod` is unsupported for order placement. |
| CORS error in the browser | Add the exact frontend origin to `CORS_ORIGINS` (no trailing slash) and restart the backend. |
| Google sign-in button missing | Set `VITE_GOOGLE_CLIENT_ID` and redeploy/restart the frontend. |
| OTP not arriving locally | With `OTP_PROVIDER=mock` and `DEV_MOCK_OTP=true`, check the `devOtp` field in the API response or backend logs. |
| Razorpay not available at checkout | Set `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` on the backend; the frontend reads availability from `/api/payments/config`. COD still works. |
| Webhook returns `400 Invalid Razorpay webhook signature` | Use the exact webhook secret from the Razorpay Dashboard as `RAZORPAY_WEBHOOK_SECRET` and send the raw JSON body unchanged; restart/redeploy the backend after changing the secret. |
| Backend fails to start with `RAZORPAY_WEBHOOK_SECRET is required in production` | Add the Razorpay webhook signing secret to the production environment. Locally the endpoint returns `503` until a secret is set. |
| Uploaded image is a placeholder | `IMAGE_STORAGE` is `mock` or Cloudinary credentials are missing; set both env and credentials, then restart. |
| Admin login rejected | Confirm the account exists and has `role: admin` (via `ADMIN_EMAILS` or the admin role endpoint). Seed is refused in production and is create-only locally, so re-running it never resets an existing password. |

## Cloudflare Pages migration

- Root directory: frontend; build command: npm run build; output directory: dist.
- Set VITE_API_BASE_URL to the Render backend URL ending in /api (required at build).
- For parity, set as applicable: VITE_BRAND_NAME, VITE_GOOGLE_CLIENT_ID, VITE_RAZORPAY_KEY_ID, VITE_STORE_ADDRESS, VITE_STORE_EMAIL, VITE_STORE_PHONE, VITE_WHATSAPP_NUMBER. VITE_ values are public; never put secrets in them.
- In Render, append the exact `https://<project-name>.pages.dev` origin to the existing CORS_ORIGINS, comma-separated with no trailing slash. Keep Netlify until Pages is verified live, and retain the custom-domain origins.
- Example: `CORS_ORIGINS=https://brundavan.netlify.app,https://<project-name>.pages.dev,https://brundavanfashions.in,https://www.brundavanfashions.in`
- Replace the Pages placeholder with the assigned URL. public/_redirects supplies the SPA fallback.
