# Plus-Minus — PROJECT_AUDIT.md (Փուլ 0)

> Ամսաթիվ՝ 2026-11-27 · Ճյուղ՝ `prod/phase-1` · **Միայն կարդացվել և չափվել է։** Source կոդ, DB, git commit-ներ չեն փոփոխվել։
> Նախորդ (չկոմիտված) audit-ի տարբերակը պահված է արտաքին scratch պանակում, repo-ից դուրս։

## 0. Կարևոր նախազգուշացումներ (կարդալ առաջինը)

1. **Աշխատանքային ծառը պարունակում է չկոմիտված, կիսատ փոփոխություններ, որոնք կոտրում են API-ը։** `apps/server/src/controllers/order.js`-ից հեռացվել է `trackOrder`, ավելացվել են `requestTrackingCode/verifyTrackingCode` (նոր չկոմիտված `services/orderTracking.service.js`, OTP TTL 5 րոպե), բայց `routes/order.js:14`-ը դեռ կանչում է `ctrls.order.trackOrder`։ Արդյունք՝ **`node app.js` ընկնում է գործարկման պահին** (`Route.get() requires a callback function but got undefined`)։ Commit-ված `HEAD`-ը (23886a7) բեռնվում և աշխատում է։ Չափումները արված են `HEAD`-ի server-ով (արտահանված scratch պանակ) + ընթացիկ web build-ով։ **Հարց ձեզ՝ սա ո՞ւմ/ինչ աշխատանք է (տես §E հարց 1)։**
2. **Խանութում արդեն կա հաճախորդի հաշվի ենթակառուցվածք**, որը ձեր համատեքստին հակասում է. `users.role ENUM('user','manager','courier','admin')`, Google OAuth (`googleId`, `oauth_sessions`), `/profile` (orders, reviews), `/user/email-change/*`, `/orders/my`, `/review` (user_id-ով), `/auth/*`։ Սա ցանկալի է հանել/անջատել (Փուլ 2)՝ ձեր հաստատմամբ։
3. **Այս մեքենայի MySQL-ը (5.7.24, DB `plus_minus`) իրական dev DB է** (20 ապրանք, 0 պատվեր, 1 user)։ Հասանելի եղավ միայն SELECT/SHOW։ Boot-ի `sync()`/retention-ը վտանգավոր էին (տես Data/D3), ուստի API-ը գործարկվեց `NODE_ENV=test`, դատարկ Redis (in-memory), `DB_SYNC_ALTER=false`։ Պատվեր չի ստեղծվել։
4. Չափումները **localhost-ում են, MySQL local, Redis-ի փոխարեն in-memory cache**. API թվերը «ստորին սահման» են, իրական ցանցով/հոստինգով ավելի բարձր կլինեն։ Lighthouse-ը՝ ստանդարտ simulated throttling (mobile = Slow 4G + 4× CPU), headless Chrome, 1 անցում/էջ (շեղում ±5–10 միավոր հնարավոր է)։
5. **Hosting-ը/վճարման եղանակը կոդից հստակ չէ** (տես հարցեր)։ Docker/Nginx/CI/PM2 config repo-ում **չկա**։

## A. Տեխնիկական քարտեզ

### Stack
| Շերտ | Տարբերակ/Նկարագիր |
|---|---|
| Runtime | Node v24.22.0, npm 11.19.1, monorepo (`apps/web`, `apps/server`, `scripts/dev.mjs`), առանց workspaces (2 առանձին lockfile) |
| Web | React 19.3, TanStack Start/Router (SSR, Nitro `node-server`), Vite 8, Tailwind 4, lucide-react 1.77 — **ընդամենը 4 runtime dep** |
| API | Express 4.18, Sequelize 6 + mysql2, **CommonJS, JS (ոչ TS)** |
| DB | MySQL 5.7.24 (EOL 2023-10) |
| Cache/Queue | Redis (`redis` 5, `bull` 4 email worker), fallback՝ in-memory Map |
| Auth | Սեփական cookie session (`session_token`+`session_sig`), `@node-rs/argon2` + bcryptjs legacy, TOTP MFA (սեփական `utils/totp.js`), CSRF (սեփական), Google OAuth |
| Այլ | sharp (նկարներ), nodemailer, sanitize-html, helmet, hpp, express-rate-limit(+redis store), express-fileupload |
| Tests | Jest (server) — 6 suite / 36 թեստ. **Web-ում թեստեր չկան, E2E չկա, ESLint/Prettier կոնֆիգ չկա** |

### Route-եր (web, `apps/web/src/routes`)
`/` · `/shop` · `/product/$productId` · `/cart` (checkout-ը **modal** է cart-ում, առանձին `/checkout` էջ չկա) · `/wishlist` · `/admin` (index, login, orders, products, categories, customers, discounts, analytics, notifications, settings)։ **Admin-ը նույն origin-ում, `/admin` ճանապարհին (ստանդարտ, չթաքցված)։** Չկան՝ `/category/...` էջեր (կատեգորիան `/shop` query-ով), 404 էջ, privacy/terms, sitemap, robots.

### API (`/api/v1`)
- Հանրային՝ `GET health`, `products`, `products/by-ids`, `products/:id`, `categories`, `deals`, `hero-slides`, `promo-banners`, `promo-codes` (validate), `site-settings`, `about-settings`, `faq`, `contact`, `image/*`, `review`; `POST orders`; `GET orders/track/:orderNumber`
- Auth/user՝ `user/csrf-token`, `auth/signIn|token|me|logout|logout-all|updateMyPassword|updateme|avatar`, `auth/mfa/*`, `user/email-change/*`, `profile/*`, `orders/my`
- Admin (role=admin)՝ `orders` (GET list/:id, PATCH `:id/status`, DELETE), products/categories/deals/hero/promo CRUD, `admin/analytics`, `admin-menu`, `user` CRUD
- Չմոնտաժված՝ `adminDb`, `security` router-ներ։

### DB սխեմա (25 աղյուսակ, տվյալներ՝ products 20, categories 8, subcategories 17, deals 4, files 88, users 1, orders 0)
Գները/գումարները **INT (ՀՀ դրամ, ամբողջ)** — ճիշտ, float չկա։ `orders` (+`order_items` snapshot-ով՝ name/price/qty), `idempotencyKey`/`trackingToken` UNIQUE, `statusHistory` JSON, `deletedAt`։ Migration-ը (`20261127_phase1_...`) **կիրառված է** DB-ում (սյուները/ինդեքսները առկա են)։ `SequelizeMeta` **չկա** → migration framework չի օգտագործվում, սխեման ստեղծվում է `sync()`-ով։ Status ENUM-ը՝ հայերեն արժեքներ։

### Արտաքին ծառայություններ
SMTP (Email) + SendPulse (2-րդ mailer), Telegram bot (admin ծանուցում), Google OAuth/Maps, Redis։ **Վճարային gateway՝ չկա։** SMS/CDN/object-storage՝ չկա (նկարները՝ server `public/images`, 88 webp, 6 418 KB)։

### Env փոփոխականներ (միայն անուններ)
`.env.example`-ում՝ PORT, NODE_ENV, DB_NAME/USERNAME/PASSWORD/HOST/PORT, JWT_SECRET, JWT_EXPIRES_IN, CSRF_SECRET, REDIS_URL, SERVER_URL, CLIENT_URL, ADMIN_URL, FRONTEND_URL, GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI, EMAIL_FROM_NAME/FROM_EMAIL/HOST/PORT/USERNAME/PASSWORD, SENDPULSE_HOST/PORT/USERNAME/PASSWORD, ADMIN_NOTIFICATION_EMAIL, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID։
Կոդում օգտագործվում, բայց **օրինակում չկան՝** DB_POOL_MAX/MIN, DB_SYNC_ON_BOOT, DB_SYNC_ALTER, REDIS_SOCKET, RUNNING_IN_DOCKER, ADMIN_EMAIL, ADMIN_PASSWORD, GOOGLE_ALLOWED_DOMAINS, ALLOW_PROD_SEED_ALTER, API_PROXY_TARGET, VITE_MEDIA_BASE։ `.env`-ը git-ում չէ (ստուգված `git ls-files`), պարունակում է 30 փոփոխական (արժեքներ չեն կարդացվել/տպվել)։

### Deploy
Ոչ մի deploy artifact (Dockerfile/CI/nginx/pm2/systemd)։ Web-ը՝ `node .output/server/index.mjs` (Nitro) որը proxy-ում է `/api` և `/images` Express-ին։

## B. Բիզնես հոսքերի քարտեզ

| Քայլ | Ինչպես է աշխատում հիմա | Որտեղ է կոտրվում/թույլ |
|---|---|---|
| Ապրանքի դիտում | `GET /products` վերադարձնում է **բոլոր** ակտիվ ապրանքները (cache-ում), filter/sort/pagination՝ JS-ով հիշողության մեջ (`product.service.js:114,151,194`) | 20 ապրանքի համար OK; մեծ կատալոգում՝ խնդիր։ Ապրանքի `image` դաշտը API-ում դատարկ նմուշի վրա (նկարները `files` աղյուսակից) — պետք է հաստատել UI-ում |
| Զամբյուղ | Browser-ում (localStorage, zustand-նման store)։ Գնի/պաշարի թարմացում cart բեռնելիս — **չի ստուգվել runtime-ում** | Սերվերը վերահաշվում է ամեն ինչ checkout-ում (✓), բայց UI-ն կարող է ցույց տալ հնացած գին |
| Պատվեր (create) | `POST /orders`՝ CSRF + orderLimiter։ Տրանզակցիա, `FOR UPDATE` lock աճող id-ով, stock-ի ստուգում/նվազեցում, գինը DB-ից, promo lock, order_items snapshot ✓ | (1) idempotency check-ը **տրանզակցիայից դուրս** է → 2 զուգահեռ հարցում → unique violation → 500/409 փոխարեն նույն պատվերի վերադարձի։ (2) **Web-ը idempotencyKey չի ուղարկում** (`orderService.ts`)։ (3) Deal-ի `endsAt` չի ստուգվում։ (4) Order number `PM-6թիվ` (900k տարբերակ) + fallback կարող է բախվել։ (5) CAPTCHA/honeypot չկա, միայն rate limit։ (6) phone/address **բաց տեքստով** DB-ում։ (7) `paymentMethod` card|cash, երկուսում `pending` — gateway չկա |
| Վճարում | Չկա։ «card» = միայն նշում | Բիզնես-որոշում՝ POS թե առցանց |
| Հաստատում հաճախորդին | Email-ի դաշտ checkout-ում չկա → հաճախորդին ծանուցում չկա։ Tracking-ը՝ `/orders/track/:orderNumber` | Tracking-ը ընդունում է **կարճ order number** (`PM-123456`) և վերադարձնում address/location → PII արտահոսք brute-force-ով։ Չկոմիտված աշխատանքը (OTP) դա փորձում է լուծել, բայց կոտրված է (§0.1) |
| Admin մշակում | `PATCH /orders/:id/status`՝ ցանկացած ոչ-terminal → ցանկացած ստատուս; terminal (Առաքված/Չեղարկված) փոփոխման արգելք; cancel-ը վերականգնում է stock+promo; soft delete ✓; statusHistory ✓ | State machine-ի matrix չկա (օր. «Ընդունված→Առաքված» բաց թողնելով ճանապարհը թույլատրված է); `paymentStatus` ազատ փոփոխվում է; delete-ի confirm/audit log չկա; ով ինչ փոխեց (adminId) historyում չի գրվում |
| Ծանուցում admin-ին | `notifyNewOrder` Telegram + Bull email, non-blocking | Չափված չէ (credentials չկան/չեն օգտագործվել)։ Telegram հաղորդագրությունում `escape()` կա ✓ |

## C. Բացահայտված խնդիրներ

Ծավալ՝ S ≤ 0.5օր · M 1–2օր · L 3–5օր · XL > 1 շաբաթ։ (Տողերը՝ ընթացիկ working tree-ի)

### Critical
| # | Կատ. | Ֆայլ:տող | Նկարագրություն | Լուծում | Ծավալ |
|---|---|---|---|---|---|
| C1 | Bugs/DevOps | `routes/order.js:14` ↔ `controllers/order.js` | Չկոմիտված կիսատ փոփոխություն → server-ը չի բարձրանում (ապացույց՝ գործարկման crash) | Որոշել՝ ավարտել OTP-tracking-ը (route-եր + թեստ), թե revert; չկոմիտել կոտրված վիճակ | S–M |
| C2 | Security | `routes/auth.js`, `middleware/authenticate.js:257` | Admin MFA **կամընտիր** է (`if (!mfaEnabledAt) return next()`), step-up-ը չի գործում առանց enroll-ի։ Admin-ը `/admin` ստանդարտ ճանապարհով, առանց IP allowlist-ի | Պարտադիր MFA բոլոր admin-ների համար, առանձին թաքնված path/domain, Cloudflare Access/IP allowlist | M |
| C3 | Security/PII | `order.service.js:357–401`, `routes/order.js:13` | Tracking-ը ըստ կարճ order number-ի՝ address/GPS/items վերադարձնում է առանց գաղտնի credential | Միայն երկար պատահական token (տրված հաստատված հոսքով), PII-ի նվազեցում պատասխանում | M |

### High
| # | Կատ. | Ֆայլ:տող | Նկարագրություն | Լուծում | Ծավալ |
|---|---|---|---|---|---|
| H1 | Security | `utils/password.js` | Argon2id՝ m=19 456 KiB (19MB), t=2 — **պահանջից ցածր** (≥64MB, t≥3) | Բարձրացնել, rehash-on-login արդեն կա | S |
| H2 | Security | `web` (Nitro), չափում | **Web-ի պատասխաններում 0 security header** (CSP, HSTS, XCTO, Referrer, Permissions, frame-ancestors) — headers միայն API-ում։ HTML-ը **gzip/br-ով չի սեղմվում** (326 KB անսեղմ) | Nitro routeRules/middleware՝ headers + nonce-CSP + compression կամ reverse proxy | M |
| H3 | Security | `security/helmet.js:7-17` | API CSP-ն թույլ է տալիս cdnjs/jsdelivr/firebaseio/`https:` img (ավելորդ), ոչ nonce | Սեղմել allowlist-ը | S |
| H4 | Security/Data | `models/order.js`, `phone/address` | PII բաց տեքստով, retention policy չկա, view/export audit log չկա | AES-256-GCM դաշտային կոդավորում + blind index որոնման համար, retention, audit | L |
| H5 | Bugs | `order.service.js:80–89, 263–304` | Idempotency race (TOCTOU) + web key չի ուղարկում + soft-deleted order-ի key-ը մնում է | Key-ը ստուգել lock-ով/catch unique error → վերադարձնել գոյություն ունեցողը; UI-ում key-ի lifecycle | S–M |
| H6 | Data/DevOps | DB `information_schema` | Կրկնվող UNIQUE ինդեքսներ `sync({alter:true})`-ից՝ `products.slug` ×7, `sku` ×7, `categories.slug` ×7, `orders.orderNumber` ×7, `oauth_sessions.session_token_hash` ×7 և այլն (~60 ավելորդ ինդեքս)։ Գրելու արագություն ↓, MySQL-ի 64 ինդեքսի սահմանին մոտենալ | Migration-ով հեռացնել (backup + rollback, **ձեր թույլտվությամբ**), `sync` անջատել | M |
| H7 | Data/DevOps | `utils/server.js:38-49` | Non-production boot-ում `sync()` (+`alter` եթե `DB_SYNC_ALTER=true`, որը ձեր `.env`-ում կա) և retention sweep (`destroy` login_attempts>30օր, security_events>90օր, sessions) | Migration framework (umzug/sequelize-cli), sync-ը հանել | M |
| H8 | Security | `app.js:65-84` | express-fileupload 25MB/ֆայլ, 10 ֆայլ; magic bytes/EXIF ստուգում `File.js`-ում ամբողջությամբ չի հաստատվել (sharp կա) | Ստուգել/ուժեղացնել (file-type, EXIF strip, size 5MB) | M |
| H9 | Security | `package.json` server | `npm audit`՝ 22 moderate (full), **3 moderate prod**՝ `bull→uuid`, `sequelize→uuid` (GHSA-w5hq-g745-h8pq)։ Critical/High՝ 0։ Web՝ 0 | Bull→BullMQ կամ uuid override; sequelize patch | S–M |
| H10 | Perf | Lighthouse | **Mobile LCP 8.8–9.1 s** գլխ./shop/product (նպատակ <2.5s); Perf 61–72 | Տես Perf բաժինը | L |
| H11 | Business | `order.service.js:159-171` | Deal `endsAt` չի ստուգվում (միայն `isActive`) — ժամկետանց զեղչով վաճառք | Ստուգել ժամկետը + թեստ | S |
| H12 | Security | `app.js:21-24`, `/admin` static | Honeypot/tarpit/IP risk score/WAF integration **չկա**; ipBlacklist-ը կա, բայց պարզ | Փուլ 2 | L |

### Medium
| # | Կատ. | Նկարագրություն | Լուծում | Ծավալ |
|---|---|---|---|---|
| M1 | Bugs | Order state machine չկա (ազատ անցումներ, `paymentStatus` ազատ) | Matrix + թեստ + `changedBy` historyում | M |
| M2 | Data | Order number 6 թիվ, check-then-insert + fallback բախումի ռիսկ | Գերբնական `crypto` base32 8–10 նիշ + unique retry | S |
| M3 | Security | Session-ը կապված է IP-ին fingerprint-ում (`authenticate.js:145`) → admin-ը մոբայլ ցանցում դուրս կընկնի | UA binding-ը բավական, IP-ը հանել/փափկել | S |
| M4 | Security | Հաճախորդի հաշվի ֆունկցիաներ (օր. `/auth`, `/profile`, `/review`, `/orders/my`, `email-change`, Google OAuth) | Հեռացնել/անջատել՝ հաստատումից հետո | M |
| M5 | Perf | `/products`-ը վերադարձնում է ամբողջ կատալոգը (30.8 KB gzip 20 ապրանքի համար), in-memory filter | Server-side pagination (կատալոգի աճի դեպքում) | M |
| M6 | Perf | Նկարներ՝ webp 6.4 MB/88 ֆայլ, Lighthouse `image-delivery` ~167 KiB խնայողություն, srcset/AVIF չկա, `logo.png` 157 KB | srcset/sizes, preload LCP, logo→webp/svg | M |
| M7 | Perf | `lucide-react` server bundle 1 MB, `index` client chunk 374 KB (117 KB gz); `unused-javascript` 187 KiB; render-blocking 1020 ms (CSS 94 KB + fonts) | Selective icon import, split, critical CSS, self-host fonts | M |
| M8 | SEO | `/robots.txt`, `/sitemap.xml` → 404; `/cart`-ի SEO 63 (`is-crawlable`, noindex-ը նախատեսված, OK); canonical/JSON-LD/hreflang — չստուգված՝ պետք է Փուլ 4-ում | Փուլ 4 | M |
| M9 | A11y | Lighthouse a11y 91–96. `color-contrast`, `target-size`, `label-content-name-mismatch` ձախողվում են | Փուլ 5 | M |
| M10 | Code quality | Web-ում 0 թեստ; lint/prettier չկա; 19 `console.log`; server-ը JS առանց typecheck | ESLint+Prettier, Playwright, Vitest | L |
| M11 | DevOps | CI, Dockerfile, process manager, backup, monitoring/Sentry — **ոչինչ չկա** | Փուլ 6–8 | XL |
| M12 | Data | MySQL 5.7 EOL | Պլանավորել 8.0 | M |
| M13 | Security | `/api` CORS-ը թույլ է տալիս «no Origin» (curl-ն ու mobile) — OK, բայց credentials=true; ստուգել prod allowlist | Ստուգել prod env | S |

### Low
- L1 `.env.example`-ում 11 բացակայող փոփոխական (վերևում)։ S
- L2 `npm start` server-ում = nodemon (չպետք է prod-ում)։ S
- L3 `time: "${Date.now()-req.time} ms"` դաշտը admin API-ում (տեխ. տվյալ դուրս է գալիս)։ S
- L4 `X-Powered-By` անջատված ✓, `Server` header — չկա ✓ (ստուգված), `/.env` և `/admin` API-ում 404 ✓։
- L5 Web `lang` ատրիբուտ/hy տեքստեր՝ ստուգել Փուլ 5-ում։

## D. Չափումների baseline

### D1. Lighthouse (HEAD server + ընթացիկ web build, localhost:5050, headless Chrome, 1 անցում)
| Էջ | Mode | Perf | A11y | BP | SEO | LCP | FCP | TBT | CLS | Server resp. | Քաշ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Գլխավոր `/` | mobile | **67** | 92 | 100 | 100 | **8.9 s** | 3.3 s | 110 ms | 0.023 | 110 ms | 1 606 KB |
| | desktop | 86 | 92 | 100 | 100 | 2.2 s | 0.9 s | 50 ms | 0.002 | 50 ms | 2 204 KB |
| Կատալոգ `/shop` | mobile | **61** | 91 | 100 | 100 | **8.8 s** | 3.3 s | 320 ms | 0 | 50 ms | 1 600 KB |
| | desktop | 79 | 91 | 100 | 100 | 1.8 s | 0.9 s | 250 ms | 0.002 | 100 ms | 2 469 KB |
| Ապրանք `/product/gyumri-lavash` | mobile | **72** | 92 | 100 | 100 | **9.1 s** | 2.1 s | 50 ms | 0 | 40 ms | 1 488 KB |
| | desktop | 93 | 92 | 100 | 100 | 1.6 s | 0.6 s | 0 | 0.002 | 40 ms | 1 488 KB |
| Զամբյուղ `/cart` | mobile | **77** | 96 | 100 | **63** | **5.8 s** | 2.0 s | 10 ms | 0.002 | 20 ms | 859 KB |
| | desktop | 96 | 96 | 100 | 63 | 1.3 s | 0.7 s | 0 | 0.009 | 30 ms | 860 KB |

Checkout-ը modal է `/cart`-ում → առանձին էջ չկա (չափվել է cart-ը)։ **INP-ը lab-ում չի չափվում** (TBT-ն proxy է; field տվյալ չկա — կպահանջի RUM/web-vitals Փուլ 6-ում)։ Mobile LCP-ի հիմնական պատճառները՝ render-blocking CSS/fonts (≈1.0 s), image delivery, անսեղմ HTML (326 KB); LCP տարրը հստակ չի նույնականացվել (Փուլ 3-ի առաջին քայլը)։ Անգամ TTFB-ն (20–110 ms localhost) խնդիր չէ։

### D2. Bundle (web production build)
- Client JS ընդամենը ≈ 759 KiB, CSS 92 KiB։ Խոշորագույն՝ `index` 374 KB (117 KB gzip), `link` 63 KB, `admin.settings` 43 KB, `admin.discounts` 31 KB, `cart` 28 KB։ **Admin chunks-ը առանձին են (route-based split ✓)**։
- Ամենածանր dependency-ները՝ `@tanstack/react-router` (server 708 KB), `lucide-react` (server 1 007 KB, 179 KB gz), react-dom։ Չօգտագործվող dep-ներ չկան (4 runtime)։
- Նկարներ՝ server `public/images` 88 webp = 6 418 KB; web `public` = favicon.png + logo.png (157 KB)։ Lighthouse page weight 0.86–2.5 MB։

### D3. API latency (HEAD server, localhost, 40 հարց./endpoint, 5 warm-up, in-memory cache)
| Endpoint | p50 | p95 | Չափ (gzip) |
|---|---|---|---|
| GET /health | 4.0 ms | 5.8 ms | 0.1 KB |
| GET /products | 4.3 ms | 9.1 ms | 30.8 KB |
| GET /products/:id | 9.1 ms | 10.6 ms | 3.2 KB |
| GET /categories | 3.0 ms | 4.0 ms | 3.5 KB |
| GET /deals | 3.0 ms | 3.6 ms | 1.6 KB |
| GET /hero-slides | 2.9 ms | 5.6 ms | 1.2 KB |
| GET /promo-banners | 2.8 ms | 4.0 ms | 1.1 KB |
| GET /site-settings | 2.6 ms | 3.1 ms | 0.2 KB |
| WEB SSR `/` | 39 ms | 46 ms | 331 KB (անսեղմ) |
| WEB SSR `/shop` | 32 ms | 35 ms | 323 KB |
| WEB SSR `/product/:id` | 21 ms | 23 ms | 91 KB |
| WEB SSR `/cart` | 12 ms | 16 ms | 59 KB |

**Չի չափվել (գրավոր)՝** `POST /orders` (գրում է DB-ում, ձեր dev տվյալների վրա չեմ արել), admin endpoint-ներ (login+MFA պետք է), բեռնվածքի թեստ (concurrency)։ GET-երը արագ են փոքր տվյալների վրա (20 ապրանք) — **կատալոգի մասշտաբայնությունը չի ապացուցվել**։

### D4. DB
- Աղյուսակների չափ՝ ամենամեծը `products` 368 KB, `oauth_sessions` 224 KB, `orders` 224 KB (դատարկ՝ ինդեքսների պատճառով), ընդհանուր < 3 MB։ Slow query չկա (տվյալ քիչ է), EXPLAIN-ով հիմնավորված ինդեքս-ավելացում հիմա անիմաստ է։
- **Ավելորդ ինդեքսներ՝** H6։ Բացակայող ինդեքսներ՝ `orders(status,createdAt)` admin ցանկի համար (դեռ կարիք չկա), `order_items(orderId)` ✓ կա, `orders.phone` (LIKE `%…%` ինդեքս չի օգտագործի)։
- N+1՝ `order.service.js:132` — ամեն item-ի համար առանձին `Product.findOne` (ի լրումն հետագա `findAll`); ≤100 item, M-նշանակություն։ Admin ցանկի N+1 չի ստուգվել։
- Boot side effects՝ H7։

### D5. Dependencies
- server: 22 moderate / 0 high / 0 critical (prod-only՝ 3 moderate՝ `uuid`՝ `bull`, `sequelize` միջոցով)։ web՝ 0։ Server `package.json`-ում jest `^30`, տեղադրված `29.7.0` (lockfile-ը չհամընկնում է)։
- Git history՝ `.env`/`.pem`/`.sql` ֆայլեր երբեք չեն commit արվել (`git log --all --diff-filter=A`)։ Pattern որոնում `*_TOKEN/PASSWORD/SECRET=<value>` commit-ներում՝ 0 արդյունք։ **gitleaks-ը չի գործարկվել** (չկա տեղադրված) — Փուլ 2-ում։ Tracked՝ `.env.example` (անունների) միայն։
- Tests/typecheck/build (HEAD): server `jest` 36/36 ✓; web `tsc --noEmit` ✓ 0 սխալ; `vite build` ✓ (≈0.8 s)։ **Lint՝ չկա; E2E՝ չկա։** (Նշում. server թեստերը գործարկվել են working tree-ով, որը ներառում է կոտրված route-ը — թեստերը չեն բռնում C1-ը, ինչը ինքնին խնդիր է։)

## E. Առաջարկվող փուլերի պլան

0. **Փուլ 0.5 (նախապայման, S)՝** լուծել C1-ը (revert/ավարտել չկոմիտված tracking աշխատանքը), մաքուր baseline commit։ Smoke թեստ՝ «app-ը բարձրանում է»։
1. **Փուլ 1 — Բիզնես ճշտություն (M–L)՝** idempotency (H5), state machine (M1), deal endsAt (H11), order number (M2), PII-minimal tracking (C3), N+1, թեստեր յուրաքանչյուր bug-ի համար, admin audit log (adminId historyում), փոփոխություն՝ confirm delete-ի համար։
2. **Փուլ 2 — Անվտանգություն (L)՝** պարտադիր MFA + թաքնված admin path + Cloudflare Access (C2), Argon2 params (H1), web security headers + nonce CSP (H2/H3), PII encryption (H4), upload hardening (H8), honeypot/risk score (H12), հաճախորդի հաշվի ֆունկցիաների հեռացում (M4), gitleaks, Dependabot, `uuid` (H9)։
3. **Փուլ 3 — Արագություն (L)՝** LCP նույնականացում և շտկում (compression, critical CSS, fonts, srcset/preload), icon imports, cache headers, `/products` pagination, DB ավելորդ ինդեքսների մաքրում (H6, **backup+ձեր թույլտվությամբ**), Redis cache։ Նպատակ՝ mobile Perf ≥ 90, LCP < 2.5 s։
4. **Փուլ 4 SEO, 5 A11y/UX, 6 Monitoring (Sentry, health, backup), 7 Tests/CI, 8 Deploy, 9 Go-live checklist** — ըստ ձեր նախնական պլանի։
Migration framework (H7) — Փուլ 1-ի հետ, քանի որ բոլոր հետագա DB փոփոխությունները դրանից են կախված։

### Արտաքին որոշումներ (2–3 տարբերակ, երբ հասնենք)
- **Վճարում.** (A) միայն կանխիկ/POS առաքման ժամանակ — ամենապարզ, 0 PCI ռիսկ; (B) հայկական gateway (Idram/Ameriabank vPOS/Arca/Telcell) hosted redirect + webhook — ավելի շատ աշխատանք, ավելի շատ վաճառք; (C) A հիմա, B հետո։ Առաջարկ՝ **C**։
- **Admin պաշտպանություն.** (A) Cloudflare Access (+ MFA) — հեշտ, պահանջում է Cloudflare; (B) VPN/IP allowlist — պարզ, եթե IP-ն ստատիկ է; (C) միայն թաքնված path + MFA — թույլագույնը։ Առաջարկ՝ **A+MFA**։
- **Նկարներ/CDN.** (A) Cloudflare Images/CDN-ով server-ից; (B) object storage (R2/S3) + CDN; (C) ինչպես հիմա + sharp variants + Cache-Control։ Առաջարկ՝ **C հիմա, B-ի մասին վճռել deploy-ի ժամանակ**։

## Հարցեր ձեզ

1. **Չկոմիտված փոփոխություններ (§0.1)՝** դա ձեր աշխատանքն է (OTP-tracking, `notify.js`, CheckoutModal-ի idempotency)? Ավարտե՞մ, թե՞ revert անեմ և նորից նախագծեմ (հաճախորդն ունի՞ email/SMS tracking-ի OTP ստանալու համար — checkout-ում email չկա)։
2. **Վճարում.** «card» = առաքիչի POS, թե առցանց gateway պետք է ինտեգրել (որն)?
3. **Հաճախորդի հաշիվներ.** Հաստատո՞ւմ եք հեռացնել `/auth` (non-admin), Google OAuth, `/profile`, `/orders/my`, `/review`-ի user-կախվածությունը, `email-change`, `user/courier/manager` ռոլերը (թողնել owner/manager/support)։ `/review`-ը պետք է մնա՞ անանուն (արժեքների հետ)։
4. **Tracking.** Ի՞նչ credential — երկար token հղումով (SMS/Telegram-ով հաճախորդին), թե հեռախոս+OTP? Ի՞նչ տվյալ ցույց տալ (GPS/ճշգրիտ հասցե՞)։
5. **Hosting.** Որտե՞ղ է/լինելու prod (VPS/Docker/PaaS), domain, Cloudflare օգտագործվո՞ւմ է։ Staging կա՞։
6. **DB.** Թույլատրո՞ւմ եք Փուլ 1/3-ում migration framework-ի ներդրում և ավելորդ ինդեքսների հեռացում dev DB-ում (ես նախ `mysqldump` backup կանեմ)։ Արտադրական DB-ն առանձի՞ն է (այս 20 ապրանքը իրակա՞ն են)։
7. **MFA.** Պարտադիր TOTP բոլոր admin-ների համար՝ այո՞ (և recovery codes պահպանման քայլ)։ Քանի admin կա/կլինի։
8. **Ծանուցումներ.** Telegram, email, թե երկուսը՞ — և կա՞ աշխատող bot/SMTP՝ թեստելու համար (չկար ապացույց)։
9. **Լեզուներ.** Միայն հայերե՞ն է, թե հայ/ռուս/անգլ նախատեսվում է (hreflang)։
10. **Կոդի լեզու.** Server-ը JS է. պետք է արդյոք աստիճանաբար TypeScript (L ծավալ), թե՞ մնանք JS + JSDoc/lint։
11. **Port 5000-ի վրա աշխատում է ձեր dev web-ը** — ես այն չեմ դիպել։ Ես չափել եմ առանձին՝ 5050/3300։

---
**Փուլի սահման.** Սա միայն audit է։ Կանգ եմ առնում և սպասում եմ ձեր հաստատմանը (և վերևի հարցերի պատասխաններին) նախքան որևէ կոդի/DB փոփոխություն։
