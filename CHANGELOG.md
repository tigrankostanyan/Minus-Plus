# Changelog

All notable changes to Plus-Minus are documented in this file.

## [Unreleased] — `prod/phase-8` (Phases 8 & 9: Production Deployment, Runbook & Go-Live Gate)

### Added
- **Production Container & Reverse Proxy Configs:**
  - `.dockerignore`, `deploy/Dockerfile.api` (`node:24-bookworm-slim`), `deploy/Dockerfile.web` (multi-stage `node:24-alpine` Nitro build), and `docker-compose.yml` (`mysql`, `redis`, `api`, `worker`, `web`, `nginx` with persistent `mysql_data`, `redis_data`, and `api_uploads` volumes).
  - `deploy/nginx/plusminus.conf` (TLS 1.2/1.3, HTTP/2, security headers, edge `limit_req` on `/api/v1/orders` and `/api/v1/user/login`, 1-year immutable static/image cache).
  - `deploy/ecosystem.config.cjs` (PM2 single-VPS process config for `plusminus-api`, `plusminus-worker`, `plusminus-web`).
- **Environment Validation & Docs:**
  - `scripts/check-prod-env.mjs` (`npm run env:check`) checking required/recommended production variables and rejecting placeholder secrets without printing secret values.
  - Added `e2e` and `env:check` scripts in root `package.json`.
  - Root `README.md`, `RUNBOOK.md` (deploy, backups/restores, migrations, incident playbooks), and `GO_LIVE_CHECKLIST.md`.

## [Unreleased] — `prod/phase-6` (Phases 6 & 7: Reliability, Monitoring, Backups, Tests & CI)

### Added
- **Structured Observability & Health Checks:**
  - `apps/server/src/utils/logger.js` (`logJson`, `requestLogMiddleware`) emitting structured JSON logs with `X-Request-Id` (`requestId`), method, route, status, and duration.
  - Upgraded `GET /api/v1/health` (`apps/server/src/utils/api.js`) to verify live MySQL (`sequelize.authenticate()`) and Redis (`ping()`) connectivity alongside uptime and p50/p95/count request metrics.
  - Added `ping()` / `quit()` parity to Redis in-memory fallback (`apps/server/src/utils/redisClient.js`) and wired DB/Redis cleanup into `gracefulShutdown` (`apps/server/src/utils/server.js`).
  - Added production `500` structured error logging and non-blocking Telegram alert dispatch in `apps/server/src/controllers/error.js`.
- **Storefront Error Boundary:** Added `GlobalErrorPage` (`errorComponent`) in `apps/web/src/routes/__root.tsx` with recovery reset and home navigation.
- **Automated Backup & Restore Scripts:**
  - `scripts/backup-db.mjs` (`npm run db:backup`) creating gzipped `mysqldump` archives with optional AES-256-GCM encryption (`BACKUP_ENCRYPTION_KEY`) and 14-day retention pruning (`BACKUP_RETENTION_DAYS`).
  - `scripts/restore-db.mjs` (`npm run db:restore`) supporting `--verify-only` (decrypt + gunzip + schema sanity check) and guarded restore (`--confirm`).
  - Added `LOG_LEVEL`, `SITE_URL`, `BACKUP_*` variable templates to `apps/server/.env.example`.
- **Testing & CI Pipeline:**
  - HTTP integration suite (`apps/server/tests/integration.api.test.js`) covering `/api/v1/health`, CSRF enforcement (`403`), checkout honeypot guard (`400`), and admin IDOR/authentication enforcement (`401`).
  - Storefront unit test suite (`apps/web/tests/storefront.test.mjs`) using Node's native `node:test` runner (5 unit tests covering AMD currency formatting, weight/volume pack scaling, Maps URL sanitization, JSON-LD escaping, and image URL variants).
  - Headless Chrome CDP E2E & multi-viewport verification (`scripts/verify-e2e.mjs`) validating zero horizontal overflow across `360, 390, 768, 1024, 1440` px viewports and product → `/cart` → checkout invalid-submit focus & `aria-invalid` announcement.
  - GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `typecheck`, server Jest + web `node --test`, `vite build`, `npm audit --omit=dev --audit-level=high`, and `gitleaks`.

## [Unreleased] — `prod/phase-4` (Phases 4 & 5: SEO, Accessibility, Checkout UX)

### Added
- Dynamic `/sitemap.xml` (`apps/web/server/routes/sitemap.xml.ts`) covering storefront, categories, and active products, plus `/robots.txt` (`apps/web/server/routes/robots.txt.ts`) blocking `/admin`, `/cart`, `/wishlist`, and `/api/`.
- Web app manifest (`apps/web/public/site.webmanifest`) linked in `__root.tsx`.
- Absolute canonical URL resolution (`apps/web/src/utils/canonical.ts` + `apps/web/server/middleware/compress-html.ts`) for `/`, `/shop`, and `/product/$productId`.
- `BreadcrumbList` JSON-LD structured data on `apps/web/src/routes/product.$productId.tsx`.

### Changed
- **Accessibility (WCAG 2.1 AA — Lighthouse Accessibility 100 on `/`, `/shop`, `/product`):**
  - Upgraded muted/brand text & button/badge contrast across `apps/web/src/styles/app.css` and 45+ storefront components (`#7E7E7E` / `#8A99A4` -> `#59656E`, `#5E6E78` -> `#4B5862`, light greens -> `#18754B` / `#1B7A4E`, badges -> `rose-700`/`amber-700`).
  - Increased touch-target hit areas to ≥ 24×24px on hero slide dots (`HeroBanner.tsx`), product slider dots (`ProductCardSlider.tsx`), and card category breadcrumb links (`ProductCard.tsx`).
  - Fixed `label-content-name-mismatch` on `HeaderShopLinks.tsx`, `SidebarCategories.tsx`, and `ShopControls.tsx`.
  - Fixed sequential heading hierarchy (`h1 → h2 → h3`) across `ServiceHighlights.tsx`, `SidebarCategories.tsx`, `SidebarPriceFilter.tsx`, `SidebarNewProducts.tsx`, `CompactProductRow.tsx`, and `Footer.tsx`.
- **Checkout UX:** Added auto-focus on first invalid field, `aria-invalid`, and `role="alert"` error announcement in `CheckoutModal.tsx`.

## [Unreleased] — `prod/phase-3`

### Added
- Nitro SSR HTML compression middleware (`apps/web/server/middleware/compress-html.ts`, Brotli quality=4 / Gzip) cutting `/` HTML transfer from 331 KB to 21.1 KB and `/shop` from 323 KB to 19.2 KB.
- Public catalog API `Cache-Control: public, max-age=30, stale-while-revalidate=300` for unauthenticated `GET`/`HEAD` catalog endpoints (`apps/server/app.js`).
- Responsive image generator script `apps/server/src/seeds/generateSmallImages.js` (`npm --prefix apps/server run images:thumbnails`) generating 79 `products/small` (400px), 79 `products/thumb` (160px), and 2 `hero_slides/small` (640px) WebP assets.
- LCP image preloads in `apps/web/src/routes/index.tsx` and `apps/web/src/routes/product.$productId.tsx`, plus eager `fetchPriority="high"` for first 2 shop grid cards (`ShopProductGrid.tsx`, `ProductCard.tsx`, `ProductCardSlider.tsx`).
- `@media (prefers-reduced-motion: reduce)` support in `apps/web/src/styles/app.css`.
- `PERFORMANCE_REPORT.md` with Before vs After Lighthouse & asset tables.

### Changed
- Enabled Nitro `compressPublicAssets` (gzip + brotli) and immutable 1-year caching for `/assets/**` (`apps/web/vite.config.ts`).
- Replaced render-blocking Google Fonts `<link>` with non-blocking `preload` + `media="print"` swap (`apps/web/src/routes/__root.tsx`).
- Converted storefront `logo.png` (157 KB) to `logo.webp` (15 KB, -90.3%).
- Stripped raw `files` and heavy `description`/`specs` from SSR list loader payloads (`apps/web/src/services/productService.ts`), simplified `RatingStars.tsx` (removing ~180 DOM `<svg>` elements), and lazy-loaded `ProductZoomModal` and `InfoModal` tabs.

## [Unreleased] — `prod/phase-2`

### Added
- **Security Hardening (OWASP ASVS L2/L3):**
  - Mandatory admin MFA enforcement (`REQUIRE_ADMIN_MFA`, defaults to `true` in production) allowing only MFA enrollment/logout routes until TOTP is enabled (`apps/server/src/middleware/authenticate.js`).
  - Optional admin IP allowlist middleware (`ADMIN_IP_ALLOWLIST`) applied to admin sign-in, order, and analytics routes (`apps/server/src/middleware/adminIpAllowlist.js`).
  - Deception layer with honeypot routes (`/wp-login.php`, `/.env`, `/.git`, `/phpmyadmin`, `/backup.sql`, `/admin` on API server), rolling Redis IP risk scoring (0–100 with 24h auto-block), 1.5s tarpit delay, `SECURITY_IP_ALLOWLIST`, and Telegram alerts (`apps/server/src/middleware/deception.js`).
  - Checkout anti-bot guard (`apps/server/src/middleware/checkoutGuard.js`) with honeypot field (`website` in `CheckoutModal.tsx`) and optional Cloudflare Turnstile verification (`TURNSTILE_SECRET_KEY`).
  - AES-256-GCM PII encryption & HMAC blind-index utility (`apps/server/src/lib/piiCrypto.js`).
  - Correlation ID (`X-Request-Id`) on all API responses and JSON error payloads (`apps/server/app.js`, `apps/server/src/controllers/error.js`).
  - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`) on Nitro web routes (`apps/web/vite.config.ts`) and `Permissions-Policy` on API.
  - Added `SECURITY_NOTES.md` and 7 security tests in `apps/server/tests/security.phase2.test.js`.

### Changed
- Upgraded Argon2id parameters to `memoryCost = 65536` (64 MiB), `timeCost = 3`, `parallelism = 1` (`apps/server/src/utils/password.js`).
- Tightened API Helmet CSP (removed unused Google OAuth/Firebase/CDN origins, added `challenges.cloudflare.com`) (`apps/server/src/security/helmet.js`).
- Reduced `fileUpload` limit from 25 MB to 10 MB and removed dead `/admin` static mount on Express API (`apps/server/app.js`).
- Documented Phase 2 security variables in `apps/server/.env.example`.

## [Unreleased] — `prod/phase-1`

### Added
- **Order tracking via SMS OTP (2-step flow):**
  - `POST /api/v1/orders/track/request` and `POST /api/v1/orders/track/verify` with CSRF protection and dedicated rate limiters (`trackCodeRequestLimiter`, `trackCodeVerifyLimiter`).
  - Frontend `OrderTrackingTab` and `orderService.ts` updated to request a 6-digit SMS code (order number + phone) and verify it before showing order status.
  - Unit tests in `apps/server/tests/service.orderTracking.test.js` (7 tests) and Express boot/surface smoke test in `apps/server/tests/app.smoke.test.js` (5 tests).
- **Checkout idempotency (frontend):**
  - `CheckoutModal` and `orderService.ts` now generate and send `idempotencyKey` per checkout payload signature to prevent duplicate orders on double-submit/retry.
- **Order business logic hardening (Phase 1):**
  - Eliminated N+1 `Product.findOne` loop in `createOrder` (replaced with single batch `Product.findAll` lookup).
  - Enforced `Deal.endsAt` expiration check in checkout pricing so expired deals are never applied.
  - Handled concurrent idempotency race (`SequelizeUniqueConstraintError` on `idempotencyKey`) by cleanly replaying the existing order without duplicate notifications.
  - Enforced strict order status state machine (`ALLOWED_TRANSITIONS`) on backend (`order.service.js`) and filtered valid transitions in admin UI (`OrderDetailModal.tsx`); recorded `changedBy` (admin ID) in `statusHistory`.
  - Added 8 unit tests in `apps/server/tests/service.order.test.js`.
- **Database migration framework (zero extra dependencies):**
  - Added `apps/server/src/migrations/runner.js` tracking applied migrations in `SequelizeMeta`, with `npm run migrate:status`, `npm run migrate:up`, `npm run migrate:down`.
  - Added unit tests in `apps/server/tests/migrations.runner.test.js`.
- **Database duplicate index cleanup:**
  - Added migration `apps/server/src/migrations/20261128_drop_duplicate_indexes.js` and removed **81 redundant indexes** (created by historical `sync({ alter: true })` runs) across 13 tables after taking a verified `mysqldump` backup.
  - Disabled automatic `DB.con.sync({ alter: true })` on server boot (`apps/server/src/utils/server.js`).

### Changed
- Telegram order notifications now HTML-escape all user/product fields (`apps/server/src/utils/notify.js`).
- Admin order detail & analytics labels clarified for POS card payments.
- Updated `apps/server/.env.example` (removed Google OAuth keys, added Twilio SMS keys).

### Removed
- **Customer account surfaces** (anonymous customer storefront model — login is admin-only):
  - Removed `/api/v1/profile`, `/api/v1/review`, `/api/v1/orders/my`, and old unauthenticated `GET /api/v1/orders/track/:orderNumber`.
  - Removed dead customer auth handlers (`signUp`, `signUpByAdmin`, `googleAuth`, `forgotPassword`, `resetPassword`) from `apps/server/src/controllers/auth.js` and unused limiters from `apps/server/src/utils/limiter.js`.
  - Uninstalled `google-auth-library` from `apps/server`.
