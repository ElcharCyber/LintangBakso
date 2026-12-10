# Backend API Handover & Integration Guide

**Proyek:** Bakso Lintang — Smart Purchasing & Business Intelligence  
**Platform:** Next.js App Router (TypeScript) + Supabase SSR / PostgreSQL  
**Versi API Contract:** 1.1.0  

---

## 1. Status Implementasi 12 Endpoint API

Seluruh endpoint menggunakan amplop respons standar:
- **Sukses:** `{ "success": true, "message": "...", "data": ..., "meta": { "timestamp": "...", ...extraMeta } }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] }, "meta": { "timestamp": "..." } }`

| No. | Method | Path | Hak Akses / Role | Lokasi File | Status |
|---:|---|---|---|---|---|
| 1 | `POST` | `/api/auth/login` | Public (Kredensial Supabase Auth) | `app/api/auth/login/route.ts` | Selesai |
| 2 | `POST` | `/api/auth/logout` | `owner`, `kitchen_staff` | `app/api/auth/logout/route.ts` | Selesai |
| 3 | `GET` | `/api/sales` | `owner` | `app/api/sales/route.ts` | Selesai |
| 4 | `POST` | `/api/sales/upload` | `owner` | `app/api/sales/upload/route.ts` | Selesai |
| 5 | `GET` | `/api/inventory` | `owner`, `kitchen_staff` | `app/api/inventory/route.ts` | Selesai |
| 6 | `POST` | `/api/inventory` | `owner`, `kitchen_staff` | `app/api/inventory/route.ts` | Selesai |
| 7 | `GET` | `/api/forecasting` | `owner` | `app/api/forecasting/route.ts` | Selesai |
| 8 | `GET` | `/api/trends` | `owner` | `app/api/trends/route.ts` | Selesai |
| 9 | `GET` | `/api/shopping` | `owner`, `kitchen_staff` | `app/api/shopping/route.ts` | Selesai |
| 10 | `GET` | `/api/shopping/[id]` | `owner`, `kitchen_staff` | `app/api/shopping/[id]/route.ts` | Selesai |
| 11 | `PATCH` | `/api/shopping/[id]` | `owner`, `kitchen_staff` | `app/api/shopping/[id]/route.ts` | Selesai |
| 12 | `POST` | `/api/cron/daily-processing` | Cron Scheduler (`Bearer <CRON_SECRET>`) | `app/api/cron/daily-processing/route.ts` | Selesai |

---

## 2. Daftar Environment Variables (`.env.local` & Vercel)

Pastikan variabel berikut tersedia di `.env.local` (pengembangan lokal) dan **Environment Variables** pada dashboard Vercel:

```env
# Supabase Project & SSR Keys
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Machine-to-Machine Cron Authentication
CRON_SECRET=your-strong-random-cron-secret

# Google Gemini AI (Market Trends & Executive Summary)
GEMINI_API_KEY=your-google-gemini-api-key

# Matikan mode preview agar modul Smart Shopping memakai API backend nyata
NEXT_PUBLIC_SHOPPING_PREVIEW=false
```

**Catatan Penting:**
- `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, dan `GEMINI_API_KEY` bersifat rahasia (server-only) dan tidak boleh memiliki prefix `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_SHOPPING_PREVIEW=false` wajib diset agar halaman `/shopping` dan `/shopping/[id]` membaca data dari Supabase melalui `/api/shopping`, bukan dari `lib/mocks/shopping-preview.ts`.

---

## 3. Contoh Pengujian `curl` & Respons JSON per Modul

Ganti `http://localhost:3000` dengan URL deployment saat menguji environment staging/produksi.

### 3.1 Modul Auth (`/api/auth/login`, `/api/auth/logout`)

#### Login (menyimpan cookie sesi ke `cookies.txt`)
```bash
curl -i -c cookies.txt -X POST "http://localhost:3000/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@baksolintang.com",
    "password": "password123"
  }'
```

Respons `200 OK`:
```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Owner Bakso Lintang",
      "email": "owner@baksolintang.com",
      "phone": "081234567890",
      "avatarUrl": null,
      "role": "owner",
      "createdAt": "2026-11-01T08:00:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-12-09T05:00:00.000Z"
  }
}
```

#### Logout
```bash
curl -b cookies.txt -X POST "http://localhost:3000/api/auth/logout"
```

Respons `200 OK`:
```json
{
  "success": true,
  "message": "Logout berhasil",
  "data": null,
  "meta": {
    "timestamp": "2026-12-09T05:05:00.000Z"
  }
}
```

---

### 3.2 Modul Sales (`/api/sales`, `/api/sales/upload`)

#### Ambil Data Penjualan
```bash
curl -b cookies.txt -X GET \
  "http://localhost:3000/api/sales?startDate=2026-11-01&endDate=2026-11-30&category=bakso&page=1&limit=20"
```

Respons `200 OK`:
```json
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
        "revenue": 1300000
      }
    ]
  },
  "meta": {
    "timestamp": "2026-12-09T05:10:00.000Z",
    "page": 1,
    "limit": 20,
    "totalItems": 1,
    "totalPages": 1
  }
}
```

#### Upload Laporan APOS (CSV / XLSX, maks 5 MB)
```bash
curl -b cookies.txt -X POST "http://localhost:3000/api/sales/upload" \
  -F "file=@./laporan_apos.csv" \
  -F "reportDate=2026-11-24"
```

Respons `200 OK`:
```json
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
    "uploadedAt": "2026-12-09T05:12:00.000Z",
    "uploadedBy": "550e8400-e29b-41d4-a716-446655440000"
  },
  "meta": {
    "timestamp": "2026-12-09T05:12:00.000Z"
  }
}
```

---

### 3.3 Modul Inventory (`/api/inventory`)

#### Ambil Daftar Bahan Baku & Status Stok
```bash
curl -b cookies.txt -X GET \
  "http://localhost:3000/api/inventory?category=daging&status=menipis"
```

Respons `200 OK`:
```json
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
  ],
  "meta": {
    "timestamp": "2026-12-09T05:15:00.000Z",
    "isFallback": false
  }
}
```

#### Input Stok Fisik Harian
```bash
curl -b cookies.txt -X POST "http://localhost:3000/api/inventory" \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2026-11-24",
    "items": [
      {
        "ingredientId": "550e8400-e29b-41d4-a716-446655440004",
        "physicalStock": 3500,
        "notes": "Sisa stok daging di freezer"
      }
    ]
  }'
```

Respons `201 Created`:
```json
{
  "success": true,
  "message": "Input stok berhasil disimpan",
  "data": {
    "recordedDate": "2026-11-24",
    "totalItemsUpdated": 1
  },
  "meta": {
    "timestamp": "2026-12-09T05:16:00.000Z"
  }
}
```

---

### 3.4 Modul Forecasting (`/api/forecasting`)

```bash
curl -b cookies.txt -X GET "http://localhost:3000/api/forecasting?days=7"
```

Respons `200 OK`:
```json
{
  "success": true,
  "message": "Data forecasting berhasil diambil",
  "data": {
    "generatedAt": "2026-11-24T22:30:00.000Z",
    "modelUsed": "moving_average_7d",
    "periodDays": 7,
    "forecasts": [
      {
        "date": "2026-11-25",
        "items": [
          {
            "menuId": "550e8400-e29b-41d4-a716-446655440002",
            "menuName": "Bakso Urat Istimewa",
            "predictedQuantity": 70,
            "lowerBound": 60,
            "upperBound": 81,
            "estimatedRevenue": 1400000
          }
        ]
      }
    ],
    "summary": {
      "peakDemandDay": "2026-11-25",
      "topPredictedMenu": "Bakso Urat Istimewa",
      "expectedRevenueTrend": 0
    }
  },
  "meta": {
    "timestamp": "2026-12-09T05:20:00.000Z",
    "isFallback": false
  }
}
```

---

### 3.5 Modul Radar Tren AI (`/api/trends`)

```bash
curl -b cookies.txt -X GET "http://localhost:3000/api/trends?refresh=false"
```

Respons `200 OK`:
```json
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
          "recommendation": "Pertimbangkan pengembangan menu pedas.",
          "demandFactor": 1.1
        }
      }
    ],
    "executiveSummary": {
      "headline": "Tren permintaan bakso meningkat",
      "content": "Permintaan menu bakso menunjukkan potensi peningkatan.",
      "actionItems": [
        "Pantau kebutuhan bahan baku.",
        "Perhatikan perubahan harga daging."
      ],
      "generatedAt": "2026-11-24T22:30:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-12-09T05:22:00.000Z",
    "isFallback": false
  }
}
```

---

### 3.6 Modul Smart Shopping (`/api/shopping`, `/api/shopping/[id]`)

#### Ambil Daftar Belanja
```bash
curl -b cookies.txt -X GET \
  "http://localhost:3000/api/shopping?date=2026-11-25&status=all"
```

Respons `200 OK`:
```json
{
  "success": true,
  "message": "Daftar belanja berhasil diambil",
  "data": {
    "date": "2026-11-25",
    "totalEstimatedCost": 1755000,
    "isStockFallbackZero": false,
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
  },
  "meta": {
    "timestamp": "2026-12-09T05:25:00.000Z",
    "isFallback": false,
    "listStatus": "draft"
  }
}
```

#### Ambil Detail BOM Item Belanja
```bash
curl -b cookies.txt -X GET \
  "http://localhost:3000/api/shopping/550e8400-e29b-41d4-a716-446655440005"
```

Respons `200 OK`:
```json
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
  },
  "meta": {
    "timestamp": "2026-12-09T05:26:00.000Z"
  }
}
```

#### Perbarui Status Checklist Pembelian
```bash
curl -b cookies.txt -X PATCH \
  "http://localhost:3000/api/shopping/550e8400-e29b-41d4-a716-446655440005" \
  -H "Content-Type: application/json" \
  -d '{ "isPurchased": true }'
```

Respons `200 OK`:
```json
{
  "success": true,
  "message": "Status pembelian berhasil diperbarui",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440005",
    "isPurchased": true
  },
  "meta": {
    "timestamp": "2026-12-09T05:27:00.000Z"
  }
}
```

---

### 3.7 Modul Daily Processing Cron (`/api/cron/daily-processing`)

```bash
curl -X POST "http://localhost:3000/api/cron/daily-processing" \
  -H "Authorization: Bearer YOUR_CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "targetDate": "2026-11-25",
    "forceRerun": false
  }'
```

Respons `200 OK`:
```json
{
  "success": true,
  "message": "Daily processing berhasil dijalankan",
  "data": {
    "targetDate": "2026-11-25",
    "runId": "550e8400-e29b-41d4-a716-446655440010",
    "forecasting": "success",
    "shoppingList": "success",
    "marketTrends": "success",
    "executiveSummary": "success",
    "fallbacksTriggered": []
  },
  "meta": {
    "timestamp": "2026-12-09T05:30:00.000Z"
  }
}
```
