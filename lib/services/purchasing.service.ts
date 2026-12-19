import type { SupabaseClient } from '@supabase/supabase-js';
import { addDaysToIsoDate } from '@/lib/ai';
import type { Database } from '@/lib/supabase/database.types';
import type { PurchaseUnit, ShoppingItem } from '@/lib/types';

export interface GenerateShoppingListInput {
  supabase: SupabaseClient<Database>;
  targetDate: string;
  runId: string | null;
  predictedQtyByMenu: Map<string, number>;
}

export interface GenerateShoppingListOutput {
  purchaseListId: string;
  totalCost: number;
  itemCount: number;
  isStockFallbackZero: boolean;
  fallbacks: string[];
  items: ShoppingItem[];
}

export async function generateShoppingListForDate({
  supabase,
  targetDate,
  runId,
  predictedQtyByMenu,
}: GenerateShoppingListInput): Promise<GenerateShoppingListOutput> {
  const fallbacks: string[] = [];

  if (predictedQtyByMenu.size === 0) {
    throw new Error(
      `Tidak ada proyeksi permintaan menu untuk tanggal ${targetDate}.`,
    );
  }

  const prevDate = addDaysToIsoDate(targetDate, -1);

  const [ingredientsRes, recipesRes, latestInputsRes] = await Promise.all([
    supabase
      .from('ingredients')
      .select(
        'id, name, min_stock_gram, conversion_factor, purchase_unit, estimated_price',
      ),
    supabase
      .from('recipe_items')
      .select('menu_id, ingredient_id, quantity_per_portion'),
    supabase
      .from('daily_inventory_inputs')
      .select('ingredient_id, physical_stock, stock_date, created_at')
      .order('stock_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (ingredientsRes.error) {
    throw new Error(
      `Gagal membaca master bahan baku: ${ingredientsRes.error.message}`,
    );
  }
  if (recipesRes.error) {
    throw new Error(
      `Gagal membaca komposisi resep (BOM): ${recipesRes.error.message}`,
    );
  }
  if (latestInputsRes.error) {
    throw new Error(
      `Gagal membaca riwayat stok terbaru: ${latestInputsRes.error.message}`,
    );
  }

  const ingredientMap = new Map(
    (ingredientsRes.data ?? []).map((item) => [item.id, item]),
  );

  // 1. Hitung kebutuhan kotor (gross requirement) per bahan baku
  const grossByIngredient = new Map<string, number>();

  for (const recipe of recipesRes.data ?? []) {
    const predictedQty = predictedQtyByMenu.get(recipe.menu_id) ?? 0;
    if (predictedQty <= 0) continue;

    if (!ingredientMap.has(recipe.ingredient_id)) continue;

    const requirement =
      predictedQty * (Number(recipe.quantity_per_portion) || 0);
    if (requirement <= 0) continue;

    grossByIngredient.set(
      recipe.ingredient_id,
      (grossByIngredient.get(recipe.ingredient_id) ?? 0) + requirement,
    );
  }

  // 2. Ambil sisa stok fisik terbaru per bahan baku (prioritas prevDate, lalu stok terbaru)
  const stockByIngredient = new Map<string, number>();
  for (const input of latestInputsRes.data ?? []) {
    if (input.stock_date === prevDate && !stockByIngredient.has(input.ingredient_id)) {
      stockByIngredient.set(
        input.ingredient_id,
        Number(input.physical_stock) || 0,
      );
    }
  }

  for (const input of latestInputsRes.data ?? []) {
    if (!stockByIngredient.has(input.ingredient_id)) {
      stockByIngredient.set(
        input.ingredient_id,
        Number(input.physical_stock) || 0,
      );
    }
  }

  let isStockFallbackZero = false;

  if (stockByIngredient.size === 0 && grossByIngredient.size > 0) {
    isStockFallbackZero = true;
    fallbacks.push(
      `missing_stock_fallback_zero: Input stok fisik untuk ${prevDate} tidak ditemukan, sisa stok diasumsikan 0.`,
    );
  }

  // 3. Hitung kebutuhan bersih (net), pembulatan ke satuan beli, dan subtotal
  const itemRows: Database['public']['Tables']['purchase_list_items']['Insert'][] =
    [];
  let totalCost = 0;

  for (const [ingredientId, rawGross] of grossByIngredient.entries()) {
    const ingredient = ingredientMap.get(ingredientId);
    if (!ingredient) continue;

    let remainingStock = stockByIngredient.get(ingredientId);
    if (remainingStock === undefined) {
      remainingStock = 0;
      if (!isStockFallbackZero) {
        isStockFallbackZero = true;
        fallbacks.push(
          `missing_stock_fallback_zero: Sebagian bahan tidak memiliki catatan stok untuk ${prevDate}, sisa stok diasumsikan 0.`,
        );
      }
    }

    const grossRequirement = Number(rawGross.toFixed(2));
    const minStock = Math.max(0, Number(ingredient.min_stock_gram) || 0);
    // Pastikan stok akhir setelah memenuhi kebutuhan demand tetap berada minimal di stok minimum.
    const netRequirement = Number(
      Math.max(0, grossRequirement + minStock - remainingStock).toFixed(2),
    );

    const conversionFactor = Math.max(
      1,
      Number(ingredient.conversion_factor) || 1,
    );
    const purchaseQuantity =
      netRequirement > 0 ? Math.ceil(netRequirement / conversionFactor) : 0;

    const unitPrice = Number(ingredient.estimated_price) || 0;
    const estimatedSubtotal = Math.round(purchaseQuantity * unitPrice);

    totalCost += estimatedSubtotal;

    itemRows.push({
      list_id: '', // diisi setelah header purchase_lists dibuat
      ingredient_id: ingredientId,
      gross_requirement: grossRequirement,
      remaining_stock: remainingStock,
      net_requirement: netRequirement,
      purchase_quantity: purchaseQuantity,
      purchase_unit: ingredient.purchase_unit,
      estimated_subtotal: estimatedSubtotal,
      is_bought: false,
    });
  }

  let resolvedRunId = runId;
  if (!resolvedRunId) {
    const { data: latestRun, error: latestRunError } = await supabase
      .from('forecast_runs')
      .select('id')
      .order('generated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestRunError || !latestRun) {
      throw new Error(
        'Gagal menentukan run_id forecast_runs untuk menyimpan daftar belanja.',
      );
    }

    resolvedRunId = latestRun.id;
  }

  // 4. Simpan ke purchase_lists dan purchase_list_items
  const { data: createdList, error: listInsertError } = await supabase
    .from('purchase_lists')
    .insert({
      run_id: resolvedRunId,
      purchase_date: targetDate,
      total_cost: totalCost,
      status: 'draft',
    })
    .select('id')
    .single();

  if (listInsertError || !createdList) {
    throw new Error(
      `Gagal menyimpan daftar belanja: ${listInsertError?.message ?? 'Unknown error'}`,
    );
  }

  let insertedShoppingItems: ShoppingItem[] = [];

  if (itemRows.length > 0) {
    const payload = itemRows.map((row) => ({
      ...row,
      list_id: createdList.id,
    }));

    const { data: insertedRows, error: itemsInsertError } = await supabase
      .from('purchase_list_items')
      .insert(payload)
      .select(
        'id, ingredient_id, gross_requirement, remaining_stock, net_requirement, purchase_quantity, purchase_unit, estimated_subtotal, is_bought',
      );

    if (itemsInsertError) {
      await supabase.from('purchase_lists').delete().eq('id', createdList.id);
      throw new Error(
        `Gagal menyimpan item daftar belanja: ${itemsInsertError.message}`,
      );
    }

    insertedShoppingItems = (insertedRows ?? [])
      .map((row) => {
        const ingredient = ingredientMap.get(row.ingredient_id);
        return {
          id: row.id,
          ingredientId: row.ingredient_id,
          ingredientName: ingredient?.name ?? 'Bahan Baku',
          grossRequirement: Number(row.gross_requirement) || 0,
          remainingStock: Number(row.remaining_stock) || 0,
          netRequirement: Number(row.net_requirement) || 0,
          purchaseQuantity: Number(row.purchase_quantity) || 0,
          purchaseUnit: (row.purchase_unit ||
            ingredient?.purchase_unit ||
            'kg') as PurchaseUnit,
          estimatedSubtotal: Number(row.estimated_subtotal) || 0,
          isPurchased: Boolean(row.is_bought),
        };
      })
      .sort((a, b) => a.ingredientName.localeCompare(b.ingredientName, 'id'));
  }

  return {
    purchaseListId: createdList.id,
    totalCost,
    itemCount: itemRows.length,
    isStockFallbackZero,
    fallbacks,
    items: insertedShoppingItems,
  };
}
