import { NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { validateDailyInventory } from '@/lib/validations/inventory.schema';
import type {
  DailyInventoryInputResult,
  IngredientCategory,
  InventoryItem,
  PurchaseUnit,
  StockStatusLevel,
  StockUnit,
} from '@/lib/types';

type DbRow = Record<string, unknown>;

function computeStockStatus(
  currentStock: number,
  minimumStock: number,
): StockStatusLevel {
  if (currentStock <= 0) return 'habis';
  if (currentStock < minimumStock) return 'menipis';
  return 'aman';
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const categoryFilter = searchParams.get('category')?.trim().toLowerCase() || '';
    const statusFilter = searchParams.get('status')?.trim().toLowerCase() || '';

    const supabase = await createClient();

    const [ingredientsResult, inputsResult] = await Promise.all([
      supabase
        .from('ingredients')
        .select(
          'id, name, category, base_unit, purchase_unit, conversion_factor, estimated_price, min_stock_gram',
        )
        .order('name', { ascending: true }),
      supabase
        .from('daily_inventory_inputs')
        .select('ingredient_id, physical_stock, stock_date, created_at')
        .order('stock_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    if (ingredientsResult.error) {
      throw new Error(
        `Gagal membaca tabel ingredients: ${ingredientsResult.error.message}`,
      );
    }

    if (inputsResult.error) {
      throw new Error(
        `Gagal membaca tabel daily_inventory_inputs: ${inputsResult.error.message}`,
      );
    }

    const latestStockMap = new Map<
      string,
      { physicalStock: number; lastUpdated: string | null }
    >();

    for (const row of (inputsResult.data as DbRow[] | null) ?? []) {
      const ingredientId =
        typeof row.ingredient_id === 'string' ? row.ingredient_id : '';
      if (!ingredientId || latestStockMap.has(ingredientId)) continue;

      latestStockMap.set(ingredientId, {
        physicalStock: Number(row.physical_stock ?? 0) || 0,
        lastUpdated:
          typeof row.created_at === 'string'
            ? row.created_at
            : typeof row.stock_date === 'string'
              ? row.stock_date
              : null,
      });
    }

    let items: InventoryItem[] = (
      (ingredientsResult.data as DbRow[] | null) ?? []
    ).map((row) => {
      const id = String(row.id ?? '');
      const minimumStock = Number(row.min_stock_gram ?? 0) || 0;
      const latest = latestStockMap.get(id);
      const currentStock = latest?.physicalStock ?? 0;

      return {
        id,
        name: typeof row.name === 'string' ? row.name : 'Bahan Baku',
        category: (typeof row.category === 'string'
          ? row.category
          : 'lainnya') as IngredientCategory,
        currentStock,
        minimumStock,
        unitStock: (typeof row.base_unit === 'string'
          ? row.base_unit
          : 'gram') as StockUnit,
        unitPurchase: (typeof row.purchase_unit === 'string'
          ? row.purchase_unit
          : 'kg') as PurchaseUnit,
        conversionFactor: Number(row.conversion_factor ?? 1) || 1,
        costPerUnitPurchase:
          row.estimated_price !== null && row.estimated_price !== undefined
            ? Number(row.estimated_price)
            : null,
        status: computeStockStatus(currentStock, minimumStock),
        lastUpdated: latest?.lastUpdated ?? null,
      };
    });

    if (categoryFilter) {
      items = items.filter(
        (item) => item.category.toLowerCase() === categoryFilter,
      );
    }

    if (statusFilter) {
      items = items.filter(
        (item) => item.status.toLowerCase() === statusFilter,
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Data inventory berhasil diambil.',
      data: items,
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal mengambil data inventaris dari Supabase.',
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = validateDailyInventory(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          message: firstIssue?.message ?? 'Data input stok tidak valid.',
        },
        { status: 400 },
      );
    }

    const { date, items } = parsed.data;
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const rowsToInsert = items.map((item) => ({
      ingredient_id: item.ingredientId,
      input_by: user?.id ?? null,
      stock_date: date,
      physical_stock: item.physicalStock,
      notes: item.notes ?? null,
    }));

    const { error: insertError } = await supabase
      .from('daily_inventory_inputs')
      .insert(rowsToInsert);

    if (insertError) {
      throw new Error(
        `Gagal menyimpan input stok ke Supabase: ${insertError.message}`,
      );
    }

    const result: DailyInventoryInputResult = {
      recordedDate: date,
      totalItemsUpdated: items.length,
    };

    return NextResponse.json(
      {
        success: true,
        message: 'Input stok berhasil disimpan.',
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal menyimpan input stok harian.',
      },
      { status: 500 },
    );
  }
}
