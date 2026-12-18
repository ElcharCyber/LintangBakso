# Struktur File dan Folder Bakso Lintang

**Bakso Lintang – Smart Purchasing & Business Intelligence**

Dokumen ini menjelaskan struktur proyek yang berlaku saat ini beserta tujuan setiap file dan folder. Struktur ini sejalan dengan ERD, API Contract, JSON Contract, Catatan Backend dan Frontend, serta Rencana Pengujian, dan tidak mengubah satu pun dari dokumen tersebut.

## 1. Ringkasan

| Bagian | Jumlah | Keterangan |
|---|---|---|
| Halaman (`page.tsx`) | 10 | Ditambah 1 `layout.tsx` untuk area login |
| Route API (`route.ts`) | 10 | Melayani 12 endpoint sesuai contract |
| Service | 10 | Logika bisnis dan query |
| Schema validasi | 7 | Satu per area endpoint |
| Hook | 8 | `use-api` + hook per fitur + 2 hook UI |
| Tabel database | 13 | Sesuai ERD, dibuat lewat 3 migrasi |

## 2. Struktur dengan Tujuan

```text
bakso-lintang/
│
├── app/
│   ├── (pages)/                                   # halaman yang dilihat pengguna
│   │   ├── dashboard/page.tsx                     # ringkasan bisnis (owner)
│   │   ├── forbidden/page.tsx                     # halaman 403, akses ditolak
│   │   ├── forecasting/page.tsx                   # prediksi penjualan 7 hari (owner)
│   │   ├── inventory/page.tsx                     # stok bahan dan input stok fisik
│   │   ├── login/page.tsx                         # login pengguna
│   │   ├── profile/page.tsx                       # profil akun (tampilan saja)
│   │   ├── sales/page.tsx                         # riwayat penjualan dan upload APOS (owner)
│   │   ├── shopping/
│   │   │   ├── page.tsx                           # daftar belanja
│   │   │   └── [id]/page.tsx                      # detail item dan perhitungan BOM
│   │   ├── trends/page.tsx                        # tren harga dan ringkasan eksekutif (owner)
│   │   └── layout.tsx                             # kerangka area setelah login
│   │
│   ├── api/                                       # 10 route.ts untuk 12 endpoint
│   │   ├── auth/
│   │   │   ├── login/route.ts                     # POST login
│   │   │   └── logout/route.ts                    # POST logout
│   │   ├── cron/daily-processing/route.ts         # POST proses harian (CRON_SECRET)
│   │   ├── forecasting/route.ts                   # GET hasil forecasting
│   │   ├── inventory/route.ts                     # GET stok, POST input stok
│   │   ├── sales/
│   │   │   ├── route.ts                           # GET data penjualan
│   │   │   └── upload/route.ts                    # POST upload laporan APOS
│   │   ├── shopping/
│   │   │   ├── route.ts                           # GET daftar belanja
│   │   │   └── [id]/route.ts                      # GET detail, PATCH checklist beli
│   │   └── trends/route.ts                        # GET tren dan ringkasan AI
│   │
│   ├── favicon.ico                                # ikon tab browser
│   ├── globals.css                                # gaya global
│   ├── layout.tsx                                 # layout akar aplikasi
│   └── page.tsx                                   # arahkan ke /login atau /dashboard
│
├── components/                                    # tampilan saja, tanpa akses database
│   ├── dashboard/
│   │   ├── AIExecutiveSummary.tsx                 # ringkasan eksekutif AI
│   │   ├── CategorySalesChart.tsx                 # grafik penjualan per kategori
│   │   ├── DailySalesChart.tsx                    # grafik penjualan harian
│   │   ├── DashboardFilters.tsx                   # filter tanggal dan kategori
│   │   ├── MarketTrendSection.tsx                 # bagian tren pasar
│   │   ├── MenuForecastSection.tsx                # bagian prediksi menu
│   │   ├── MenuPreparationTable.tsx               # tabel persiapan menu
│   │   ├── OwnerDashboard.tsx                     # susunan dashboard owner
│   │   ├── PaymentMethodChart.tsx                 # grafik metode bayar (lihat catatan 5.1)
│   │   ├── SalesChannelChart.tsx                  # grafik kanal penjualan (lihat catatan 5.1)
│   │   ├── SalesChart.tsx                         # grafik penjualan umum
│   │   ├── SalesSummary.tsx                       # ringkasan omzet dan porsi
│   │   ├── SmartShoppingSection.tsx               # bagian daftar belanja pintar
│   │   └── StaffDashboard.tsx                     # susunan dashboard staf dapur
│   ├── forecasting/
│   │   ├── ForecastChart.tsx                      # grafik prediksi
│   │   ├── ForecastSummary.tsx                    # ringkasan prediksi
│   │   └── ForecastTable.tsx                      # tabel prediksi per menu
│   ├── inventory/
│   │   ├── StockInputForm.tsx                     # form input stok fisik
│   │   ├── StockStatus.tsx                        # penanda habis, menipis, aman
│   │   └── StockTable.tsx                         # tabel stok bahan
│   ├── layout/
│   │   ├── header.tsx                             # header dan tombol logout
│   │   ├── ownerNavigation.tsx                    # menu navigasi owner
│   │   ├── sidebar.tsx                            # sidebar aplikasi
│   │   └── StaffNavigation.tsx                    # menu navigasi staf dapur
│   ├── profile/
│   │   ├── ProfileCard.tsx                        # kartu info profil
│   │   └── ProfileForm.tsx                        # tampilan form profil (tanpa endpoint simpan)
│   ├── sales/
│   │   ├── SalesHistory.tsx                       # riwayat penjualan
│   │   ├── SalesPreview.tsx                       # pratinjau hasil upload
│   │   └── SalesUpload.tsx                        # form unggah CSV/XLSX
│   ├── shopping/
│   │   ├── IngredientDetail.tsx                   # detail bahan dan rincian BOM
│   │   ├── ShoppingItem.tsx                       # satu item belanja dengan checklist
│   │   ├── ShoppingList.tsx                       # daftar item belanja
│   │   └── ShoppingSummary.tsx                    # total biaya dan jumlah item
│   ├── shared/
│   │   ├── EmptyState.tsx                         # keadaan "data belum tersedia"
│   │   ├── ErrorState.tsx                         # tampilan error API
│   │   ├── FallbackNotice.tsx                     # label isFallback dan alasannya
│   │   ├── LastUpdated.tsx                        # label "Terakhir diperbarui"
│   │   ├── LoadingState.tsx                       # tampilan loading
│   │   ├── PageHeader.tsx                         # judul halaman
│   │   ├── StatCard.tsx                           # kartu angka ringkas
│   │   └── StatusBadge.tsx                        # lencana status
│   ├── trends/
│   │   ├── CommodityPriceCard.tsx                 # kartu harga komoditas
│   │   ├── TrendFoodCard.tsx                      # kartu tren makanan
│   │   └── TrendSummary.tsx                       # ringkasan tren
│   └── ui/                                        # komponen dasar shadcn/ui (tanpa logika aplikasi)
│       ├── button.tsx, card.tsx, checkbox.tsx, input.tsx, separator.tsx
│       └── sheet.tsx, sidebar.tsx, skeleton.tsx, table.tsx, tooltip.tsx
│
├── hooks/                                         # pengambil data, memanggil /api/* lewat use-api
│   ├── use-api.ts                                 # fetch pembungkus envelope, tangani 401 dan 403
│   ├── use-forecasting.ts                         # data forecasting
│   ├── use-inventory.ts                           # data stok
│   ├── use-mobile.ts                              # deteksi layar mobile
│   ├── use-role.ts                                # role pengguna aktif
│   ├── use-sales.ts                               # data penjualan dan upload
│   ├── use-shopping.ts                            # data daftar belanja
│   └── use-trends.ts                              # data tren
│
├── lib/
│   ├── services/                                  # logika bisnis dan query ke Supabase
│   │   ├── auth.service.ts                        # login, logout, identitas pengguna
│   │   ├── authorization.service.ts               # cek role, requireRole, requireCronSecret
│   │   ├── cron.service.ts                        # atur 9 tahap proses harian
│   │   ├── forecasting.service.ts                 # hasil prediksi dan pemilih model
│   │   ├── inventory.service.ts                   # stok dan status (habis, menipis, aman)
│   │   ├── purchasing.service.ts                  # hitung BOM dan kebutuhan bersih
│   │   ├── sales.service.ts                       # data penjualan
│   │   ├── shopping.service.ts                    # daftar belanja dan checklist
│   │   ├── trends.service.ts                      # tren dan ringkasan eksekutif
│   │   └── upload.service.ts                      # parsing CSV/XLSX dan simpan batch
│   │
│   ├── supabase/
│   │   ├── admin.ts                               # service role, hanya dipakai cron.service
│   │   ├── client.ts                              # sesi di browser, bukan untuk query data
│   │   └── server.ts                              # klien server dengan sesi pengguna
│   │
│   ├── validations/                               # validasi request per endpoint
│   │   ├── auth.schema.ts                         # login
│   │   ├── cron.schema.ts                         # targetDate dan forceRerun
│   │   ├── forecasting.schema.ts                  # query days
│   │   ├── inventory.schema.ts                    # input stok
│   │   ├── sales.schema.ts                        # filter penjualan dan upload
│   │   ├── shopping.schema.ts                     # status dan isPurchased
│   │   └── trends.schema.ts                       # query refresh
│   │
│   ├── ai.ts                                      # pemanggil Gemini, timeout, dan prompt
│   ├── api.ts                                     # bentuk response sukses/error dan kelas error
│   ├── constants.ts                               # role, status stok, kode error
│   ├── mock-data.ts                               # data simulasi sesuai JSON Contract
│   ├── types.ts                                   # tipe TypeScript sesuai JSON Contract
│   └── utils.ts                                   # fungsi bantu umum
│
├── supabase/
│   ├── migrations/
│   │   ├── 001_create_tables.sql                  # 13 tabel sesuai ERD
│   │   ├── 002_constraints_indexes.sql            # PK, FK, UK, CHECK role
│   │   └── 003_rls_policies.sql                   # hak akses owner dan kitchen_staff
│   └── seed.sql                                   # menu, bahan baku, resep, akun uji
│
├── docs/                                          # dokumen acuan, tanpa kode
│   ├── api-contract.md                            # API Contract (beku)
│   ├── JSON-Contract.json                         # JSON Contract (beku)
│   ├── dokumentasi-erd.md                         # penjelasan ERD
│   ├── catatan-backend.md                         # keputusan implementasi Backend
│   ├── catatan-frontend.md                        # catatan implementasi Frontend
│   ├── rencana-pengujian.md                       # target dan kasus uji
│   ├── panduan-project.md                         # panduan umum proyek
│   └── struktur-file-folder.md                    # dokumen ini
│
├── tests/
│   ├── api/                                       # uji E1–E25, H1–H5, C1–C13
│   ├── database/                                  # uji D1–D8
│   ├── services/                                  # uji L1–L7, F1–F6
│   └── ui/                                        # uji I1–I8, C14–C16
│
├── public/
│   ├── assets/                                    # gambar dan logo aplikasi
│   └── file.svg, globe.svg, next.svg, vercel.svg, window.svg   # ikon bawaan Next.js
│
├── proxy.ts                                       # penjaga sesi halaman (di root, bukan di app/)
├── .env.example                                   # daftar variabel tanpa nilai (di-commit)
├── .env.local                                     # rahasia lokal (tidak di-commit)
├── .gitignore                                     # daftar yang tidak di-commit
├── AGENTS.md                                      # panduan untuk agen AI
├── components.json                                # konfigurasi shadcn/ui
├── eslint.config.mjs                              # konfigurasi lint
├── next-env.d.ts                                  # tipe bawaan Next.js
├── next.config.ts                                 # konfigurasi Next.js
├── package.json, package-lock.json                # dependensi dan skrip
├── postcss.config.mjs                             # konfigurasi PostCSS
├── README.md                                      # cara menjalankan dan peta dokumen
└── tsconfig.json                                  # konfigurasi TypeScript
```

## 3. Aturan Antar Lapisan

Alur satu arah: halaman → komponen → hook → API route → service → Supabase.

| Lapisan | Boleh Memanggil | Tidak Boleh Memanggil |
|---|---|---|
| `page.tsx` | Komponen, hook | `lib/services`, Supabase |
| Komponen | Hook, komponen lain | `fetch` langsung, `lib/services`, Supabase |
| Hook | `/api/*` lewat `use-api` | `lib/services`, Supabase |
| `route.ts` | `lib/api`, `lib/validations`, `lib/services` | Query Supabase langsung |
| `lib/services` | `lib/supabase`, `lib/ai`, service lain | Objek `Request` dan `Response` |
| `lib/supabase/admin.ts` | Hanya dipakai `cron.service` | Dipakai di route pengguna atau sisi klien |

Urutan kerja di setiap `route.ts`: cek akses (`authorization.service`), validasi (`lib/validations`), panggil service, bungkus response (`lib/api`).

## 4. Peta Endpoint

| Endpoint | Route | Service | Validasi | Hook | Role |
|---|---|---|---|---|---|
| `POST /api/auth/login` | `auth/login/route.ts` | `auth` | `auth.schema` | `use-api` | publik |
| `POST /api/auth/logout` | `auth/logout/route.ts` | `auth` | – | `use-api` | owner, staf |
| `GET /api/sales` | `sales/route.ts` | `sales` | `sales.schema` | `use-sales` | owner |
| `POST /api/sales/upload` | `sales/upload/route.ts` | `upload` | `sales.schema` | `use-sales` | owner |
| `GET /api/inventory` | `inventory/route.ts` | `inventory` | `inventory.schema` | `use-inventory` | owner, staf |
| `POST /api/inventory` | `inventory/route.ts` | `inventory` | `inventory.schema` | `use-inventory` | owner, staf |
| `GET /api/forecasting` | `forecasting/route.ts` | `forecasting` | `forecasting.schema` | `use-forecasting` | owner |
| `GET /api/trends` | `trends/route.ts` | `trends` | `trends.schema` | `use-trends` | owner |
| `GET /api/shopping` | `shopping/route.ts` | `shopping` | `shopping.schema` | `use-shopping` | owner, staf |
| `GET /api/shopping/[id]` | `shopping/[id]/route.ts` | `shopping`, `purchasing` | `shopping.schema` | `use-shopping` | owner, staf |
| `PATCH /api/shopping/[id]` | `shopping/[id]/route.ts` | `shopping` | `shopping.schema` | `use-shopping` | owner, staf |
| `POST /api/cron/daily-processing` | `cron/daily-processing/route.ts` | `cron` (memanggil `forecasting`, `purchasing`, `trends`) | `cron.schema` | – | cron (`CRON_SECRET`) |

## 5. Catatan dan Hal yang Perlu Dicek

### 5.1 Dua grafik dashboard tanpa sumber data

`PaymentMethodChart.tsx` dan `SalesChannelChart.tsx` tidak punya sumber data di API Contract maupun ERD. API Contract 4.1 menyebut informasi kanal penjualan tidak disediakan, dan tidak ada kolom metode bayar di `daily_sales`. Jangan menambah field atau endpoint untuk keduanya. Pilihannya:

| Pilihan | Keterangan |
|---|---|
| Hapus kedua file | Paling bersih dan sesuai contract |
| Simpan sementara dengan data dari `mock-data.ts` | Hanya untuk demo, tidak dihubungkan ke API, dan jangan tampil di halaman final |

### 5.2 Folder `tests/` masih kosong

Git tidak melacak folder kosong. Tambahkan `.gitkeep` di setiap subfolder (`tests/api`, `tests/database`, `tests/services`, `tests/ui`) sampai ada file uji.

### 5.3 Penamaan file di `components/layout/`

`ownerNavigation.tsx` diawali huruf kecil, sedangkan `StaffNavigation.tsx` huruf besar. Sebaiknya seragam menjadi `OwnerNavigation.tsx`. Di Windows ganti namanya lewat dua langkah (`git mv` ke nama sementara, lalu ke nama akhir) karena sistem file tidak membedakan huruf besar dan kecil. Perbaiki juga semua impor-nya.

### 5.4 Aset bawaan Next.js di `public/`

`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, dan `window.svg` adalah aset bawaan template. Jika tidak dipakai di kode, aman dihapus.

### 5.5 Gambar ERD belum ada di `docs/`

ERD tersimpan sebagai `dokumentasi-erd.md`, sedangkan gambarnya (`erd.png`) belum ada. Tambahkan jika tersedia sebagai acuan visual.

### 5.6 Matcher `proxy.ts`

Matcher harus mengecualikan `/login`, `/api/auth/login`, dan `/api/cron/daily-processing`. `proxy.ts` hanya mengecek ada atau tidaknya sesi untuk halaman. Pengecekan role dilakukan di setiap route lewat `authorization.service`, karena role ada di tabel `profiles`.

### 5.7 Penggunaan klien Supabase

| File | Dipakai di | Catatan |
|---|---|---|
| `client.ts` | Sesi di browser | Tidak untuk query data |
| `server.ts` | Route dan service pengguna | Mengikuti sesi dan RLS |
| `admin.ts` | `cron.service` saja | Melewati RLS, jangan diimpor di tempat lain |

Agar cron bisa berjalan tanpa sesi pengguna, service menerima klien Supabase sebagai argumen. Route mengirim klien sesi, sedangkan `cron.service` mengirim klien admin.

## 6. Daftar Periksa

- [ ] 10 `route.ts` melayani 12 endpoint sesuai contract, tanpa endpoint tambahan.
- [ ] `cron/daily-processing/route.ts` dan `sales/upload/route.ts` ada.
- [ ] `shopping/route.ts` dan `sales/route.ts` hanya menangani GET.
- [ ] `proxy.ts` ada di root dan matcher sudah dikecualikan.
- [ ] Setiap `route.ts` hanya memakai `lib/api`, `lib/validations`, `lib/services`, dan `authorization.service`.
- [ ] Tidak ada komponen atau halaman yang memanggil Supabase atau `lib/services` langsung.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` hanya diimpor di jalur cron.
- [ ] `PaymentMethodChart` dan `SalesChannelChart` sudah diputuskan (dihapus atau hanya mock).
- [ ] `lib/types.ts` dan `lib/mock-data.ts` sesuai contoh JSON Contract.
- [ ] `.env.example` di-commit, `.env.local` tidak.
- [ ] `tsconfig.tsbuildinfo` ada di `.gitignore`.
- [ ] Dokumen beku di `docs/` (ERD, API Contract, JSON Contract) tidak diubah.
