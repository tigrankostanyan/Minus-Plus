# Plus-Minus E-Commerce Platform

Production-hardened monorepo for the **Plus-Minus** online grocery & storefront (`plusminus.am`), operating on an anonymous-customer storefront model (no customer accounts/login; authentication is admin-only with mandatory TOTP MFA) and cash / POS-on-delivery checkout.

## Architecture

- **Web Storefront & Admin UI (`apps/web`)**: React 19 + TanStack Start / Router + Nitro SSR (`port 5000`), Tailwind CSS v4, compressed Brotli/Gzip HTML responses, dynamic `/sitemap.xml` and `/robots.txt`.
- **Backend API (`apps/server`)**: Express + Sequelize (MySQL) + Redis (`port 3300`), Bull email worker, Argon2id password hashing + TOTP MFA + CSRF + rate limiting + structured JSON logging.
- **Reverse Proxy (`deploy/nginx/plusminus.conf`)**: TLS termination, edge rate limits on `/api/v1/orders` and `/api/v1/user/login`, direct routing of `/api/` and `/images/` to Express, SSR storefront routed to Nitro.

## Repository Structure

```
Plus-Minus/
├── apps/
│   ├── server/          # Express REST API, Sequelize models (Model-First), worker
│   └── web/             # TanStack Start SSR storefront & admin SPA, node:test suite
├── deploy/
│   ├── ecosystem.config.cjs  # PM2 single-VPS process definitions
│   └── nginx/plusminus.conf  # Nginx HTTPS + rate limit + static cache config
├── scripts/
│   ├── backup-db.mjs    # Gzipped + optional AES-256-GCM encrypted mysqldump backup
│   ├── restore-db.mjs   # Verified decrypt/gunzip + guarded MySQL restore
│   ├── db-sync.mjs      # Controlled Model-First schema plan & production sync (with pre-sync backup)
│   ├── check-prod-env.mjs    # Safe env validator (no secret echo)
│   ├── verify-e2e.mjs   # Headless Chrome CDP multi-viewport & checkout focus E2E
│   └── dev.mjs          # Unified local dev runner
├── .github/workflows/ci.yml
├── docs/archive/PROJECT_AUDIT.md     # Phase 0 architecture & baseline audit
├── docs/archive/PERFORMANCE_REPORT.md
├── SECURITY_NOTES.md
├── RUNBOOK.md           # Operations, Model-First schema sync, backups & incident playbooks
├── docs/archive/GO_LIVE_CHECKLIST.md # Verified pre-launch gate
└── CHANGELOG.md
```

## Quick Start (Local Development)

1. Configure environment variables:
   - Copy `apps/server/.env.example` to `apps/server/.env` and fill local DB, Redis, `JWT_SECRET`, and `CSRF_SECRET` values (never commit `.env`).
2. Install dependencies:
   ```bash
   npm --prefix apps/server install
   npm --prefix apps/web install
   ```
3. Review database schema plan (optional; in development, server boot automatically runs `sequelize.sync({ alter: true })`):
   ```bash
   npm run db:schema:plan
   # (Production controlled sync: NODE_ENV=production npm run db:sync:prod)
   ```
4. Start dev servers (API on `:3300`, Web on `:5000`):
   ```bash
   npm run dev
   ```

## Quality, Security & Operations Commands

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Run TypeScript typecheck in `apps/web` |
| `npm run build` | Build Nitro SSR + client assets (`apps/web`) |
| `npm test` | Run Jest server suite + `node:test` web unit suite |
| `npm run e2e` | Run headless Chrome multi-viewport & checkout E2E (`scripts/verify-e2e.mjs`) |
| `npm run env:check` | Validate required env vars (pass `--strict` on production server) |
| `npm run db:schema:plan` | Inspect Model-First schema diff against MySQL without modifying data |
| `npm run db:sync:prod` | Controlled production schema sync (mandatory backup + non-destructive alter, never `force: true`) |
| `npm run db:backup` | Create compressed (+ encrypted if `BACKUP_ENCRYPTION_KEY` is set) DB backup |
| `npm run db:restore -- <file> --verify-only` | Verify backup integrity without touching DB |

## Production Deployment

Production runs directly on a Linux VPS with **PM2 + Nginx** (documented in [RUNBOOK.md](./RUNBOOK.md)):
- `deploy/ecosystem.config.cjs` + `deploy/nginx/plusminus.conf`.

## Key Documentation

- [PROJECT_AUDIT.md](./docs/archive/PROJECT_AUDIT.md) — Baseline inventory, vulnerabilities & performance metrics.
- [SECURITY_NOTES.md](./SECURITY_NOTES.md) — Threat model, admin MFA, deception layer, headers & crypto choices.
- [PERFORMANCE_REPORT.md](./docs/archive/PERFORMANCE_REPORT.md) — Measured before/after web & API optimizations.
- [RUNBOOK.md](./RUNBOOK.md) — Day-2 operations, backups, restores & incident response.
- [GO_LIVE_CHECKLIST.md](./docs/archive/GO_LIVE_CHECKLIST.md) — Production launch gate.
- [CHANGELOG.md](./CHANGELOG.md) — Phase-by-phase change history.
# plus-minus
# Minus-Plus
# Minus-Plus
# Minus-Plus
