# Bakso Lintang Smart Stock & Business Intelligence

Aplikasi web berbasis **Next.js App Router (full-stack)** untuk membantu UMKM kuliner mengoptimalkan perencanaan kebutuhan bahan baku (BOM), *time-series forecasting*, serta analisis tren harga dan kuliner menggunakan **Supabase PostgreSQL** dan **Gemini AI**.

- **Repository Utama:** `https://github.com/ElcharCyber/LintangBakso.git`
- **Deployment (Vercel):** `https://lintang-bakso.vercel.app/`
- **Repository AI:** `https://github.com/Cachedips/bakso-lintang-ai.git`
- **Repository DS:** `https://github.com/Kartika-Nur-Savira/lintang-bakso.git`

## Pembagian Tugas & Modul

| Bagian | Peran & Cakupan | Lokasi / Modul di Repo |
|---|---|---|
| **Frontend & Integrasi** | UI halaman (`owner` & `kitchen_staff`), komponen, *hooks* pemanggil `/api/*`, penanganan sesi/error/fallback | `app/(pages)/`, `components/`, `hooks/`, `public/`, `proxy.ts`, `lib/mocks/`, `lib/mock-data.ts`, `lib/types.ts` |
| **Backend (API & Database)** | *Route handler* REST, validasi skema, logika bisnis, migrasi/RLS Supabase, *cron* harian (tanpa urusan integrasi UI) | `app/api/`, `lib/services/`, `lib/validations/`, `lib/supabase/`, `supabase/`, `lib/api-helpers.ts`, `lib/ai.ts`, `lib/bom-demand.ts` |
| **Submodule AI** | Eksperimen/layanan dan modul AI terkait proyek | `bakso-lintang-ai/` (lihat `.gitmodules`) |
| **Submodule Data Science (DS)** | Pengembangan/modul *forecasting* & artefak DS terkait proyek | `lintang-bakso/` (lihat `.gitmodules`), `app/main.py`, `simulate-forecast.cjs` |

## Fitur Utama & Penjelasannya

| Fitur | Penjelasan | Role / Akses |
|---|---|---|
| **Autentikasi & Manajemen Sesi** | Login, logout, registrasi, penjagaan sesi halaman di `proxy.ts`, serta pembatasan akses berbasis peran (`owner` dan `kitchen_staff`) di *route* API. | Publik / `owner` / `kitchen_staff` |
| **Dashboard Operasional & Bisnis** | Menyajikan ringkasan omzet, porsi, grafik penjualan, jam sibuk, prediksi menu, tren pasar, dan ringkasan belanja pintar. Tampilan *owner* fokus ke analitik; tampilan *kitchen_staff* fokus ke tugas harian. | `owner`, `kitchen_staff` |
| **Upload Penjualan (Penjualan APOS)** | Unggah laporan penjualan format CSV/XLSX (pendekatan *zero-integration*), deteksi duplikat file (SHA-256), validasi kolom/menu, serta riwayat dan pratinjau hasil *upload*. | `owner` |
| **Proyeksi Demand (H+1 s/d H+7)** | Prediksi permintaan porsi per menu untuk 7 hari ke depan (dengan *fallback* aman bila riwayat data masih terbatas atau belum tersedia). | `owner` |
| **Inventory & Stock Status** | Pemantauan stok bahan baku dengan status `habis`, `menipis`, dan `aman`, serta form input sisa stok fisik harian. | `owner`, `kitchen_staff` |
| **Smart Shopping List & Detail BOM** | Menghitung rekomendasi belanja bersih berdasarkan prediksi porsi × resep/BOM dikurangi sisa stok fisik, lengkap dengan rincian bahan dan *checklist* pembelian. | `owner`, `kitchen_staff` |
| **Radar Tren AI & Executive Summary** | Analisis tren harga komoditas dan tren kuliner berbasis Gemini AI (dengan *cache* & *fallback* aman saat gangguan/kuota habis) serta ringkasan eksekutif untuk *owner*. | `owner` |
| **Profil & Manajemen Staf** | Informasi profil akun aktif, riwayat aktivitas dasar, serta pengelolaan staf sesuai hak akses. | `owner`, `kitchen_staff` |
| **Daily Processing Cron** | Pemrosesan harian terjadwal (`POST /api/cron/daily-processing` dengan `CRON_SECRET`) untuk menjalankan *forecasting*, kalkulasi BOM/belanja, pembaruan tren, dan ringkasan AI secara terisolasi. | Cron / Internal |

## Struktur Folder

```text
LintangBakso/
├── app/                          # App Router Next.js (halaman, layout, dan API route handler)
│   ├── (pages)/                  # Halaman UI (dashboard, forecasting, inventory, login, profile, register, sales, shopping, trends)
│   ├── api/                      # Endpoint REST API (ai, auth, cron, forecasting, inventory, menu-ingredients, sales, shopping, staff, trends)
│   ├── favicon.ico               # Ikon tab browser
│   ├── globals.css               # Gaya CSS global
│   ├── layout.tsx                # Layout akar aplikasi
│   ├── main.py                   # Skrip/entrypoint Python tambahan (cek keterpakainnya)
│   └── page.tsx                  # Halaman masuk / pengalihan awal aplikasi
├── bakso-lintang-ai/             # Submodule AI ([https://github.com/Cachedips/bakso-lintang-ai.git](https://github.com/Cachedips/bakso-lintang-ai.git))
├── components/                   # Komponen UI per fitur (dashboard, forecasting, inventory, layout, profile, sales, shared, shopping, trends, ui)
├── docs/                         # Dokumentasi acuan (ERD, API/JSON Contract, catatan implementasi, rencana pengujian)
├── hooks/                        # Custom hooks pemanggil /api/* (termasuk use-api.ts, use-role.ts, use-sidebar.ts)
├── lib/                          # Utilitas, tipe, mock, validasi Zod, klien Supabase, dan services bisnis
├── lintang-bakso/                # Submodule Data Science ([https://github.com/Kartika-Nur-Savira/lintang-bakso.git](https://github.com/Kartika-Nur-Savira/lintang-bakso.git))
├── public/                       # Aset statis, logo, ikon, dan data demo (forecast_7_days_v4.json)
├── supabase/                     # Migrasi skema PostgreSQL (001–003), RLS, dan seed.sql
├── AGENTS.md                     # Panduan kerja untuk agen AI
├── components.json               # Konfigurasi shadcn/ui
├── database-context.json         # Konteks skema/database lokal (cek sensitivitas sebelum ZIP)
├── eslint.config.mjs             # Konfigurasi ESLint
├── next-env.d.ts                 # Deklarasi tipe bawaan Next.js
├── next.config.ts                # Konfigurasi Next.js
├── package.json                  # Daftar dependensi dan skrip npm
├── package-lock.json             # Kunci versi dependensi npm
├── postcss.config.mjs            # Konfigurasi PostCSS
├── proxy.ts                      # Penjaga sesi halaman di root (mengecualikan login/auth/cron)
├── README.md                     # Dokumentasi utama proyek
├── simulate-forecast.cjs         # Skrip simulasi forecasting
├── tsconfig.json                 # Konfigurasi TypeScript
└── vercel.json                   # Konfigurasi deployment Vercel
