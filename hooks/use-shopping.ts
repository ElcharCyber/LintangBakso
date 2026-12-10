'use client';

import { useCallback } from 'react';
import { useApiQuery } from '@/hooks/use-api';
import {
  getShoppingListWithMeta,
  getShoppingItemDetailWithMeta,
} from '@/lib/services/shopping.service';

export function useShoppingList() {
  const fetcher = useCallback(() => getShoppingListWithMeta(), []);
  return useApiQuery(fetcher);
}

export function useShoppingItemDetail(id: string) {
  const fetcher = useCallback(() => getShoppingItemDetailWithMeta(id), [id]);
  return useApiQuery(fetcher);
}