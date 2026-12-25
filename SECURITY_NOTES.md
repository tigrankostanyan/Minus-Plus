# Security Notes (Phase 2)

> Ամսաթիվ՝ 2026-11-27 · Հղում՝ OWASP ASVS L2/L3, OWASP Top 10 (Web + API)

## Ինչ է իրականացվել

1. **Admin նույնականացում և կոշտացում**
   - Argon2id պարամետրերը բարձրացվել են մինչև `memoryCost = 65536` KiB (64 MiB), `timeCost = 3`, `parallelism = 1` ([password.js](apps/server/src/utils/password.js)). Հին հեշերը ավտոմատ կերպով թարմացվում են հաջորդ մուտքի ժամանակ (`needsRehash`)։
   - Կամընտիր MFA քաղաքականություն admin-ների համար ([authenticate.js](apps/server/src/middleware/authenticate.js))՝ կառավարվող `REQUIRE_ADMIN_MFA`-ով (լռելյայն անջատված է, կարող է պարտադիր դառնալ `REQUIRE_ADMIN_MFA=true`-ով)։ Երբ այն պարտադիր է և admin-ը դեռ չի գրանցել TOTP, թույլատրվում են միայն `/user/me`, `/user/mfa/*`, `/user/logout*`, `/auth/sse/session`։
   - `adminIpAllowlist` middleware ([adminIpAllowlist.js](apps/server/src/middleware/adminIpAllowlist.js))՝ կարգավորվող `ADMIN_IP_ALLOWLIST` փոփոխականով (աջակցում է IPv4 և `::ffff:` IPv6 mapping)։
2. **Deception layer (honeypot, tarpit, risk score)**
   - [deception.js](apps/server/src/middleware/deception.js)՝ ծուղակներ `/wp-login.php`, `/wp-admin`, `/phpmyadmin`, `/.env`, `/.git`, `/backup.sql`, `/db.sql`, `/dump.sql`, `/config.php`, `/xmlrpc.php`, ինչպես նաև `/admin` API սերվերի վրա (`ADMIN_HONEYPOT_ENABLED=true`)։
   - Իրականացված է IP risk scoring (0–100 Redis-ում 1 ժամ պատուհանով, ≥100 դեպքում 24-ժամյա auto-block `ipBlacklist`-ով), tarpit ուշացում (1500 ms), կառուցվածքային security event լոգավորում և Telegram ահազանգ (եթե Telegram-ը կարգավորված է), `SECURITY_IP_ALLOWLIST` բացառություններով։
3. **Անանուն checkout պաշտպանություն**
   - [checkoutGuard.js](apps/server/src/middleware/checkoutGuard.js) + [CheckoutModal.tsx](apps/web/src/components/cart/CheckoutModal.tsx)՝ թաքնված honeypot դաշտ (`website`) և optional Cloudflare Turnstile ստուգում (`TURNSTILE_SECRET_KEY`)։
4. **PII կոդավորման մոդուլ**
   - [piiCrypto.js](apps/server/src/lib/piiCrypto.js)՝ AES-256-GCM (`enc:v1:<iv>:<tag>:<cipher>`) + keyed HMAC-SHA256 `blindIndex`՝ առանց կոդը կոտրելու հետադարձ համատեղելիությամբ հին plaintext գրառումների հետ։
5. **Security Headers, CSP, Correlation ID, Upload սահման**
   - Web-ի Nitro պատասխաններում ավելացվեցին `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` ([vite.config.ts](apps/web/vite.config.ts))։
   - API CSP-ն ([helmet.js](apps/server/src/security/helmet.js)) մաքրվեց չօգտագործվող CDN/Firebase/OAuth դոմեյններից և ավելացվեց `challenges.cloudflare.com` Turnstile-ի համար։
   - Ամեն API պատասխան ունի `X-Request-Id` correlation ID (արտացոլվում է նաև JSON error պատասխաններում [error.js](apps/server/src/controllers/error.js)-ում, առանց stack trace-ի production-ում), ավելացվեց `Permissions-Policy`, ֆայլի վերբեռնման սահմանը իջեցվեց 25 MB → 10 MB ([app.js](apps/server/app.js))։

## Մնացած ռիսկերը և արտադրական գործողությունները (ազնիվ գնահատական)

- **Admin URL տարանջատում / Cloudflare Access.** Իրական storefront web-ում `/admin` route-ը դեռ ստանդարտ անունով է։ Production deploy-ի ժամանակ (Փուլ 8) պետք է `/admin`-ը պաշտպանել Cloudflare Access-ով / IP allowlist-ով Nginx/Cloudflare մակարդակում կամ տեղափոխել առանձին sub-domain։
- **PII DB կոդավորման ակտիվացում.** `piiCrypto.js` մոդուլը պատրաստ է և թեստավորված է, սակայն `Order` model-ի `phone`/`address` սյուները դեռ plaintext են, որպեսզի չկոտրվեն admin-ի `LIKE` որոնումները մինչև `PII_ENCRYPTION_KEY`-ի ստեղծումը և backfill միգրացիան։ Production-ում `PII_ENCRYPTION_KEY`-ը պարտադիր պետք է գեներացվի secret manager-ից։
- **Web nonce-CSP.** TanStack Start/Nitro-ի SSR HTML-ում hydration inline սկրիպտների պատճառով խիստ per-request nonce-CSP-ն պետք է ինտեգրվի Nginx/Nitro SSR middleware մակարդակում (Փուլ 3/8)։
- **Secret scanning (`gitleaks`) և WAF API.** `gitleaks` և Cloudflare WAF API ավտոմատ կանոնները կներառվեն CI/Deploy փուլերում (Փուլ 7–8)։
- **Prod `npm audit`.** Մնում է 3 moderate խոցելիություն (`uuid` `<11.1.1`՝ `bull`/`sequelize`-ի միջով), 0 Critical/High։
