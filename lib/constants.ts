
import type {
  UserRole,
  MenuCategory,
  IngredientCategory,
  StockUnit,
  PurchaseUnit,
  StockStatusLevel,
} from './types';

/* =========================================================
   USER ROLES
========================================================= */

export const USER_ROLES: {
  value: UserRole;
  label: string;
}[] = [
  { value: 'owner', label: 'Admin/Kasir' },
  { value: 'kitchen_staff', label: 'Staf Dapur' },
];

/* =========================================================
   MENU CATEGORIES
========================================================= */

export const MENU_CATEGORIES: {
  value: MenuCategory;
  label: string;
}[] = [
  { value: 'bakso', label: 'Bakso' },
  { value: 'bundle_package', label: 'Bundle Package' },
  { value: 'gorengan', label: 'Gorengan' },
  { value: 'ice_cream_aice', label: 'Ice Cream Aice' },
  { value: 'mie', label: 'Mie' },
  { value: 'minuman', label: 'Minuman' },
  { value: 'tambahan', label: 'Tambahan' },
  { value: 'uncategorized', label: 'Uncategorized' },
];

/* =========================================================
   INGREDIENT CATEGORIES
========================================================= */

export const INGREDIENT_CATEGORIES: {
  value: IngredientCategory;
  label: string;
}[] = [
  { value: 'daging', label: 'Daging' },
  { value: 'bumbu', label: 'Bumbu' },
  { value: 'tepung', label: 'Tepung' },
  { value: 'sayuran', label: 'Sayuran' },
  { value: 'kemasan', label: 'Kemasan' },
  { value: 'lainnya', label: 'Lainnya' },
];

/* =========================================================
   STOCK UNITS
========================================================= */

export const STOCK_UNITS: {
  value: StockUnit;
  label: string;
}[] = [
  { value: 'gram', label: 'Gram' },
  { value: 'ml', label: 'Mililiter' },
  { value: 'pcs', label: 'Pcs' },
];

/* =========================================================
   PURCHASE UNITS
========================================================= */

export const PURCHASE_UNITS: {
  value: PurchaseUnit;
  label: string;
}[] = [
  { value: 'kg', label: 'Kilogram' },
  { value: 'liter', label: 'Liter' },
  { value: 'pack', label: 'Pack' },
  { value: 'ikat', label: 'Ikat' },
  { value: 'pcs', label: 'Pcs' },
  { value: 'kotak', label: 'Kotak' },
  { value: 'biji', label: 'Biji' },
];

/* =========================================================
   STOCK STATUS
========================================================= */

export const STOCK_STATUS: {
  value: StockStatusLevel;
  label: string;
}[] = [
  { value: 'aman', label: 'Aman' },
  { value: 'menipis', label: 'Menipis' },
  { value: 'habis', label: 'Habis' },
];

/* =========================================================
   SHOPPING CHECKLIST STATUS
   Menggunakan boolean sesuai API Contract 1.1.0
========================================================= */

export const SHOPPING_STATUS = [
  { value: false, label: 'Belum Dibeli' },
  { value: true, label: 'Sudah Dibeli' },
];

/* =========================================================
   API ENDPOINTS
========================================================= */

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/auth/login',
    LOGOUT: '/api/auth/logout',
  },
  SALES: {
    LIST: '/api/sales',
    UPLOAD: '/api/sales/upload',
  },
  INVENTORY: '/api/inventory',
  FORECASTING: '/api/forecasting',
  TRENDS: '/api/trends',
  SHOPPING: {
    LIST: '/api/shopping',
    DETAIL: (id: string) => `/api/shopping/${encodeURIComponent(id)}`,
  },
  CRON: {
    DAILY_PROCESSING: '/api/cron/daily-processing',
  },
};

/* =========================================================
   APPLICATION CONFIGURATION
========================================================= */

export const APP_CONFIG = {
  APP_NAME: 'Bakso Lintang',
  FORECAST_DAYS: 7,
  CURRENCY: 'IDR',
  LOCALE: 'id-ID',
  TIMEZONE: 'Asia/Jakarta',
};

/* =========================================================
   MODELED FORECASTING MENUS (25 PRODUK SARIMAX)
   44 produk intermiten lainnya dikelola melalui kebijakan operasional.
========================================================= */

export const MODELED_SARIMAX_MENUS = [
  'Air Mineral',
  'Bakso Goreng',
  'Bakso Isi Keju',
  'Bakso Jamur',
  'Bakso Jumbo Merekah',
  'Bakso Kecil',
  'Bakso Telur Asin',
  'Bakso Urat Jumbo',
  'Bakso Urat Kecil',
  'Es Jeruk',
  'Es Teh/Lemontea Refill',
  'Goreng Isi Ayam',
  'Goreng Kembang',
  'Goreng Panjang',
  'Isi Telor Ayam',
  'Isi Telor Puyuh',
  'Kemasan',
  'Lontong',
  'Mie Ayam',
  'Mie Gebres',
  'Mie Kuning/Putih',
  'Pangsit Mie',
  'Somay',
  'Tahu',
  'Tahu Putih',
] as const;

const MODELED_SARIMAX_SET = new Set(
  MODELED_SARIMAX_MENUS.map((name) => name.trim().toLowerCase()),
);

export function isModeledSarimaxMenu(menuName: string): boolean {
  return MODELED_SARIMAX_SET.has(menuName.trim().toLowerCase());
}
