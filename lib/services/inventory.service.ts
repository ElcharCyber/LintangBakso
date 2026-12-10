import { apiRequest } from '@/lib/api';
import type {
  InventoryItem,
  DailyInventoryInputPayload,
  DailyInventoryInputResult,
  IngredientCategory,
  StockStatusLevel,
} from '@/lib/types';

const INVENTORY_ENDPOINT = '/api/inventory';

export interface InventoryQueryParams {
  category?: IngredientCategory | string;
  status?: StockStatusLevel;
}

/**
 * Mengambil daftar inventaris dengan filter opsional.
 * GET /api/inventory
 */
export async function getInventory(
  params: InventoryQueryParams = {},
): Promise<InventoryItem[]> {
  const query = new URLSearchParams();

  if (params.category) query.set('category', params.category);
  if (params.status) query.set('status', params.status);

  const queryString = query.toString();
  const url = queryString
    ? `${INVENTORY_ENDPOINT}?${queryString}`
    : INVENTORY_ENDPOINT;

  return apiRequest<InventoryItem[]>(url, {
    method: 'GET',
    cache: 'no-store',
  });
}

/**
 * Menyimpan input stok fisik harian.
 * POST /api/inventory
 */
export async function submitDailyInventory(
  payload: DailyInventoryInputPayload,
): Promise<DailyInventoryInputResult> {
  return apiRequest<DailyInventoryInputResult>(INVENTORY_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}
