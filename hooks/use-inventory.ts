'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  ApiErrorResponse,
  ApiResponse,
  DailyInventoryInputPayload,
  DailyInventoryInputResult,
  InventoryItem,
} from '@/lib/types';

/* ---------- Tanggal (zona Asia/Jakarta) ---------- */

export function getJakartaDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

/** true jika `lastUpdated` jatuh pada hari ini (waktu Jakarta). */
export function isUpdatedToday(lastUpdated: string | null): boolean {
  if (!lastUpdated) return false;

  const parsed = new Date(lastUpdated);
  if (Number.isNaN(parsed.getTime())) return false;

  return getJakartaDate(parsed) === getJakartaDate(new Date());
}

/* ---------- Request ---------- */

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });

  const body = (await response.json().catch(() => null)) as
    | ApiResponse<T>
    | ApiErrorResponse
    | { success?: boolean; message?: string }
    | null;

  if (!response.ok || !body || body.success !== true) {
    const message =
      body && 'error' in body && body.error?.message
        ? body.error.message
        : body && 'message' in body && body.message
          ? body.message
          : 'Terjadi kesalahan saat menghubungi server.';

    throw new Error(message);
  }

  return (body as ApiResponse<T>).data;
}

// Data GET /api/inventory bisa berupa array langsung atau objek berisi items.
function toItems(data: unknown): InventoryItem[] {
  if (Array.isArray(data)) return data as InventoryItem[];

  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.items)) return record.items as InventoryItem[];
    if (Array.isArray(record.ingredients)) {
      return record.ingredients as InventoryItem[];
    }
  }

  return [];
}

/* ---------- Hook ---------- */

function deriveStatus(
  stock: number,
  minimum: number,
): InventoryItem['status'] {
  if (stock <= 0) return 'habis';
  if (stock < minimum) return 'menipis';
  return 'aman';
}

/**
 * `preview`: data contoh untuk mode preview (hanya development).
 * Jika diisi, hook tidak memanggil API dan menyimpan perubahan secara lokal.
 */
export function useInventory(preview?: InventoryItem[]) {
  const [items, setItems] = useState<InventoryItem[]>(preview ?? []);
  const [loading, setLoading] = useState(!preview);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (preview) return;

    let cancelled = false;

    async function fetchInventory() {
      try {
        const data = await request<unknown>('/api/inventory');
        if (cancelled) return;

        setItems(toItems(data));
        setError(null);
      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error ? err.message : 'Gagal mengambil data stok.',
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchInventory();

    return () => {
      cancelled = true;
    };
  }, [reloadKey, preview]);

  const reload = useCallback(() => {
    if (preview) return;

    setLoading(true);
    setReloadKey((key) => key + 1);
  }, [preview]);

  /** Simpan stok fisik satu bahan. Melempar Error jika gagal. */
  const saveStock = useCallback(
    async (ingredientId: string, physicalStock: number) => {
      if (preview) {
        setItems((previous) =>
          previous.map((item) =>
            item.id === ingredientId
              ? {
                  ...item,
                  currentStock: physicalStock,
                  status: deriveStatus(physicalStock, item.minimumStock),
                  lastUpdated: new Date().toISOString(),
                }
              : item,
          ),
        );

        return {
          recordedDate: getJakartaDate(new Date()),
          totalItemsUpdated: 1,
        } as DailyInventoryInputResult;
      }

      const payload: DailyInventoryInputPayload = {
        date: getJakartaDate(new Date()),
        items: [{ ingredientId, physicalStock }],
      };

      setSaving(true);

      try {
        const result = await request<DailyInventoryInputResult>(
          '/api/inventory',
          { method: 'POST', body: JSON.stringify(payload) },
        );

        reload();
        return result;
      } finally {
        setSaving(false);
      }
    },
    [reload, preview],
  );

  return { items, loading, error, saving, reload, saveStock };
}
