# Plus-Minus Go-Live Checklist

This checklist separates **verified pre-release checks** (run against the repository and isolated local build) from **production-host launch actions** that require live domain, TLS certificates, and production secrets.

---

## 1. Automated Verification (Verified on `prod/phase-8`)

| Check | Command | Latest Result |
| --- | --- | --- |
| TypeScript check (`apps/web`) | `npm run typecheck` | PASS (`0` errors) |
| Production Nitro SSR build | `npm run build` | PASS (built in `707ms`) |
| Backend tests (`apps/server`) | `npm --prefix apps/server test` | PASS (`12/12` suites, `69/69` tests) |
| Frontend unit tests (`apps/web`) | `npm --prefix apps/web test` | PASS (`5/5` tests) |
| Dependency audit (`api` prod) | `npm --prefix apps/server audit --omit=dev --audit-level=high` | PASS (`0` high/critical; `3` moderate transitive `uuid` via `bull`/`sequelize`) |
| Dependency audit (`web` prod) | `npm --prefix apps/web audit --omit=dev --audit-level=high` | PASS (`0` vulnerabilities) |
| Database migrations | `npm run migrate:status` | PASS (`2` applied, `0` pending) |
| Tracked `.env` check | `git ls-files .env* apps/*/.env*` | PASS (only `apps/server/.env.example`) |
| Env validator script | `node scripts/check-prod-env.mjs` | PASS (`0` errors; warns only on local dev/optional keys) |

### Additional Verified Checks Across Phases 1–7
- **Headless Chrome CDP E2E (`scripts/verify-e2e.mjs` on `prod/phase-6` before TS type-only `__root.tsx` fix):** PASS across `360, 390, 768, 1024, 1440` px viewports (`/`, `/shop`, `/product/gyumri-lavash`, `/cart`, `/admin/login`), `0` runtime errors, checkout focus & `aria-invalid` verified.
- **Database Index Cleanup (Phase 1):** `81` duplicate MySQL indexes removed via migration (`20261128_drop_duplicate_indexes.js`); remaining redundant indexes verified at `0`.
- **Encrypted Backup & Verify-Only Restore (Phase 6):** `scripts/backup-db.mjs` + `scripts/restore-db.mjs --verify-only` verified (`18,151 B` encrypted `.sql.gz.enc` decrypted to `87,948 B` SQL).
- **Lighthouse Mobile Accessibility / SEO / Best Practices (Phases 4–5):** `100 / 100 / 100` on `/`, `/shop`, and `/product/gyumri-lavash` (details in [PERFORMANCE_REPORT.md](./PERFORMANCE_REPORT.md)).

---

## 2. Production Host Pre-Launch Actions (Complete Before DNS Cutover)

- [ ] **Generate unique production secrets** (minimum 32 chars / 64 hex chars where noted, never reused from dev):
  - `JWT_SECRET`, `CSRF_SECRET` (distinct, ≥32 chars)
  - `PII_ENCRYPTION_KEY`, `BACKUP_ENCRYPTION_KEY` (64-char hex)
  - Strong `DB_PASSWORD` and `MYSQL_ROOT_PASSWORD`
- [ ] **Configure production `apps/server/.env`** from `apps/server/.env.example`:
  - Set `NODE_ENV=production`, `REQUIRE_ADMIN_MFA=true`, real `https://` URLs (`SERVER_URL`, `CLIENT_URL`, `ADMIN_URL`, `FRONTEND_URL`, `SITE_URL`)
  - Set `REDIS_SECRET` / `REDIS_SOCKET` (API fails closed in production if Redis is absent)
  - Set real Twilio credentials (`TWILIO_*`) for 2-step order tracking SMS OTP and SMTP credentials (`EMAIL_*`) + Telegram/admin alert recipients
  - Configure `ADMIN_IP_ALLOWLIST` and/or `SECURITY_IP_ALLOWLIST` and optional `TURNSTILE_SECRET_KEY`
- [ ] **Run strict environment check on the server:**
  - `NODE_ENV=production npm run env:check -- --strict` → must exit `0` (`"status": "PASS"`).
- [ ] **TLS & Reverse Proxy:**
  - Issue TLS certificates (`certbot` / Let's Encrypt) for `plusminus.am` and `www.plusminus.am` matching `deploy/nginx/plusminus.conf`.
  - Verify `nginx -t` passes and HTTP redirects `301` to HTTPS.
- [ ] **Database Backup, Migrations & Admin Enrollment:**
  - Take initial backup (`npm run db:backup`) and test `npm run db:restore -- <file> --verify-only`.
  - Apply migrations (`npm run migrate:up`).
  - Log into admin dashboard with existing admin account and complete mandatory TOTP MFA enrollment.
- [ ] **Enable Automated Daily Backups:**
  - Schedule daily `npm run db:backup` cron/timer and verify weekly `--verify-only` checks.
- [ ] **Live Domain Smoke Checks After DNS Cutover:**
  - Verify `https://plusminus.am/api/v1/health` reports `"db": "connected"` and `"redis": "connected"`.
  - Verify `/robots.txt` and `/sitemap.xml` return production domain URLs.
  - Place one test storefront order and verify SMS/Telegram/admin dashboard flow end-to-end, then cancel/clean up the test order.
