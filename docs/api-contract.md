# API CONTRACT SPECIFICATION
## Bakso Lintang – Smart Purchasing & Business Intelligence

**Versi:** 1.1.0  
**Tanggal:** 25 November 2026  
**Base URL:** `/api`  
**Platform:** Next.js App Router, TypeScript, Supabase PostgreSQL  
**Database:** Supabase

---

# 1. Pendahuluan

API Contract ini merupakan dokumen spesifikasi komunikasi antara Frontend dan Backend pada aplikasi Bakso Lintang.

Dokumen ini menjadi acuan implementasi endpoint, format request, response, autentikasi, hak akses, serta pemetaan data ke database Supabase.

### 1.1 Prinsip API

1. Menggunakan REST API dengan HTTP Method GET, POST, PATCH, dan DELETE sesuai kebutuhan.
2. Menggunakan JSON sebagai format pertukaran data, kecuali upload file.
3. Menggunakan UUID sebagai identitas data yang berelasi dengan database.
4. Menggunakan Supabase PostgreSQL sebagai penyimpanan data.
5. Menggunakan Role-Based Access Control (RBAC).
6. Logika bisnis ditempatkan pada `lib/services/`.
7. Validasi request ditempatkan pada `lib/validations/`.
8. Seluruh query database mengacu pada ERD Bakso Lintang yang telah ditetapkan.

### 1.2 Format Response Standar

**Response sukses:**

    {
      "success": true,
      "message": "Data berhasil diambil",
      "data": {},
      "meta": {
        "timestamp": "2026-11-25T10:00:00.000Z"
      }
    }

**Response gagal:**

    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "Data tidak valid"
      },
      "meta": {
        "timestamp": "2026-11-25T10:00:00.000Z"
      }
    }

### 1.3 HTTP Status Code

| Status | Keterangan |
|---|---|
| 200 | Request berhasil |
| 201 | Data berhasil dibuat |
| 400 | Request tidak valid |
| 401 | Belum login |
| 403 | Tidak memiliki hak akses |
| 404 | Data tidak ditemukan |
| 409 | Data duplikat atau konflik |
| 422 | Validasi data gagal |
| 500 | Kesalahan server |

---

# 2. Autentikasi dan Hak Akses

### 2.1 Role Pengguna

Sistem menggunakan dua role:

| Role | Hak Akses |
|---|---|
| owner | Dashboard, penjualan, upload APOS, inventory, forecasting, trends, shopping |
| kitchen_staff | Melihat inventory, input stok fisik, melihat daftar belanja, checklist pembelian |

Cron Job merupakan proses internal yang menggunakan `CRON_SECRET`, bukan role pengguna.

### 2.2 Autentikasi

Autentikasi menggunakan Supabase Auth.

Data profil pengguna disimpan pada tabel `profiles` dengan relasi terhadap identitas pengguna Supabase.

Field profil:

| Database | API |
|---|---|
| id | id |
| full_name | name |
| email | email |
| phone | phone |
| avatar_url | avatarUrl |
| role | role |
| created_at | createdAt |

### 2.3 Endpoint Login

**POST `/api/auth/login`**

Request:

    {
      "email": "owner@baksolintang.com",
      "password": "password123"
    }

Response:

    {
      "success": true,
      "message": "Login berhasil",
      "data": {
        "user": {
          "id": "550e8400-e29b-41d4-a716-446655440000",
          "name": "Owner Bakso Lintang",
          "email": "owner@baksolintang.com",
          "role": "owner"
        }
      }
    }

Keterangan:
- Memverifikasi email dan password melalui Supabase Auth.
- Mengambil data role dari `profiles`.
- Membuat sesi autentikasi.
- Sesi disimpan menggunakan mekanisme cookie yang aman.

### 2.4 Endpoint Logout

**POST `/api/auth/logout`**

Mengakhiri sesi pengguna.

Response:

    {
      "success": true,
      "message": "Logout berhasil",
      "data": null
    }

---

# 3. Daftar Endpoint API

| No. | Endpoint | Method | Fungsi |
|---|---|---|---|
| 1 | `/api/auth/login` | POST | Login pengguna |
| 2 | `/api/auth/logout` | POST | Logout pengguna |
| 3 | `/api/sales` | GET | Mengambil data penjualan |
| 4 | `/api/sales/upload` | POST | Upload laporan APOS |
| 5 | `/api/inventory` | GET | Mengambil data stok bahan |
| 6 | `/api/inventory` | POST | Input stok fisik |
| 7 | `/api/forecasting` | GET | Mengambil hasil forecasting |
| 8 | `/api/trends` | GET | Mengambil tren pasar dan AI insights |
| 9 | `/api/shopping` | GET | Mengambil daftar belanja |
| 10 | `/api/shopping/[id]` | GET | Mengambil detail item belanja |
| 11 | `/api/shopping/[id]` | PATCH | Memperbarui checklist pembelian |
| 12 | `/api/cron/daily-processing` | POST | Menjalankan proses otomatis harian |

---

# 4. Spesifikasi Endpoint

## 4.1 Sales – Data Penjualan

### GET `/api/sales`

Mengambil riwayat penjualan dan ringkasan omzet.

**Hak akses:** owner.

Query parameters:

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| startDate | string | Tidak | Tanggal awal |
| endDate | string | Tidak | Tanggal akhir |
| category | string | Tidak | Kategori menu |
| page | number | Tidak | Halaman |
| limit | number | Tidak | Jumlah data |

Sumber database:
- `daily_sales`
- `menus`

Relasi:
- `daily_sales.menu_id` → `menus.id`

Response:

    {
      "success": true,
      "message": "Data penjualan berhasil diambil",
      "data": {
        "summary": {
          "totalRevenue": 2850000,
          "totalPortions": 178
        },
        "sales": [
          {
            "id": "550e8400-e29b-41d4-a716-446655440001",
            "date": "2026-11-24",
            "menuId": "550e8400-e29b-41d4-a716-446655440002",
            "menuName": "Bakso Urat Istimewa",
            "category": "bakso",
            "quantity": 65,
            "revenue": 1300000,
            "refundQuantity": 0
          }
        ]
      }
    }

Catatan:
- Nama menu dan kategori diperoleh melalui JOIN tabel `menus`.
- Pendapatan menggunakan kolom `revenue`.
- Jumlah porsi menggunakan kolom `quantity`.
- `refundQuantity` berisi jumlah porsi refund; untuk baris penjualan biasa nilainya `0`.
- Baris refund tetap memiliki `quantity` bernilai `0`, `revenue` bernilai negatif, dan `refundQuantity` berisi jumlah porsi refund.
- Informasi kanal penjualan tidak disediakan karena tidak tersedia pada ERD.
- Harga per porsi tidak disimpan sebagai field tersendiri pada tabel `daily_sales`.

## 4.2 Upload Laporan APOS

### POST `/api/sales/upload`

Mengunggah laporan transaksi dari sistem kasir APOS.

**Hak akses:** owner.

Request:
- Content-Type: `multipart/form-data`
- Field `file`: CSV atau XLSX.
- Field `reportDate`: tanggal laporan.

Ketentuan:
1. File maksimal 5 MB.
2. Format CSV atau XLSX.
3. Data menu harus dapat dicocokkan dengan master `menus`.
4. Baris yang tidak valid harus dilaporkan.
5. Data valid disimpan ke `daily_sales`.

Sumber database:
- `upload_batches`
- `daily_sales`
- `menus`
- `profiles`

Response:

    {
      "success": true,
      "message": "Laporan APOS berhasil diproses",
      "data": {
        "batchId": "550e8400-e29b-41d4-a716-446655440003",
        "fileName": "laporan_apos.csv",
        "format": "csv",
        "totalRows": 42,
        "errorRows": 0,
        "processedRows": 42,
        "uploadedAt": "2026-11-25T10:00:00.000Z",
        "uploadedBy": "550e8400-e29b-41d4-a716-446655440000"
      }
    }

Mapping database:

| API | Database |
|---|---|
| batchId | upload_batches.id |
| uploadedBy | upload_batches.uploaded_by |
| fileName | upload_batches.file_name |
| format | upload_batches.format |
| totalRows | upload_batches.total_rows |
| errorRows | upload_batches.error_rows |
| uploadedAt | upload_batches.uploaded_at |

`processedRows` dihitung dari `total_rows - error_rows`.

Tidak ada field `skippedRows` permanen.

## 4.3 Inventory – Data Bahan Baku

### GET `/api/inventory`

Mengambil daftar bahan baku, stok fisik, dan status ketersediaan.

**Hak akses:** owner dan kitchen_staff.

Query parameters:

| Parameter | Tipe | Wajib |
|---|---|---|
| category | string | Tidak |
| status | string | Tidak |

Sumber database:
- `ingredients`
- `daily_inventory_inputs`

Response:

    {
      "success": true,
      "message": "Data inventory berhasil diambil",
      "data": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440004",
          "name": "Daging Sapi Segar",
          "category": "daging",
          "currentStock": 3500,
          "minimumStock": 5000,
          "unitStock": "gram",
          "unitPurchase": "kg",
          "conversionFactor": 1000,
          "costPerUnitPurchase": 135000,
          "status": "menipis",
          "lastUpdated": "2026-11-24T22:00:00.000Z"
        }
      ]
    }

Mapping:

| API | Database |
|---|---|
| id | ingredients.id |
| name | ingredients.name |
| category | ingredients.category |
| minimumStock | ingredients.min_stock_gram |
| unitStock | ingredients.base_unit |
| unitPurchase | ingredients.purchase_unit |
| conversionFactor | ingredients.conversion_factor |
| costPerUnitPurchase | ingredients.estimated_price |
| currentStock | Input stok terbaru |
| status | Hasil perhitungan backend |
| lastUpdated | daily_inventory_inputs.created_at |

Ketentuan:
- `currentStock` diambil dari input stok terbaru berdasarkan bahan baku.
- Tidak menambahkan kolom `current_stock` pada `ingredients`.
- `status` dihitung dengan membandingkan stok aktual dan stok minimum.

Aturan status:

| Kondisi | Status |
|---|---|
| Stok = 0 | habis |
| Stok di bawah minimum | menipis |
| Stok sama dengan atau di atas minimum | aman |

## 4.4 Input Stok Fisik

### POST `/api/inventory`

Mencatat sisa stok bahan baku yang diinput staf dapur.

**Hak akses:** owner dan kitchen_staff.

Request:

    {
      "date": "2026-11-24",
      "items": [
        {
          "ingredientId": "550e8400-e29b-41d4-a716-446655440004",
          "physicalStock": 3500,
          "notes": "Sisa stok daging di freezer"
        }
      ]
    }

Sumber database:
- `daily_inventory_inputs`
- `ingredients`
- `profiles`

Mapping:

| API | Database |
|---|---|
| ingredientId | ingredient_id |
| physicalStock | physical_stock |
| notes | notes |
| date | stock_date |
| user ID | input_by |

Response:

    {
      "success": true,
      "message": "Input stok berhasil disimpan",
      "data": {
        "recordedDate": "2026-11-24",
        "totalItemsUpdated": 1
      }
    }

Catatan: Input stok disimpan sebagai riwayat harian. Tidak ada pembaruan langsung terhadap master `ingredients`.

## 4.5 Forecasting – Prediksi Permintaan

### GET `/api/forecasting`

Mengambil hasil prediksi permintaan menu selama tujuh hari ke depan.

**Hak akses:** owner.

Query parameters:

| Parameter | Tipe | Default |
|---|---|---|
| days | number | 7 |

Sumber database:
- `forecast_runs`
- `menu_forecasts`
- `menus`

Response:

    {
      "success": true,
      "message": "Data forecasting berhasil diambil",
      "data": {
        "generatedAt": "2026-11-24T22:30:00.000Z",
        "modelUsed": "Prophet",
        "periodDays": 7,
        "forecasts": [
          {
            "date": "2026-11-25",
            "items": [
              {
                "menuId": "550e8400-e29b-41d4-a716-446655440002",
                "menuName": "Bakso Urat Istimewa",
                "predictedQuantity": 70,
                "lowerBound": 64,
                "upperBound": 76,
                "estimatedRevenue": 1400000
              }
            ]
          }
        ]
      }
    }

Mapping:

| API | Database |
|---|---|
| generatedAt | forecast_runs.generated_at |
| modelUsed | forecast_runs.model_used |
| periodDays | forecast_runs.horizon_days |
| targetDate | menu_forecasts.target_date |
| predictedQuantity | menu_forecasts.predicted_quantity |
| lowerBound | menu_forecasts.lower_bound |
| upperBound | menu_forecasts.upper_bound |
| estimatedRevenue | menu_forecasts.estimated_revenue |

Nama menu diperoleh melalui JOIN `menus`.

Informasi ringkasan seperti menu terlaris dan hari dengan permintaan tertinggi dihitung dari hasil forecasting.

## 4.6 Market Trends – Tren Pasar dan AI Insights

### GET `/api/trends`

Mengambil informasi tren kuliner dan perubahan harga bahan pokok.

**Hak akses:** owner.

Query parameters:

| Parameter | Tipe | Default |
|---|---|---|
| refresh | boolean | false |

Sumber database:
- `market_trends`
- `executive_summaries`

Response:

    {
      "success": true,
      "message": "Data market trends berhasil diambil",
      "data": {
        "commodities": [
          {
            "name": "Daging Sapi",
            "type": "commodity",
            "date": "2026-11-24",
            "region": "Surabaya",
            "price": 135000,
            "changePercentage": 3.8,
            "source": "PIHPS"
          }
        ],
        "foodTrends": [
          {
            "name": "Bakso Mercon Pedas",
            "type": "food_trend",
            "date": "2026-11-24",
            "payload": {
              "description": "Tren bakso dengan kuah pedas.",
              "recommendation": "Pertimbangkan pengembangan menu pedas."
            }
          }
        ],
        "executiveSummary": {
          "headline": "Tren permintaan bakso meningkat",
          "content": "Permintaan menu bakso menunjukkan potensi peningkatan.",
          "actionItems": [
            "Pantau kebutuhan bahan baku.",
            "Perhatikan perubahan harga daging."
          ]
        }
      }
    }

Mapping market trends:

| API | Database |
|---|---|
| name | market_trends.name |
| type | market_trends.type |
| date | market_trends.trend_date |
| region | market_trends.region |
| price | market_trends.price |
| changePercentage | market_trends.change_pct |
| source | market_trends.source |
| detail informasi | market_trends.payload |

Mapping executive summary:

| API | Database |
|---|---|
| content | executive_summaries.content |
| actionItems | executive_summaries.action_items |
| generatedAt | executive_summaries.created_at |

Data tren kuliner dan detail tambahan disimpan pada kolom JSONB `payload`, bukan melalui tabel baru.

## 4.7 Smart Purchasing – Daftar Belanja

### GET `/api/shopping`

Mengambil daftar rekomendasi belanja berdasarkan prediksi permintaan, komposisi resep, dan sisa stok fisik.

**Hak akses:** owner dan kitchen_staff.

Query parameters:

| Parameter | Tipe | Default |
|---|---|---|
| date | string | Tanggal target |
| status | string | all |

Sumber database:
- `purchase_lists`
- `purchase_list_items`
- `ingredients`

Perhitungan kebutuhan:

    Gross Requirement =
    Predicted Quantity × Recipe Quantity

    Net Requirement =
    Gross Requirement - Remaining Stock

    Purchase Quantity =
    Pembulatan Net Requirement ke Satuan Pasar

Response:

    {
      "success": true,
      "message": "Daftar belanja berhasil diambil",
      "data": {
        "date": "2026-11-25",
        "totalEstimatedCost": 1755000,
        "items": [
          {
            "id": "550e8400-e29b-41d4-a716-446655440005",
            "ingredientId": "550e8400-e29b-41d4-a716-446655440004",
            "ingredientName": "Daging Sapi Segar",
            "grossRequirement": 16300,
            "remainingStock": 3500,
            "netRequirement": 12800,
            "purchaseQuantity": 13,
            "purchaseUnit": "kg",
            "estimatedSubtotal": 1755000,
            "isPurchased": false
          }
        ]
      }
    }

Mapping:

| API | Database |
|---|---|
| date | purchase_lists.purchase_date |
| totalEstimatedCost | purchase_lists.total_cost |
| id | purchase_list_items.id |
| ingredientId | purchase_list_items.ingredient_id |
| grossRequirement | purchase_list_items.gross_requirement |
| remainingStock | purchase_list_items.remaining_stock |
| netRequirement | purchase_list_items.net_requirement |
| purchaseQuantity | purchase_list_items.purchase_quantity |
| purchaseUnit | purchase_list_items.purchase_unit |
| estimatedSubtotal | purchase_list_items.estimated_subtotal |
| isPurchased | purchase_list_items.is_bought |

Nama bahan, satuan stok, dan harga estimasi diambil melalui JOIN `ingredients`.

Status pembelian dihitung oleh backend berdasarkan kebutuhan dan stok.

### GET `/api/shopping/[id]`

Mengambil detail item belanja beserta informasi kebutuhan bahan berdasarkan resep.

**Hak akses:** owner dan kitchen_staff.

Response:

    {
      "success": true,
      "message": "Detail item berhasil diambil",
      "data": {
        "id": "550e8400-e29b-41d4-a716-446655440005",
        "ingredientName": "Daging Sapi Segar",
        "grossRequirement": 16300,
        "remainingStock": 3500,
        "netRequirement": 12800,
        "purchaseQuantity": 13,
        "purchaseUnit": "kg",
        "isPurchased": false,
        "bomCalculationDetails": {
          "menuSources": [
            {
              "menuName": "Bakso Urat Istimewa",
              "predictedQuantity": 70,
              "quantityPerPortion": 110,
              "totalRequirement": 7700
            }
          ]
        }
      }
    }

Data `bomCalculationDetails` diperoleh melalui perhitungan dan JOIN:
- `menu_forecasts`
- `menus`
- `recipe_items`
- `ingredients`

Detail perhitungan tidak membutuhkan tabel tambahan.

### PATCH `/api/shopping/[id]`

Memperbarui status checklist pembelian.

**Hak akses:** owner dan kitchen_staff.

Request:

    {
      "isPurchased": true
    }

Response:

    {
      "success": true,
      "message": "Status pembelian berhasil diperbarui",
      "data": {
        "id": "550e8400-e29b-41d4-a716-446655440005",
        "isPurchased": true
      }
    }

Mapping:

`isPurchased` → `purchase_list_items.is_bought`

Catatan:
- Endpoint hanya memperbarui status pembelian.
- Tidak menyimpan `actualQuantity`, `purchasedAt`, atau `notes` pembelian karena kolom tersebut tidak tersedia pada ERD.
- Informasi waktu perubahan tidak disimpan sebagai data pembelian tersendiri.

## 4.8 Daily Processing – Cron Job

### POST `/api/cron/daily-processing`

Menjalankan proses otomatis harian untuk forecasting, perhitungan kebutuhan bahan, market trends, executive summary, dan daftar belanja.

**Hak akses:** Cron Scheduler.

Header:

    Authorization: Bearer <CRON_SECRET>

Request:

    {
      "targetDate": "2026-11-25",
      "forceRerun": false
    }

Tahapan proses:

1. Membaca data penjualan dari `daily_sales`.
2. Membaca input stok dari `daily_inventory_inputs`.
3. Mengolah data forecasting.
4. Menyimpan hasil ke `forecast_runs` dan `menu_forecasts`.
5. Menghitung kebutuhan bahan menggunakan `recipe_items`.
6. Mengurangi kebutuhan dengan sisa stok fisik.
7. Menyimpan hasil ke `purchase_lists` dan `purchase_list_items`.
8. Mengambil tren pasar dan kuliner menggunakan AI.
9. Menyimpan hasil ke `market_trends`.
10. Menghasilkan ringkasan eksekutif dan menyimpan ke `executive_summaries`.

Response:

    {
      "success": true,
      "message": "Daily processing berhasil dijalankan",
      "data": {
        "forecasting": "success",
        "marketTrends": "success",
        "executiveSummary": "success",
        "shoppingList": "success",
        "targetDate": "2026-11-25"
      }
    }

Catatan:
- Hasil proses disimpan pada tabel yang telah tersedia di ERD.
- Informasi durasi eksekusi dan status tahapan dapat dikembalikan sebagai response runtime.
- Tidak dibuat tabel khusus untuk menyimpan log Cron Job.
- `forceRerun` harus ditangani dengan mencegah duplikasi hasil untuk tanggal target.

---

# 5. Pemetaan Database dan API

Seluruh endpoint mengacu pada tabel berikut:

| Tabel ERD | Penggunaan API |
|---|---|
| profiles | Authentication dan role |
| upload_batches | Riwayat upload APOS |
| daily_sales | Data penjualan |
| menus | Master menu |
| ingredients | Master bahan baku |
| daily_inventory_inputs | Input stok fisik |
| recipe_items | Komposisi resep / BOM |
| forecast_runs | Riwayat proses forecasting |
| menu_forecasts | Hasil prediksi menu |
| executive_summaries | Ringkasan eksekutif |
| market_trends | Tren pasar dan harga komoditas |
| purchase_lists | Daftar belanja |
| purchase_list_items | Detail daftar belanja |

**Ketentuan utama:**
- Tidak menambahkan tabel baru.
- Tidak menambahkan kolom baru.
- Seluruh ID relasional menggunakan UUID sesuai tipe ERD.
- Data tambahan yang bersifat hasil perhitungan diproses melalui backend.
- Data yang membutuhkan penggabungan tabel menggunakan JOIN.
- Data tren tambahan memanfaatkan kolom JSONB `payload` yang sudah tersedia.

---

# 6. Struktur Implementasi API di Next.js

Dokumen API Contract ini menjadi pedoman implementasi pada folder `app/api/`.

| Endpoint | Lokasi File |
|---|---|
| POST `/api/auth/login` | `app/api/auth/login/route.ts` |
| POST `/api/auth/logout` | `app/api/auth/logout/route.ts` |
| GET `/api/sales` | `app/api/sales/route.ts` |
| POST `/api/sales/upload` | `app/api/sales/upload/route.ts` |
| GET, POST `/api/inventory` | `app/api/inventory/route.ts` |
| GET `/api/forecasting` | `app/api/forecasting/route.ts` |
| GET `/api/trends` | `app/api/trends/route.ts` |
| GET `/api/shopping` | `app/api/shopping/route.ts` |
| GET, PATCH `/api/shopping/[id]` | `app/api/shopping/[id]/route.ts` |
| POST `/api/cron/daily-processing` | `app/api/cron/daily-processing/route.ts` |

### Pembagian Tanggung Jawab

| Folder | Tanggung Jawab |
|---|---|
| `app/api/` | Endpoint HTTP / Route Handlers |
| `lib/services/` | Logika bisnis dan query database |
| `lib/validations/` | Validasi request |
| `lib/supabase/` | Koneksi Supabase |
| `lib/types.ts` | Definisi tipe TypeScript |
| `lib/mock-data.ts` | Data simulasi untuk pengujian UI |

---

# 7. Penanganan Error dan Fallback

1. **Upload APOS gagal:** sistem mengembalikan HTTP 422 jika format file atau data tidak valid.
2. **Data stok belum diinput:** sistem memberikan informasi bahwa input stok belum tersedia. Jika kebijakan fallback stok nol digunakan, hal tersebut harus ditampilkan sebagai asumsi, bukan stok aktual.
3. **Data forecasting belum tersedia:** sistem menampilkan informasi bahwa forecasting belum dijalankan.
4. **AI atau sumber tren mengalami gangguan:** sistem dapat menggunakan data tren terakhir yang tersimpan pada database.
5. **Pengguna tidak memiliki akses:** sistem mengembalikan HTTP 403.
6. **ID tidak ditemukan:** sistem mengembalikan HTTP 404.

---

# 8. Ketentuan Final

API Contract versi 1.1.0 menggunakan ERD Bakso Lintang sebagai acuan utama.

Seluruh implementasi harus mengikuti struktur database yang telah ditetapkan.

Perubahan nama field API diperbolehkan selama pemetaan terhadap database tetap jelas.

Perhitungan tambahan dilakukan melalui backend tanpa harus menyimpan seluruh hasil perhitungan sebagai kolom database.

**Dokumen ini menjadi acuan bersama bagi Frontend, Backend, Data Science, dan AI Engineer dalam proses integrasi sistem Bakso Lintang.**