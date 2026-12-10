import type {
  InventoryItem,
  ShoppingListData,
  User,
} from '@/lib/types';

/**
 * Data contoh untuk melihat dashboard staf tanpa backend.
 * Hanya dipakai lewat /dashboard?preview=staff saat `npm run dev`.
 * Hapus file ini jika backend sudah terhubung.
 */

export const PREVIEW_STAFF_USER: User = {
  id: 'preview-staff',
  name: 'Staff Dapur Contoh',
  email: 'staff@contoh.test',
  role: 'kitchen_staff',
};

export function getStaffPreviewData(): {
  inventory: InventoryItem[];
  shopping: ShoppingListData;
} {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const base = {
    unitPurchase: 'kg' as const,
    conversionFactor: 1000,
    costPerUnitPurchase: 35000,
  };

  const inventory: InventoryItem[] = [
    { id: 'ing-1', name: 'Daging sapi', category: 'daging', currentStock: 0, minimumStock: 5000, unitStock: 'gram', status: 'habis', lastUpdated: yesterday, ...base },
    { id: 'ing-2', name: 'Tepung tapioka', category: 'tepung', currentStock: 1800, minimumStock: 4000, unitStock: 'gram', status: 'menipis', lastUpdated: yesterday, ...base },
    { id: 'ing-3', name: 'Bawang putih', category: 'bumbu', currentStock: 900, minimumStock: 2000, unitStock: 'gram', status: 'menipis', lastUpdated: yesterday, ...base },
    { id: 'ing-4', name: 'Ayam', category: 'daging', currentStock: 18000, minimumStock: 6000, unitStock: 'gram', status: 'aman', lastUpdated: now, ...base },
    { id: 'ing-5', name: 'Minyak goreng', category: 'lainnya', currentStock: 8000, minimumStock: 3000, unitStock: 'ml', unitPurchase: 'liter', conversionFactor: 1000, costPerUnitPurchase: 18000, status: 'aman', lastUpdated: now },
    { id: 'ing-6', name: 'Daun bawang', category: 'sayuran', currentStock: 1500, minimumStock: 500, unitStock: 'gram', status: 'aman', lastUpdated: yesterday, ...base },
  ];

  const shopping: ShoppingListData = {
    date: now.slice(0, 10),
    totalEstimatedCost: 450000,
    isStockFallbackZero: false,
    items: [
      { id: 'shop-1', ingredientId: 'ing-1', ingredientName: 'Daging sapi', grossRequirement: 12000, remainingStock: 0, netRequirement: 12000, purchaseQuantity: 12, purchaseUnit: 'kg', estimatedSubtotal: 300000, isPurchased: false },
      { id: 'shop-2', ingredientId: 'ing-2', ingredientName: 'Tepung tapioka', grossRequirement: 5000, remainingStock: 1800, netRequirement: 3200, purchaseQuantity: 4, purchaseUnit: 'kg', estimatedSubtotal: 60000, isPurchased: true },
      { id: 'shop-3', ingredientId: 'ing-3', ingredientName: 'Bawang putih', grossRequirement: 3000, remainingStock: 900, netRequirement: 2100, purchaseQuantity: 3, purchaseUnit: 'kg', estimatedSubtotal: 90000, isPurchased: false },
    ],
  };

  return { inventory, shopping };
}