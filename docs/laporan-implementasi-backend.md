# Laporan Implementasi — Bakso Lintang (Tahap 1–5)

**Proyek:** Bakso Lintang — Smart Purchasing & Business Intelligence  
**Peran Tim:** Backend mencakup **API, Database, Service, dan Cron** (tanpa integrasi UI/client); Frontend & integrasi API dikelola terpisah, sedangkan AI/Data Science berada pada submodule/modul terkait (`bakso-lintang-ai/`, `lintang-bakso/`).  
**Stack:** Next.js App Router (`16.4.6`), TypeScript (`strict`), Supabase SSR & PostgreSQL, Zod (`4.6.7`), Gemini REST API (`gemini-2.0-flash`)  
**Acuan Kontrak:** `docs/api-contract.md` (v1.1.0), `docs/JSON-Contract.json`, dan `lib/types.ts`  
**Tanggal Laporan:** 10 Desember 2026 (diselaraskan dengan struktur aktual repositori `LintangBakso`)  

---

## 0. Batas Cakupan Backend (API & Database) vs FE / AI & DS

| Bagian | Cakupan di Repo | Catatan Batas |
|---|---|---|
| **Backend (API & Database)** | `app/api/*`, `lib/services/*`, `lib/validations/*`, `lib/supabase/*`, `supabase/*`, `lib/api-helpers.ts`, `lib/ai.ts`, `lib/bom-demand.ts` | Fokus pada REST API, validasi skema, logika bisnis server, RLS/migrasi database, dan cron `POST /api/cron/daily-processing` (tanpa urusan integrasi UI). |
| **Frontend & Integrasi** | `app/(pages)/*`, `components/*`, `hooks/*`, `public/*`, `proxy.ts`, `lib/mocks/*`, `lib/mock-data.ts` | Di luar cakupan edit backend; tidak ada file UI/halaman yang diubah selama Tahap 1–5. |
| **Submodule / Modul AI & DS** | `bakso-lintang-ai/`, `lintang-bakso/` (cek `.gitmodules`), `app/main.py`, `simulate-forecast.cjs` | Terpisah dari API Next.js; sinkronkan status submodule dan keterpakain `app/main.py` sebelum submit. |

---

## 1. Ringkasan Eksekutif

Implementasi backend untuk REST API pada proyek **Bakso Lintang** telah diselesaikan melalui 5 tahapan kerja terstruktur (dengan penyelarasan modul aktual pada struktur repositori saat ini):

1. **Tahap 1:** Audit kontrak API vs service, penyusunan tipe database 13 tabel ERD, setup klien Supabase SSR/Admin, helper standar API (`apiSuccess`, `apiError`, `requireRole`), serta endpoint autentikasi (`POST /api/auth/login`, `POST /api/auth/logout`).
2. **Tahap 2:** Implementasi modul **Sales** (`GET /api/sales`, `POST /api/sales/upload` dengan parser CSV/XLSX dan cek duplikat SHA-256) serta modul **Inventory** (`GET /api/inventory`, `POST /api/inventory`).
3. **Tahap 3:** Implementasi modul **Forecasting** (`GET /api/forecasting`) dan **Smart Shopping** (`GET /api/shopping`, `GET /api/shopping/[id]`, `PATCH /api/shopping/[id]`) beserta kalkulasi detail BOM.
4. **Tahap 4:** Implementasi modul **Radar Tren AI** (`GET /api/trends` dengan cache 24 jam + Gemini `gemini-2.0-flash` + fallback aman) dan **Daily Processing Cron** (`POST /api/cron/daily-processing`) dengan 4 tahap pipeline terisolasi.
5. **Tahap 5:** Verifikasi akhir TypeScript (`npx tsc --noEmit`), ESLint (`npm run lint`), build produksi (`npx next build --webpack`), audit kepatuhan kontrak & RBAC, imutabilitas UI, serta pembuatan panduan serah terima (`docs/backend-handover.md`).

Selama seluruh tahapan, **tidak ada file komponen UI di `components/` maupun halaman di `app/(pages)/` yang diubah**.

---

## 2. Ringkasan Pekerjaan per Tahap

### Tahap 1 — Audit Kontrak, Setup Supabase SSR, Helper API & Autentikasi

#### A. Hasil Audit Ketidaksesuaian (`lib/services/*` vs `docs/JSON-Contract.json`)
- **Sales (`lib/services/sales.service.ts`):** Parameter query `startDate`, `endDate`, `category`, `page`, dan `limit` pada `getSales()` serta `FormData` (`file`, `reportDate`) pada `uploadSalesFile()` sudah sesuai kontrak; celah yang ditemukan adalah belum adanya skema validasi query `GET /api/sales` di `lib/validations/sales.schema.ts` dan pemanggilan `getSales()` tanpa filter pada `app/(pages)/sales/page.tsx`.
- **Forecasting (`lib/services/forecasting.service.ts`):** Parameter `?days=7` pada `getForecasting()` dan `getForecastingWithMeta()` sudah sesuai kontrak; celah yang ditemukan adalah stub kosong pada `lib/validations/forecasting.schema.ts` dan field opsional `summary?: ForecastingSummary` di `lib/types.ts` yang belum tercantum pada contoh JSON di `docs/JSON-Contract.json`.
- **Inventory (`lib/services/inventory.service.ts`):** `getInventory()` belum mendukung parameter opsional `category` dan `status` sesuai kontrak `GET /api/inventory`.
- **Trends (`lib/services/trends.service.ts`):** `getMarketTrends()` belum mendukung parameter opsional `refresh` (`boolean`) sesuai kontrak `GET /api/trends`.
- **Shopping (`lib/services/shopping.service.ts`):** `getShoppingList()` belum mendukung parameter opsional `date` dan `status` (`all | pending | purchased`) sesuai kontrak `GET /api/shopping`.
- **Auth (`app/(pages)/login/page.tsx`, `app/api/auth/login/route.ts`, `lib/services/auth.service.ts`):** Form login mengirim `{ identifier, password, remember }` alih-alih `{ email, password }`; implementasi awal `login/route.ts` mengembalikan `data: user` (seharusnya `data: { user }`) tanpa format `error` standar, dan `auth.service.ts` belum memetakan `created_at` → `createdAt`.

#### B. Setup Supabase, Helper API & Auth Routes
- **`lib/supabase/database.types.ts`:** Tipe `Database` untuk 13 tabel ERD (`profiles`, `upload_batches`, `menus`, `daily_sales`, `ingredients`, `daily_inventory_inputs`, `recipe_items`, `forecast_runs`, `menu_forecasts`, `executive_summaries`, `market_trends`, `purchase_lists`, `purchase_list_items`) lengkap dengan `Relationships`.
- **`lib/supabase/client.ts`, `server.ts`, `admin.ts`, & `proxy.ts`:** Klien browser (`createBrowserClient<Database>`), klien server SSR (`createServerClient<Database>`), klien admin server-only (`createAdminClient()` memakai `SUPABASE_SERVICE_ROLE_KEY`), dan `proxy.ts` bertipe `<Database>`.
- **`lib/api-helpers.ts`:**
  - `apiSuccess(data, message, status, extraMeta)` → `{ success: true, message, data, meta: { timestamp, ...extraMeta } }`.
  - `apiError(code, message, status, details)` → mendukung HTTP `400`, `401`, `403`, `404`, `409`, `422`, `500`.
  - `requireRole(allowedRoles)` → memvalidasi sesi Supabase Auth (`supabase.auth.getUser()`), memeriksa role di tabel `profiles`, dan mengembalikan `401` / `403`.
- **`POST /api/auth/login` & `POST /api/auth/logout`:**
  - `app/api/auth/login/route.ts` & `lib/services/auth.service.ts`: menerima `email` maupun `identifier`, memvalidasi dengan `validateLogin`, dan mengembalikan `200` dengan `{ user }`.
  - `app/api/auth/logout/route.ts`: diproteksi `requireRole(['owner', 'kitchen_staff'])`, menjalankan `auth.supabase.auth.signOut()`, dan mengembalikan `{ data: null }`.

---

### Tahap 2 — Modul Sales & Inventory

- **Skema & Service:**
  - `lib/validations/sales.schema.ts`: menambahkan `salesQuerySchema` (`validateSalesQuery`) dan `validateSalesUpload`.
  - `lib/validations/inventory.schema.ts`: menambahkan `inventoryQuerySchema` (`validateInventoryQuery`), validasi UUID `ingredientId`, dan validasi tanggal `YYYY-MM-DD`.
  - `lib/services/inventory.service.ts`: memperbarui `getInventory(params?: InventoryQueryParams)` untuk mendukung filter opsional `category` dan `status` tanpa memutus panggilan tanpa argumen.
- **`GET /api/sales` (`app/api/sales/route.ts`):** Proteksi `requireRole(['owner'])`, validasi query (`422`), query `daily_sales` JOIN `menus`, filter `sale_date` & `menus.category`, agregasi `summary` (`totalRevenue`, `totalPortions`), dan paginasi (`page`, `limit`).
- **`POST /api/sales/upload` (`app/api/sales/upload/route.ts` & `lib/services/upload.service.ts`):**
  - Proteksi `requireRole(['owner'])`, validasi `multipart/form-data` (`file` CSV/XLSX maks 5 MB, `reportDate` `YYYY-MM-DD`).
  - Cek duplikasi SHA-256 `file_hash` di `upload_batches` (`409 CONFLICT` jika duplikat).
  - Parser ringan bawaan Node.js untuk CSV (UTF-8 BOM, delimiter `,`/`;`, quoted fields) dan XLSX (ekstraksi ZIP + XML via `node:zlib`), validasi kolom wajib, dan pencocokan ke `menus` berdasarkan `code` atau `name`.
  - Log kegagalan (`validation_status = 'failed'`) ke `upload_batches` dengan HTTP `422` jika struktur rusak atau seluruh baris gagal; untuk file valid, menyimpan ke `upload_batches` dan `daily_sales` (dengan rollback batch bila insert sales gagal) serta mengembalikan HTTP `200`.
- **`GET` & `POST /api/inventory` (`app/api/inventory/route.ts`):**
  - Proteksi `requireRole(['owner', 'kitchen_staff'])`.
  - `GET`: menggabungkan master `ingredients` aktif dengan entri terbaru dari `daily_inventory_inputs` (`currentStock` default `0`, `lastUpdated` default `null`), menghitung status (`habis`, `menipis`, `aman`), dan mendukung filter `category` & `status`.
  - `POST`: menerima `date` maupun `stockDate` dan array `items`, memverifikasi keberadaan `ingredientId` di `ingredients` (`404 NOT_FOUND` jika tidak ada), menyimpan/memperbarui `daily_inventory_inputs` dengan `input_by = user.id`, dan mengembalikan HTTP `201`.

---

### Tahap 3 — Modul Forecasting & Smart Shopping

- **Skema & Service:**
  - `lib/validations/forecasting.schema.ts`: menambahkan `forecastingQuerySchema` (`days` bilangan bulat positif `1–90`, mendukung `1`, `7`, `30`, default `7`).
  - `lib/validations/shopping.schema.ts` & `lib/validations/purchasing.schema.ts`: validasi query `date` & `status` (`all | pending | purchased`), validasi UUID `id`, dan body `PATCH` (`{ isPurchased: boolean }`).
  - `lib/services/shopping.service.ts`: memperbarui `getShoppingList(params?: ShoppingQueryParams)` dengan filter opsional `date` dan `status`.
- **`GET /api/forecasting` (`app/api/forecasting/route.ts`):** Proteksi `requireRole(['owner'])`, mengambil `forecast_runs` terbaru (`generated_at` DESC) dan `menu_forecasts` JOIN `menus` untuk `run_id` terkait, mengelompokkan per `target_date` sesuai horizon `days`, menghitung `summary`, dan mengembalikan fallback aman HTTP `200` (`meta.isFallback = true`) jika data belum tersedia.
- **`GET /api/shopping` (`app/api/shopping/route.ts`):** Proteksi `requireRole(['owner', 'kitchen_staff'])`, mengambil `purchase_lists` (berdasarkan `date` atau daftar hari ini/mendatang dengan fallback ke terbaru) beserta `purchase_list_items` JOIN `ingredients`, memfilter item sesuai `status`, menghitung `totalEstimatedCost` & `isStockFallbackZero`, menyertakan `meta.historyLists`, serta fallback aman bila belum ada data.
- **`GET` & `PATCH /api/shopping/[id]` (`app/api/shopping/[id]/route.ts`):**
  - Proteksi `requireRole(['owner', 'kitchen_staff'])` dengan `await context.params` (Next.js 16) dan validasi UUID (`422` / `404`).
  - `GET`: menghitung `bomCalculationDetails.menuSources` dari `menu_forecasts` (`run_id` & `target_date = purchase_date`) JOIN `menus` dan `recipe_items`.
  - `PATCH`: memperbarui `purchase_list_items.is_bought` dan menyinkronkan status induk `purchase_lists.status` (`completed`, `in_progress`, atau `draft`).

---

### Tahap 4 — Modul Radar Tren AI & Cron Job Harian

- **Skema & Service:**
  - `lib/services/trends.service.ts`: memperbarui `getMarketTrends(refresh?: boolean)` untuk meneruskan `?refresh=true` saat diminta.
  - `lib/validations/trends.schema.ts`: validasi query `refresh` (`true | false`, default `false`).
  - `lib/validations/cron.schema.ts`: validasi body `{ targetDate?: YYYY-MM-DD, forceRerun?: boolean }`.
- **`lib/ai.ts` & `GET /api/trends` (`app/api/trends/route.ts`):**
  - Proteksi `requireRole(['owner'])`.
  - Membaca cache dari `market_trends` (`type = 'commodity'` / `kind = 'price'` dan `type = 'food_trend'` / `kind = 'trend'`) dan 1 record terbaru `executive_summaries`.
  - Jika `refresh=true`, cache > 24 jam, atau tabel kosong, memanggil Gemini REST API `gemini-2.0-flash` (`google_search` grounding dengan fallback ke JSON mode) untuk memperbarui tren dan menyimpannya ke database.
  - Jika `GEMINI_API_KEY` belum diset, timeout, kuota habis, atau parsing gagal, tidak melempar `500` melainkan mengembalikan cache database (atau fallback default kosong yang aman) dengan `meta.isFallback = true` dan `meta.fallbackReason`.
- **`POST /api/cron/daily-processing` (`app/api/cron/daily-processing/route.ts`, `lib/services/cron.service.ts`, `lib/services/purchasing.service.ts`):**
  - Autentikasi header `Authorization: Bearer <CRON_SECRET>` menggunakan `timingSafeEqual` (`401 UNAUTHORIZED` jika tidak valid) dan seluruh akses DB memakai `createAdminClient()`.
  - Default `targetDate` = besok WIB (`Asia/Jakarta`); menolak duplikasi (`409 CONFLICT`) bila `forceRerun !== true`, dan membersihkan data lama untuk `targetDate` bila `forceRerun === true`.
  - Menjalankan 4 tahap pipeline dengan isolasi error per tahap dan pelaporan `fallbacksTriggered`:
    1. **Forecasting:** Moving Average 7-Hari dari histori `daily_sales` 30 hari terakhir (`lower_bound` 85%, `upper_bound` 115%, `moving_average_7d_fallback` bila histori `< 28` hari) untuk H+1 s/d H+7 ke `forecast_runs` & `menu_forecasts`.
    2. **BOM Netto & Shopping List (`purchasing.service.ts`):** Mengalikan proyeksi `targetDate` dengan `recipe_items`, mengambil stok dari `daily_inventory_inputs` (`targetDate - 1` / terbaru, atau Fallback Opsi A `remaining_stock = 0` + catat ke `fallbacksTriggered`), membulatkan ke `purchase_unit`, dan menyimpan ke `purchase_lists` & `purchase_list_items`.
    3. **Market Trends:** Pembaruan via Gemini AI jika tersedia, atau fallback ke cache database.
    4. **Executive Summary:** Generasi ringkasan via Gemini AI (atau generator deterministik sebagai fallback) dan penyimpanan via `upsert` pada `run_id` di `executive_summaries`.

---

### Tahap 5 — Verifikasi Produksi, Kepatuhan Kontrak & Serah Terima

- **Penanganan `cacheComponents` Next.js 16:** Menambahkan `unstable_rethrow(error)` pada blok `catch` di `requireRole` (`lib/api-helpers.ts`) sesuai panduan Next.js agar penolakan prerender `cookies()` (`HANGING_PROMISE_REJECTION`) tidak tertangkap sebagai error `500` saat build.
- **Hasil Verifikasi (dijalankan setelah edit kode terakhir):**
  - `npx tsc --noEmit` → exit code `0` (nol error TypeScript).
  - `npm run lint` → exit code `0` (`0 errors`, 1 warning pre-existing `@next/next/no-img-element` pada `components/profile/ProfileCard.tsx`).
  - `npx next build --webpack` → exit code `0` (seluruh route API terkompilasi sebagai dynamic route `ƒ`, nol error prerendering).
  - *Catatan:*
