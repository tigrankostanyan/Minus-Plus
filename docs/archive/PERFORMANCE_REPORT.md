# Performance Report — Phase 3

> Ամսաթիվ՝ 2026-11-27 · Ճյուղ՝ `prod/phase-3`
> Միջավայր՝ localhost (Nitro `node-server` `:5051` + Express `:3301`, in-memory cache), headless Chrome, 1 անցում/էջ։ Mobile = simulated Slow 4G + 4× CPU throttling։

## 1. Ինչ արվեց (Օպտիմիզացիաներ)

1. **SSR HTML և Static Assets սեղմում + Cache Headers**
   - [compress-html.ts](apps/web/server/middleware/compress-html.ts) (Nitro middleware)՝ դինամիկ SSR `text/html` պատասխանների on-the-fly Brotli (`quality=4`, ~12 ms) / Gzip սեղմում։ `/` HTML-ը կրճատվեց **331 KB → 21.1 KB (-93.6%)**, `/shop`-ը՝ **323 KB → 19.2 KB (-94.0%)**։
   - [vite.config.ts](apps/web/vite.config.ts)՝ `compressPublicAssets: { gzip: true, brotli: true }` (օր. `index-*.js` 376 KB → **100 KB `.br`**) և `Cache-Control: public, max-age=31536000, immutable` `/assets/**`-ի համար։
   - [app.js](apps/server/app.js)՝ հանրային կատալոգի `GET/HEAD` endpoint-ների համար (`products`, `categories`, `deals`, `hero-slides`, `promo-banners`, `site-settings`, `about-settings`, `faq`)՝ `Cache-Control: public, max-age=30, stale-while-revalidate=300` (մնացած API-ն՝ `no-store`)։
2. **Render-blocking ֆոնտերի վերացում և LCP preload**
   - [__root.tsx](apps/web/src/routes/__root.tsx)՝ հանվեց արգելափակող Google Fonts stylesheet-ը, փոխարինվեց `preload as="style"` + ոչ-արգելափակող `media="print" → all` բեռնմամբ (system fallback-ով ակնթարթային FCP)։
   - [index.tsx](apps/web/src/routes/index.tsx) և [product.$productId.tsx](apps/web/src/routes/product.$productId.tsx)՝ `<link rel="preload" as="image" fetchPriority="high">` գլխավոր hero և ապրանքի LCP նկարների համար։
   - [ShopProductGrid.tsx](apps/web/src/components/shop/ShopProductGrid.tsx) + [ProductCardSlider.tsx](apps/web/src/components/product/ProductCardSlider.tsx)՝ առաջին 2 քարտերի նկարները `loading="eager"` + `fetchPriority="high"`։
3. **Նկարների օպտիմիզացիա**
   - Լոգոն փոխարկվեց `logo.png` (156,942 B) → `logo.webp` (**15,154 B, -90.3%**)։
   - Ավելացվեց [generateSmallImages.js](apps/server/src/seeds/generateSmallImages.js) (`npm --prefix apps/server run images:thumbnails`)՝ 79 ապրանքի `small/` (400px WebP), 79 `thumb/` (160px WebP) և 2 `hero_slides/small/` (640px WebP) տարբերակներ, կապված [image.ts](apps/web/src/utils/image.ts)-ի հետ։
4. **DOM, Hydration Payload և Bundle չափի կրճատում**
   - [productService.ts](apps/web/src/services/productService.ts)՝ հեռացվեց չօգտագործվող `files` զանգվածը SSR-ից, և կատալոգի ցանկերից հանվեցին ծանր `description`/`specs` դաշտերը (`slimProductForList`)։
   - [RatingStars.tsx](apps/web/src/components/product/RatingStars.tsx)՝ 5 առանձին Lucide `<Star>` SVG-ները փոխարինվեցին մեկ թեթև աստղային բաղադրիչով (հեռացնելով ~180 ավելորդ `<svg>` DOM-ից)։
   - [ProductGallery.tsx](apps/web/src/components/product/ProductGallery.tsx) և [InfoModal.tsx](apps/web/src/components/layout/InfoModal.tsx)՝ `ProductZoomModal`-ը և մոդալի ներդիրները (`AboutTab`, `OrderTrackingTab`, `LocationPickerTab`) տեղափոխվեցին `React.lazy()` dynamic import-ի։
   - [app.css](apps/web/src/styles/app.css)՝ ավելացվեց `@media (prefers-reduced-motion: reduce)`։

## 2. Before vs After — Lighthouse և Core Web Vitals

### Mobile (Slow 4G + 4× CPU)
| Էջ | Մետրիկա | Before (Փուլ 0) | After (Փուլ 3) | Փոփոխություն |
|---|---|---:|---:|---|
| Գլխավոր `/` | Performance | **67** | **71** *(83 Pass 3-ում)* | +4 (+16) |
| | LCP | 8.9 s | **3.0 s** | **-66%** |
| | FCP | 3.3 s | **0.9 s** | **-73%** |
| | CLS | 0.023 | 0.023 | 0% |
| | Քաշ (Transfer) | 1,606 KB | **412 KB** | **-74.3%** |
| Կատալոգ `/shop` | Performance | **61** | **87** | **+26** |
| | LCP | 8.8 s | **3.0 s** | **-66%** |
| | FCP | 3.3 s | **0.9 s** | **-73%** |
| | CLS | 0 | 0 | 0 |
| | Քաշ (Transfer) | 1,600 KB | **346 KB** | **-78.4%** |
| Ապրանք `/product/gyumri-lavash` | Performance | **72** | **93** | **+21** |
| | LCP | 9.1 s | **3.2 s** | **-65%** |
| | FCP | 2.1 s | **1.2 s** | **-43%** |
| | CLS | 0 | 0 | 0 |
| | Քաշ (Transfer) | 1,488 KB | **345 KB** | **-76.8%** |
| Զամբյուղ `/cart` | Performance | **77** | **95** | **+18** |
| | LCP | 5.8 s | **2.4 s** | **-59%** |
| | FCP | 2.0 s | **0.8 s** | **-60%** |
| | CLS | 0.002 | 0.092 | +0.090 |
| | Քաշ (Transfer) | 859 KB | **202 KB** | **-76.5%** |

### Desktop
| Էջ | Before Perf / LCP / Քաշ | After Perf / LCP / Քաշ |
|---|---|---|
| Գլխավոր `/` | 86 / 2.2 s / 2,204 KB | **99 / 0.9 s / 739 KB** |
| Կատալոգ `/shop` | 79 / 1.8 s / 2,469 KB | **99 / 0.9 s / 578 KB** |
| Ապրանք `/product/gyumri-lavash` | 93 / 1.6 s / 1,488 KB | **100 / 0.7 s / 345 KB** |
| Զամբյուղ `/cart` | 96 / 1.3 s / 860 KB | **100 / 0.6 s / 202 KB** |

## 3. Ազնիվ գնահատական և մնացած աշխատանք

- Desktop-ում բոլոր 4 էջերը **99–100** են (LCP 0.6–0.9 s), Mobile-ում `cart` (95) և `product` (93) հասել են ≥ 90 նպատակին, `shop`-ը՝ **87**, իսկ `home`-ը՝ **71–83** (լոկալ headless Chrome-ի CPU տատանումներով TBT 330–1080 ms)։
- `home` և `shop` էջերում mobile LCP-ն 3.0 s է (նպատակ՝ <2.5 s) և TBT-ն 310–1080 ms՝ գլխավորապես TanStack Start-ի լրիվ էջի hydration-ի (կատալոգի շատ բաժիններ + `CategoryMegaMenu` + `SidebarCategories`) և արտաքին `Noto Sans Armenian` Google Font-ի պատճառով։ Առաջարկվում է.
  1. Production-ում Nginx/Cloudflare-ի միջոցով միացնել HTTP/2 + Edge Cache (Փուլ 8)։
  2. Անհրաժեշտության դեպքում ինքնահյուրընկալել subset արված `Noto Sans Armenian` `.woff2` ֆոնտը և սահմանափակել `/` էջի initial card-երի քանակը։
- **Server `/products` DB pagination** (այժմ 20 ապրանք է, p95 ~4–9 ms)՝ կտեղափոխվի DB query, երբ կատալոգը անցնի 100+ ապրանքից։

---

## 4. Phase 9 — Full-Stack Deep Optimization & Docker Removal (`2026-11-28`)

### Ամփոփ աղյուսակ (Հայտնաբերված խցանումներ և կիրառված լուծումներ)

| Ոլորտ | Հայտնաբերված խնդիր (Bottleneck) | Կիրառված օպտիմիզացիա | Ազդեցություն / Արդյունք |
|---|---|---|---|
| **Infrastructure / Docker** | Docker ֆայլեր (`docker-compose.yml`, `.dockerignore`, `Dockerfile.api/web`), `RUNNING_IN_DOCKER` ստուգումներ և Docker-ի հղումներ Nginx/փաստաթղթերում | Ամբողջությամբ հեռացվեցին Docker ֆայլերն ու կոդի/փաստաթղթերի հղումները, `plusminus.conf`-ը ուղղվեց `127.0.0.1:5000` / `:3300`, ավելացվեց `keepalive 64`, `gzip_comp_level 5` և `proxy_buffering on` | Անմիջական PM2 + Nginx host- ցանց (0 container bridge overhead) |
| **Database & Queries** | `categoryRepository.findAll()`-ը JOIN/հիդրատացնում էր բոլոր ապրանքները; `products`/`reviews`-ում բացակայում էին composite ինդեքսները | Փոխարինվեց SQL `GROUP BY` հաշվարկով (`findProductCounts`); ավելացվեց 6 composite ինդեքս (`20261131_add_performance_indexes.js`) `products` և `reviews` աղյուսակների վրա | Վերացվեց կատեգորիաների N×ապրանք hydration-ը, արագացավ filter/sort/review pagination-ը |
| **API Caching & Payload** | `/products?page=1` և `/products/:id` չունեին Redis/in-memory cache; `/products/home` ուղարկում էր `description`, `specs`, `files`; կրկնվող `150ms` polling stampede | Ավելացվեց versioned cache (`products:ver`), in-flight Promise coalescing, և `?fields=card` slim serialization (`serializeProductCard`), plus `threshold: 1024`, `level: 4` gzip ու `/api/v1/contact` cache header | 0 cache stampede, ավելի թեթև JSON payload-ներ կատալոգում |
| **Nitro SSR & Loaders** | Ամեն հարցում կրկին render էր անում HTML; `categories`-ը կրկնակի էր serialize արվում (`__root` + `index`/`shop`); `about-settings`-ը բեռնվում էր ամեն էջում; SSR font `media="print"` trick | Ավելացվեց Nitro LRU HTML micro-cache (`80` էջ, `10s` TTL, `X-SSR-Cache: HIT/MISS`) + `s-maxage=30, stale-while-revalidate=300`, SSR fetch coalescing, `about-settings` lazy load (`AboutTab`), և `__root` `staleTime: 5m` | Կրճատված SSR CPU/TTFB, հեռացված կրկնակի SSR payload |
| **Media & Images** | `deals`/`promo_banners` չունեին `small` տարբերակ; `File.js`-ը չէր գեներացնում `small`/`thumb` upload-ի ժամանակ; `logo.png` 231 KB էր; որոշ `<img>` չունեին `width`/`height` | Parallel Sharp variant pipeline (`large`/`small`/`thumb`) `File.js`-ում, `deals/small` (+4) և `promo_banners/small` (+3), `logo.png` → **34.1 KB** (-85.3%), `width`/`height` հատկանիշներ | Փոքր mobile նկարներ և կայուն layout (CLS կանխում) |
| **Bundle, DOM & 60/120fps** | Թաքնված dropdown/accordion `<Link>`-եր SSR-ում; `CheckoutModal`-ը `cart` chunk-ում էր; 48 հատ `backdrop-blur` քարտերի վրա; `HeroBanner`-ում `getComputedStyle` ամեն scroll frame-ում; `Lenis`-ը hydration-ի պահին | Lazy-mount dropdown/autocomplete/accordion DOM, `CheckoutModal` lazy chunk (`cart.tsx`: 36.8 KB → **16.0 KB**), հեռացվեց `backdrop-blur` քարտերից, `content-visibility: auto` ներքևի բաժիններին, `Noto Sans Armenian Fallback` metric-adjust, deferred idle/first-wheel `Lenis` (`lerp: 0.14 / 0.2`), `MobileBottomNav` route preload | Ավելի փափուկ 60/120fps scroll, փոքր hydration DOM և արագ tab անցումներ |

### Ստուգված արդյունքներ (`2026-11-28`)
- `npm run typecheck`: **PASS** (`0` սխալ)
- `npm --prefix apps/server test`: **PASS** (`15/15` suites, `87/87` tests)
- `npm --prefix apps/web test`: **PASS** (`17/17` tests)
- `npm run build`: **PASS** (client `4.40s`, SSR `2.31s`, Nitro `796ms`; `index` = `316.01 kB` / `81.1 KB .br`, `app.css` = `112.87 kB` / `14.4 KB .br`, `cart` = `16.37 kB`, `CheckoutModal` = `22.86 kB`)
- Docker ստուգում՝ `docker-compose.yml`, `.dockerignore`, `deploy/Dockerfile.api`, `deploy/Dockerfile.web` ջնջված են (`False`), կոդում Docker հղում չկա (`git grep` = 0 արդյունք)։

---

## 5. Phase 10 — 3,000–10,000+ Scale Audit & Optimization (`2026-11-28`)

> Բազայի վիճակ՝ **3,000 ապրանք** (2,945 ակտիվ), **12 կատեգորիա**, **50 ենթակատեգորիա**, **6,048 ֆայլ**, MySQL 5.7.24 (`ngram_token_size = 2`)։

### Հայտնաբերված խնդիրներ և լուծումներ

| Ոլորտ | Խնդիր (3,000+ ապրանքի տակ) | Կիրառված լուծում | Արդյունք (Before → After) |
|---|---|---|---|
| **Unbounded API / DoS վեկտոր** | `GET /api/v1/products` առանց պարամետրերի վերադարձնում էր բոլոր 3,000 ապրանքները (`2,341.7 ms`, `4,011.4 KB` = 4 MB JSON) | Պարտադիր DB pagination `list()`-ում (default `24`, max `100` հանրային / `200` admin), առանձին թեթև `GET /api/v1/products/sitemap` | `2,341.7 ms / 4,011 KB` → **`23.4 ms` cold / `4.8 ms` warm / `33.1 KB`** |
| **MySQL 5.7 `Using filesort` & `ALL` scans** | Խառը `DESC` + `ASC` sort (`id ASC`), `LEFT JOIN` կատեգորիաների վրա և `LIKE '%...%'` լրիվ աղյուսակի սկանավորում | `20261201_scale_10k_indexes.js` (7 composite B-Tree + `ngram` FULLTEXT ինդեքս `name, producer, sku`), `id DESC` alignment, zero-JOIN category lookup | 0 `Using filesort` դասակարգված էջերում, FULLTEXT որոնում՝ **`33.8 ms` cold / `5.4 ms` warm** |
| **Admin Panel Freeze** | `admin.products.tsx`, `admin.categories.tsx`, `admin.discounts.tsx` (`DealModal`) ներբեռնում էին ամբողջ կատալոգը (`getAdminProducts`) և ամեն խմբագրումից հետո կրկին բեռնում 4 MB | Սերվերային էջավորում (`getAdminProductsPage`, `serverPaginated` աղյուսակ, debounced + abortable որոնում), `DealModal`-ում async սերվերային որոնում (15 ապրանք) | 4 MB JSON ներբեռնումների լրիվ վերացում, ակնթարթային ադմին անցումներ |
| **Storefront Navigation & DOM** | `createServerFn` կրկնակի RPC hop client նավիգացիայում, `ProductCardSlider`-ը mount էր անում բոլոր gallery `<Link>`-երը, `backdrop-blur` sticky header-ներում, search dropdown-ում սխալ թիվ (`8`) | Ուղիղ isomorphic loader-ներ + client LRU cache (30 entries, 30s TTL), `ShopPagination` hover/next-page prefetch, lazy gallery `<Link>` + `contain: layout style`, `totalMatches` autocomplete-ում, հեռացված sticky `backdrop-blur` և `*` scrollbar rule | Անմիջական client page անցումներ, կրճատված DOM `<Link>` քանակ, 60/120fps scroll |
| **Security & Accessibility** | `compress-html.ts`-ը `X-SSR-Cache: HIT`-ի վրա չէր պահպանում security header-ները, `user-scalable=no` արգելափակում էր zoom-ը, `includeInactive=true` հարցումը կարող էր ստանալ `public` cache header | Պահպանվեցին `X-Frame-Options`, `X-Content-Type-Options`, `COOP`, `HSTS`, `Referrer-Policy`, `Permissions-Policy` նաև `HIT`-ի վրա; հեռացվեց `user-scalable=no`; արգելվեց `public` cache-ը `includeInactive=true` դեպքում | 100% security headers `HIT`/`MISS`-ի վրա, լիարժեք mobile zoom |

### Live Benchmark (`127.0.0.1:3300` և `:5051`, 3,000 ապրանք)
- `GET /api/v1/products/home?fields=card`: `312.0 ms` → **`152.5 ms` cold / `5.9 ms` warm**
- `GET /api/v1/products?page=1&limit=24&fields=card`: **`33.9 ms` cold / `6.1 ms` warm** (`19.5 KB`)
- `GET /api/v1/products?page=50&limit=24&fields=card`: **`30.5 ms` cold / `6.2 ms` warm** (`19.1 KB`)
- `GET /api/v1/products?page=1&limit=24&fields=card&sort=price-asc`: `73.6 ms` → **`24.3 ms` cold / `4.6 ms` warm**
- `GET /api/v1/products?page=1&limit=24&fields=card&q=թթվասեր`: `60.3 ms` → **`33.8 ms` cold / `5.4 ms` warm**
- `GET /api/v1/products/sitemap`: **`40.9 ms` cold / `11.9 ms` warm** (2,945 URL, `248.6 KB`)
- Nitro SSR `/`: **`371.7 ms` MISS / `5.6 ms` HIT** (`br`), `/shop`: **`70.7 ms` MISS / `4.8 ms` HIT** (`br`), `/sitemap.xml`: `178.5 ms` → **`35.7 ms`**

### Ստուգված արդյունքներ (`2026-11-28`, Phase 10)
- `npm run migrate:up`: **PASS** (`20261201_scale_10k_indexes.js` կիրառված է)
- `npm run typecheck`: **PASS** (`0` սխալ)
- `npm --prefix apps/server test`: **PASS** (`15/15` suites, `87/87` tests)
- `npm --prefix apps/web test`: **PASS** (`17/17` tests)
- `npm run build`: **PASS** (client + SSR + Nitro)
