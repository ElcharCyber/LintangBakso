import { apiRequest, apiRequestWithMeta } from '@/lib/api';
import type { ApiRequestResult } from '@/lib/api';
import type {
  ShoppingListData,
  ShoppingItemDetail,
  ShoppingItemUpdateResult,
} from '@/lib/types';

const SHOPPING_ENDPOINT = '/api/shopping';

export async function getShoppingList(): Promise<ShoppingListData> {
  return apiRequest<ShoppingListData>(SHOPPING_ENDPOINT, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getShoppingListWithMeta(): Promise<
  ApiRequestResult<ShoppingListData>
> {
  return apiRequestWithMeta<ShoppingListData>(SHOPPING_ENDPOINT, {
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
