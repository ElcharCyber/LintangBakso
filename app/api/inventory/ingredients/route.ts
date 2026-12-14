import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import type { Database } from '@/lib/supabase/database.types';

type BaseUnit = Database['public']['Tables']['ingredients']['Insert']['base_unit'];
type PurchaseUnit = Database['public']['Tables']['ingredients']['Insert']['purchase_unit'];
type IngredientCategory = NonNullable<
  Database['public']['Tables']['ingredients']['Insert']['category']
>;

const ALLOWED_BASE_UNITS = new Set<BaseUnit>(['gram', 'ml', 'pcs', 'butir']);
const ALLOWED_PURCHASE_UNITS = new Set<PurchaseUnit>([
  'gram',
  'kg',
  'liter',
  'pack',
  'ikat',
  'pcs',
  'kotak',
  'biji',
  'sachet',
  'plastik',
]);
const ALLOWED_CATEGORIES = new Set<IngredientCategory>([
  'daging',
  'bumbu',
  'tepung',
  'sayuran',
  'kemasan',
  'lainnya',
]);

export async function POST(request: NextRequest) {
  const auth = await requireRole(['owner', 'kitchen_staff']);
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return apiError('BAD_REQUEST', 'Body harus berupa objek JSON.', 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return apiError('BAD_REQUEST', 'JSON tidak valid.', 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const rawCategory =
    typeof body.category === 'string' ? body.category.trim().toLowerCase() : 'lainnya';
  const rawBaseUnit =
    typeof body.baseUnit === 'string' ? body.baseUnit.trim().toLowerCase() : 'gram';
  const rawPurchaseUnit =
    typeof body.purchaseUnit === 'string'
      ? body.purchaseUnit.trim().toLowerCase()
      : rawBaseUnit;
  const minStock = Number(body.minimumStock ?? 0);
  const initialStock = Number(body.initialStock ?? 0);

  if (!name) {
    return apiError('VALIDATION_ERROR', 'Nama bahan baku wajib diisi.', 422);
  }

  const category: IngredientCategory = ALLOWED_CATEGORIES.has(
    rawCategory as IngredientCategory,
  )
    ? (rawCategory as IngredientCategory)
    : 'lainnya';

  const baseUnit: BaseUnit = ALLOWED_BASE_UNITS.has(rawBaseUnit as BaseUnit)
    ? (rawBaseUnit as BaseUnit)
    : 'gram';

  const purchaseUnit: PurchaseUnit = ALLOWED_PURCHASE_UNITS.has(
    rawPurchaseUnit as PurchaseUnit,
  )
    ? (rawPurchaseUnit as PurchaseUnit)
    : baseUnit === 'butir'
      ? 'biji'
      : baseUnit === 'ml'
        ? 'liter'
        : baseUnit === 'pcs'
          ? 'pcs'
          : 'kg';

  const conversionFactor =
    (baseUnit === 'gram' && purchaseUnit === 'kg') ||
    (baseUnit === 'ml' && purchaseUnit === 'liter')
      ? 1000
      : 1;

  try {
    const { data: created, error: insertError } = await auth.supabase
      .from('ingredients')
      .insert({
        name,
        category,
        base_unit: baseUnit,
        purchase_unit: purchaseUnit,
        conversion_factor: conversionFactor,
        estimated_price: 0,
        min_stock_gram: Number.isFinite(minStock) && minStock >= 0 ? minStock : 0,
      })
      .select('id, name, category, base_unit, purchase_unit, min_stock_gram')
      .single();

    if (insertError || !created) {
      return apiError(
        'INTERNAL_ERROR',
        insertError?.message || 'Gagal menambahkan bahan baku.',
        500,
      );
    }

    if (Number.isFinite(initialStock) && initialStock > 0) {
      const today = new Date().toLocaleDateString('en-CA', {
        timeZone: 'Asia/Jakarta',
      });
      await auth.supabase.from('daily_inventory_inputs').insert({
        ingredient_id: created.id,
        stock_date: today,
        physical_stock: initialStock,
        input_by: auth.user.id,
      });
    }

    return apiSuccess(created, 'Bahan baku baru berhasil ditambahkan.', 201);
  } catch (error) {
    console.error('[POST /api/inventory/ingredients] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan saat menyimpan bahan baku baru.',
      500,
    );
  }
}
