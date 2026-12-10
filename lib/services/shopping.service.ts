import { apiRequest } from '@/lib/api';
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

/**
 * Mengambil daftar belanja dengan filter opsional.
 * GET /api/shopping
 */
export async function getShoppingList(
  params: ShoppingQueryParams = {},
): Promise<ShoppingListData> {
  const query = new URLSearchParams();

  if (params.date) query.set('date', params.date);
  if (params.status) query.set('status', params.status);

  const queryString = query.toString();
  const url = queryString
    ? `${SHOPPING_ENDPOINT}?${queryString}`
    : SHOPPING_ENDPOINT;

  return apiRequest<ShoppingListData>(url, {
    method: 'GET',
    cache: 'no-store',
  });
}

/**
 * Mengambil detail item belanja.
 * GET /api/shopping/[id]
 */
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
