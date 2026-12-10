import { NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import type { PurchaseUnit, ShoppingItem, ShoppingListData } from '@/lib/types';

type DbRow = Record<string, unknown>;

function toNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toStringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

export async function GET() {
  try {
    const supabase = await createClient();

    const { data: listRows, error: listError } = await supabase
      .from('purchase_lists')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1);

    if (listError) {
      throw new Error(
        `Gagal membaca tabel purchase_lists: ${listError.message}`,
      );
    }

    const latestList = (listRows?.[0] as DbRow | undefined) ?? null;

    if (!latestList) {
      const emptyData: ShoppingListData = {
        date: new Date().toISOString().slice(0, 10),
        totalEstimatedCost: 0,
        isStockFallbackZero: false,
        items: [],
      };

      return NextResponse.json({
        success: true,
        message: 'Belum ada daftar belanja.',
        data: emptyData,
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    }

    let itemRows: DbRow[] = [];

    if (latestList.id) {
      const { data: byPurchaseListId, error: err1 } = await supabase
        .from('purchase_list_items')
        .select('*')
        .eq('purchase_list_id', latestList.id);

      if (!err1 && byPurchaseListId && byPurchaseListId.length > 0) {
        itemRows = byPurchaseListId as DbRow[];
      } else {
        const { data: byListId, error: err2 } = await supabase
          .from('purchase_list_items')
          .select('*')
          .eq('list_id', latestList.id);

        if (!err2 && byListId) {
          itemRows = byListId as DbRow[];
        }
      }
    }

    const ingredientIds = Array.from(
      new Set(
        itemRows
          .map((row) => toStringValue(row.ingredient_id))
          .filter(Boolean),
      ),
    );

    const ingredientMap = new Map<
      string,
      { name: string; unitPurchase: string }
    >();

    if (ingredientIds.length > 0) {
      const { data: ingredients } = await supabase
        .from('ingredients')
        .select('id, name, unit_purchase')
        .in('id', ingredientIds);

      if (Array.isArray(ingredients)) {
        for (const ing of ingredients as DbRow[]) {
          const id = toStringValue(ing.id);
          if (id) {
            ingredientMap.set(id, {
              name: toStringValue(ing.name, 'Bahan Baku'),
              unitPurchase: toStringValue(ing.unit_purchase, 'kg'),
            });
          }
        }
      }
    }

    const items: ShoppingItem[] = itemRows.map((row) => {
      const ingredientId = toStringValue(row.ingredient_id, 'unknown');
      const ingInfo = ingredientMap.get(ingredientId);

      return {
        id: toStringValue(row.id, ingredientId),
        ingredientId,
        ingredientName:
          toStringValue(row.ingredient_name) ||
          ingInfo?.name ||
          `Bahan ${ingredientId}`,
        grossRequirement: toNumber(row.gross_requirement, 0),
        remainingStock: toNumber(row.remaining_stock ?? row.current_stock, 0),
        netRequirement: toNumber(row.net_requirement, 0),
        purchaseQuantity: toNumber(
          row.purchase_quantity ?? row.recommended_qty,
          0,
        ),
        purchaseUnit: (toStringValue(row.purchase_unit) ||
          ingInfo?.unitPurchase ||
          'kg') as PurchaseUnit,
        estimatedSubtotal: toNumber(
          row.estimated_subtotal ?? row.estimated_cost,
          0,
        ),
        isPurchased: Boolean(row.is_bought ?? row.is_purchased),
      };
    });

    const computedTotal = items.reduce(
      (sum, item) => sum + item.estimatedSubtotal,
      0,
    );

    const data: ShoppingListData = {
      date:
        toStringValue(latestList.purchase_date) ||
        toStringValue(latestList.list_date) ||
        toStringValue(latestList.target_date) ||
        toStringValue(latestList.created_at).slice(0, 10) ||
        new Date().toISOString().slice(0, 10),
      totalEstimatedCost: toNumber(
        latestList.total_estimated_cost ?? latestList.total_cost,
        computedTotal,
      ),
      isStockFallbackZero: Boolean(latestList.is_stock_fallback_zero),
      items,
    };

    return NextResponse.json({
      success: true,
      message: 'Data daftar belanja berhasil diambil.',
      data,
      meta: {
        timestamp:
          toStringValue(latestList.created_at) || new Date().toISOString(),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal mengambil daftar belanja dari Supabase.',
      },
      { status: 500 },
    );
  }
}
