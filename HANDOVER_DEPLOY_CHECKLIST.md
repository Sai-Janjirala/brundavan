# Brundavan Fashions — Safe Handover & Deploy Checklist

This checklist protects client-created MongoDB Atlas products, orders, users, and Cloudinary media. **Never seed, drop, or reset production data.** Backend `npm start` / Render startup must only connect to Atlas and serve traffic.

## 1. Before any deploy (staging / preview)

- [ ] Review the exact diff. Confirm no `.env`, credentials, admin emails, or `backups/` files are staged.
- [ ] Confirm no new destructive scripts are wired into `start`, `dev:local`, `render.yaml`, or any startup path.
- [ ] Confirm `backend/src/server.js` does **not** call seed/cleanup/delete logic on startup.
- [ ] Run the backend test suite on the branch:
  ```bash
  cd backend
  npm test
  ```
- [ ] Run shipping verification when NimbusPost credentials are available:
  ```bash
  npm run verify:shipping
  ```
- [ ] Test on a staging/preview branch first (frontend preview deployment + staging backend + staging database). Do not point preview/staging at the production database or Cloudinary folder.
- [ ] Verify admin routes stay guarded by JWT `protect` + `isAdmin`, with `ADMIN_EMAILS` only in environment secrets.
- [ ] Verify storefront and `/admin` API response shapes remain backwards compatible.

## 2. Atlas backup / export before any migration

- [ ] Take an Atlas backup/snapshot (or `mongodump`) of the production cluster before deploying or changing data.
- [ ] Export a read-only product JSON backup and keep it outside git:
  ```bash
  cd backend
  npm run db:export-products
  ```
  The file is written to the gitignored `backups/` folder by default (or pass `--out <dir>` / `EXPORT_DIR`). It contains product catalog data only — no secrets or customer PII.
- [ ] Copy the timestamped JSON to secure storage outside the repository.
- [ ] Record current production counts before deploy (products, categories, orders, users) for post-deploy comparison.
- [ ] Do **not** run `npm run seed` against production. Seed requires `--confirm-seed`, non-production `NODE_ENV`, non-Render runtime, and a local URI by default. Production is always refused.

## 3. Render environment guardrails

Preserve these production values/settings (only change intentionally in Render, never commit secrets):

- [ ] `NODE_ENV=production`
- [ ] `OTP_PROVIDER=none` (phone OTP disabled; email/password + Google login only)
- [ ] `IMAGE_STORAGE=cloudinary`
- [ ] `CORS_ORIGINS` includes `https://brundavan.pages.dev` (plus custom domain if used; no trailing slash)
- [ ] `NIMBUSPOST_WEBHOOK_SECRET` is set with the same secret configured in the NimbusPost tracking webhook; production startup fails fast when it is missing.
- [ ] `MONGODB_URI` points at the intended production Atlas cluster and `MONGODB_DB_NAME` matches the live database.
- [ ] Cloudinary credentials are present and point at the production folder.
- [ ] Render start command remains `npm start` (no seed/cleanup command). `render.yaml` start is `npm start`.

## 4. Deploy and post-deploy verification

- [ ] Deploy backend (and frontend if changed) and wait for Render health check to pass.
- [ ] Confirm health:
  ```bash
  curl https://brundavan-api.onrender.com/api/health
  ```
  Expect `environment: "production"`, `db: "connected"`, `shipping.configured: true` (when configured).
- [ ] Confirm admin login for the client account at `https://brundavan.pages.dev/admin`.
- [ ] Confirm **existing products are intact** (counts match pre-deploy records; images/Cloudinary URLs load; no products were hidden or removed).
- [ ] Confirm existing orders/categories/users are intact (counts match pre-deploy).
- [ ] Verify **Storefront ↔ Admin toggle**: hide one existing product via admin (`isActive: false`), confirm it disappears from storefront while still visible in admin with images retained, then toggle it back on and confirm it reappears in storefront.
- [ ] Add **one test saree** in admin (with a Cloudinary image), confirm it appears on the storefront, edit its price/stock/visibility, verify changes persist in Atlas and reload correctly.
- [ ] Hide the test saree when done (soft-hide) rather than hard-deleting, or leave it only if the client wants it live. Do not delete client media.
- [ ] Verify admin delete/hide flows leave documents in Atlas and media in Cloudinary intact.
- [ ] Check Render logs for startup errors; confirm no seed/cleanup log lines run on boot.

## 5. Rollback / incident notes

- If anything looks wrong, stop further writes, restore from the Atlas snapshot/backup, and roll back the Render deploy to the previous healthy commit.
- Never run `npm run seed` or any collection drop/delete as a rollback shortcut.
- Keep the pre-deploy `products-export-*.json` backup and Atlas snapshot until the client signs off.

## 6. Manual steps that remain outside git

- [ ] Render dashboard: verify environment variables/secrets listed above and deploy the reviewed branch/commit.
- [ ] Atlas dashboard: confirm backup/snapshot completed and restore point exists; whitelist Render as required.
- [ ] Cloudinary dashboard: confirm media assets remain present after the test product edit/hide.
- [ ] Frontend production deployment (`brundavan.pages.dev`) if frontend changes are included.
- [ ] Before promoting a reconciled release commit to `main`, update the Render service branch setting and the Cloudflare Pages production branch setting from the temporary fix branches to the chosen release branch; keep the current production branches until the new deploy is verified.
- [ ] Confirm the client admin account role is `admin` in production (manage via `ADMIN_EMAILS` secret or `PATCH /api/admin/users/:id/role`).
