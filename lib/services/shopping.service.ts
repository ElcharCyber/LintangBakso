import { apiRequest, apiRequestWithMeta } from '@/lib/api';
import type { ApiRequestResult } from '@/lib/api';
import type {
  ShoppingListData,
  ShoppingItemDetail,
  ShoppingItemUpdateResult,
} from '@/lib/types';

const SHOPPING_ENDPOINT = '/api/shopping';

export type ShoppingStatusFilter = 'all' | 'pending' | 'purchased';

export interface ShoppingQueryParams {
  date?: string;
  status?: ShoppingStatusFilter;
}

function buildShoppingListUrl(params: ShoppingQueryParams = {}): string {
  const query = new URLSearchParams();

  if (params.date) query.set('date', params.date);
  if (params.status) query.set('status', params.status);

  const queryString = query.toString();
  return queryString ? `${SHOPPING_ENDPOINT}?${queryString}` : SHOPPING_ENDPOINT;
}

/**
 * Mengambil daftar belanja dengan filter opsional.
 * GET /api/shopping
 */
export async function getShoppingList(
  params: ShoppingQueryParams = {},
): Promise<ShoppingListData> {
  return apiRequest<ShoppingListData>(buildShoppingListUrl(params), {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getShoppingListWithMeta(
  params: ShoppingQueryParams = {},
): Promise<ApiRequestResult<ShoppingListData>> {
  return apiRequestWithMeta<ShoppingListData>(buildShoppingListUrl(params), {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getShoppingItemDetailWithMeta(
  id: string,
  options?: {
    signal?: AbortSignal;
  },
): Promise<ApiRequestResult<ShoppingItemDetail>> {
  if (!id.trim()) {
    throw new Error('ID item belanja wajib diisi.');
  }

  return apiRequestWithMeta<ShoppingItemDetail>(
    `${SHOPPING_ENDPOINT}/${encodeURIComponent(id)}`,
    {
      method: 'GET',
      cache: 'no-store',
      signal: options?.signal,
    },
  );
}

export async function getShoppingItemDetail(
  id: string,
): Promise<ShoppingItemDetail> {
  if (!id.trim()) {
    throw new Error('ID item belanja wajib diisi.');
  }

  return apiRequest<ShoppingItemDetail>(
    `${SHOPPING_ENDPOINT}/${encodeURIComponent(id)}`,
    {
      method: 'GET',
      cache: 'no-store',
    },
  );
}

export interface ShoppingHistoryItem {
  id: string;
  ingredientId: string;
  ingredientName: string;
  purchaseQuantity: number;
  purchaseUnit: string;
  isPurchased: boolean;
}

export interface ShoppingHistoryEntry {
  id: string;
  purchaseDate: string;
  status: string;
  createdAt: string;
  totalItems: number;
  purchasedItems: number;
  items: ShoppingHistoryItem[];
}

/**
 * Mengambil riwayat daftar belanja harian yang sudah selesai.
 * GET /api/shopping/history
 */
export async function getShoppingHistory(): Promise<ShoppingHistoryEntry[]> {
  return apiRequest<ShoppingHistoryEntry[]>(`${SHOPPING_ENDPOINT}/history`, {
    method: 'GET',
    cache: 'no-store',
  });
}

/**
 * Menghapus permanen satu riwayat daftar belanja harian.
 * DELETE /api/shopping/history/[listId]
 */
export async function deleteShoppingHistoryList(
  listId: string,
): Promise<{ id: string; purchaseDate: string }> {
  if (!listId.trim()) {
    throw new Error('ID riwayat belanja wajib diisi.');
  }

  return apiRequest<{ id: string; purchaseDate: string }>(
    `${SHOPPING_ENDPOINT}/history/${encodeURIComponent(listId)}`,
    {
      method: 'DELETE',
    },
  );
}

/**
 * Menghitung ulang daftar belanja aktif dari proyeksi permintaan + BOM untuk N hari ke depan (1..7).
 * POST /api/shopping/recalculate
 */
export async function recalculateShoppingList(
  horizonDays: number,
): Promise<{
  purchaseListId: string;
  targetDate: string;
  endDate: string;
  horizonDays: number;
  itemCount: number;
  shoppingData: ShoppingListData;
}> {
  return apiRequest<{
    purchaseListId: string;
    targetDate: string;
    endDate: string;
    horizonDays: number;
    itemCount: number;
    shoppingData: ShoppingListData;
  }>(`${SHOPPING_ENDPOINT}/recalculate`, {
    method: 'POST',
    body: JSON.stringify({ horizonDays }),
  });
}

/**
 * Menyelesaikan daftar belanja aktif & memindahkannya ke Riwayat Belanja.
 * POST /api/shopping/complete
 */
export async function completeShoppingList(
  date?: string,
): Promise<{ id: string; purchaseDate: string; status: string }> {
  return apiRequest<{ id: string; purchaseDate: string; status: string }>(
    `${SHOPPING_ENDPOINT}/complete`,
    {
      method: 'POST',
      body: JSON.stringify(date ? { date } : {}),
    },
  );
}

/**
 * Memperbarui status pembelian.
 * PATCH /api/shopping/[id]
 */
export async function updateShoppingItemStatus(
  id: string,
  isPurchased: boolean,
): Promise<ShoppingItemUpdateResult> {
  if (!id.trim()) {
    throw new Error('ID item belanja wajib diisi.');
  }

  return apiRequest<ShoppingItemUpdateResult>(
    `${SHOPPING_ENDPOINT}/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        isPurchased,
      }),
    },
  );
}
