# Plus-Minus Production Runbook

Operational procedures for deploying, maintaining, backing up, and troubleshooting the Plus-Minus storefront and API.

## 1. Architecture & Traffic Flow

```
Client Browser (HTTPS)
  └── Nginx (TLS 1.2/1.3, HTTP/2, /api & /images rate-limited + edge cached)
        ├── /api/*    ──▶ Express API (127.0.0.1:3300) ──▶ MySQL + Redis
        ├── /images/* ──▶ Express static media (127.0.0.1:3300, immutable 1y)
        └── /*        ──▶ Nitro SSR Storefront & Admin UI (127.0.0.1:5000)
                                 ▲
Background Worker: Bull Email Queue (`node src/workers/emailWorker.js`) ──▶ Redis + SMTP
```

### Critical Design Rules
- **Sequelize Model-First schema management (no separate migrations):** All tables, columns, indexes, constraints, and associations are defined in `apps/server/src/models/`.
  - **Development:** Server boot runs `sequelize.sync({ alter: true })` (never `force: true`).
  - **Production:** Server boot runs non-destructive `sequelize.sync()` (`CREATE TABLE IF NOT EXISTS` only — never `alter: true` or `force: true` on boot). Structural changes on existing production tables are applied explicitly via `npm run db:schema:plan` followed by `npm run db:sync:prod` (which takes a mandatory pre-sync backup and runs non-destructive `alter: { drop: false }`).
- **Fail-closed Redis in production:** If `NODE_ENV=production` and Redis is unreachable/unconfigured, `api` refuses to degrade to an in-memory cache (preventing rate-limit bypass or lost OTP/lockouts).
- **Anonymous customers, optional admin MFA:** Customers never create accounts; admin MFA (TOTP) is optional by default and can be mandated by setting `REQUIRE_ADMIN_MFA=true`.

---

## 2. Deployment Procedures

### Linux VPS + PM2 + Nginx

1. Pull code, install production-only deps (no `jest`/`supertest` or `tests/` deployed), validate env:
   ```bash
   npm --prefix apps/server ci --omit=dev
   npm --prefix apps/web ci
   rm -rf apps/server/tests apps/web/tests
   NODE_ENV=production npm run env:check -- --strict
   ```
   *(If deploying via `rsync`/artifact, pass `--exclude 'tests/'` so test suites remain in GitHub only and are never shipped to production.)*
2. Inspect planned DB schema changes, take a backup, and apply controlled schema sync (if any changes are listed):
   ```bash
   NODE_ENV=production npm run db:schema:plan
   NODE_ENV=production npm run db:sync:prod
   ```
   (`db:sync:prod` automatically runs `npm run db:backup` before applying any `ALTER` statements and refuses `force: true`.)
3. Build frontend assets & reload PM2 cleanly:
   ```bash
   SITE_URL=https://plusminus.am VITE_SITE_URL=https://plusminus.am npm run build
   pm2 reload deploy/ecosystem.config.cjs --env production
   ```
4. Test Nginx syntax before reloading:
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```
5. Verify health:
   ```bash
   curl -fsS https://plusminus.am/api/v1/health | jq .
   ```

---

## 3. Backups & Verified Restores

### Daily Automated Backup
Run via system cron / systemd timer (e.g. `03:00` local time):
```bash
npm run db:backup
```
- Writes `<BACKUP_DIR>/plus_minus_YYYYMMDDTHHMMSS.sql.gz` (or `.sql.gz.enc` when 64-char hex `BACKUP_ENCRYPTION_KEY` is set).
- Automatically prunes backups older than `BACKUP_RETENTION_DAYS` (default `14`).

### Verify Backup Without Touching Live DB
Always verify backups periodically (and before risky migrations):
```bash
npm run db:restore -- ../plus-minus-backups/<backup-file>.sql.gz.enc --verify-only
```
Expected JSON output: `"status": "db_backup_verified"` and non-zero `sqlBytes`.

### Full Database Restore (Destructive)
1. Stop write traffic (`pm2 stop plusminus-api plusminus-worker`).
2. Take a safety snapshot if DB is readable (`npm run db:backup`).
3. Restore with explicit `--confirm` flag:
   ```bash
   npm run db:restore -- ../plus-minus-backups/<backup-file>.sql.gz.enc --confirm
   ```
4. Run `NODE_ENV=production npm run db:schema:plan` to verify schema consistency and restart services.

---

## 4. Database Schema Management (Model-First) & Rollback

- Inspect planned schema changes (read-only dry-run): `npm run db:schema:plan`
- Apply controlled production schema changes (mandatory backup + `alter: { drop: false }`): `NODE_ENV=production npm run db:sync:prod`
- Never use `sequelize.sync({ force: true })` on any real database.
- If a schema change needs to be rolled back, restore the pre-sync backup created automatically by `db:sync:prod` using `npm run db:restore -- <backup-file> --confirm`.

---

## 5. Incident Playbooks

### A. Elevated 5xx Errors or Health Check Failure
1. Inspect `/api/v1/health` JSON (`db`, `redis`, `uptimeSec`, `metrics`).
2. Search structured logs by the `X-Request-Id` header or error level:
   - PM2: `pm2 logs plusminus-api --lines 200`
3. Production `500` errors dispatch Telegram alerts (if `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` are set) with request method, route, and `correlationId`.

### B. Redis Outage
- **Symptom:** Login OTPs, rate limiters, and CSRF/cache fail or degrade alerts trigger.
- **Action:** Check Redis service (`systemctl status redis-server`), disk space (`df -h`), and memory (`redis-cli info memory`). Restart Redis (`sudo systemctl restart redis-server`) and verify `/api/v1/health` reports `"redis": "connected"`.

### C. Database Outage or Lock Contention
- **Symptom:** API boots and logs `DB connect failed ... Retrying in ...ms` or checkout latency spikes.
- **Action:** Check MySQL status and active locks (`SHOW FULL PROCESSLIST;`), inspect recent slow queries, ensure disk is not full. API reconnects automatically with capped backoff (`30s` max).

### D. Brute-Force / Scanner Attack or Accidental Admin IP Lockout
- **Inspection:** Security logs write `[SECURITY] {"event": ...}` including honeypot hits and `auth.admin.access_denied`.
- **Blocked IP:** Auto-blocks live in Redis (`sec:block:<ip>` or `sec:risk:<ip>`). Inspect/clear in Redis if an operator IP was blocked, and add trusted office/VPN IPs to `SECURITY_IP_ALLOWLIST` / `ADMIN_IP_ALLOWLIST`.
- **MFA Recovery:** If an admin loses their authenticator device, update the user record safely via secure SQL maintenance (`mfaEnabled = 0, mfaSecret = NULL`) so the admin can enroll a fresh TOTP secret on next login (if `REQUIRE_ADMIN_MFA=true` is enabled, re-enrollment is enforced immediately).

### E. Application Release Rollback
1. Re-checkout the previous release tag/commit.
2. If a schema change in the failed release is backward-incompatible, restore the pre-sync backup created by `db:sync:prod` (`npm run db:restore -- <backup-file> --confirm`).
3. Rebuild (`npm run build`) and reload `plusminus-api`, `plusminus-worker`, and `plusminus-web` via PM2, then verify `/api/v1/health` and storefront smoke checks.
