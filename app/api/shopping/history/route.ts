import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';

type JoinedIngredient = {
  id: string;
  name: string;
  purchase_unit: string;
};

type PurchaseListItemRow = {
  id: string;
  list_id: string;
  ingredient_id: string;
  purchase_quantity: number;
  purchase_unit: string;
  is_bought: boolean;
  ingredients: JoinedIngredient | JoinedIngredient[] | null;
};

export async function GET() {
  const auth = await requireRole(['owner', 'kitchen_staff']);

  if (auth.error) {
    return auth.error;
  }

  try {
    const { data: lists, error: listsError } = await auth.supabase
      .from('purchase_lists')
      .select('id, purchase_date, status, created_at')
      .eq('status', 'completed')
      .order('purchase_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(60);

    if (listsError) {
      console.error('[GET /api/shopping/history] Lists error:', listsError);
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil riwayat belanja dari database.',
        500,
      );
    }

    const listRows = lists ?? [];
    if (listRows.length === 0) {
      return apiSuccess([], 'Belum ada riwayat belanja yang selesai.', 200);
    }

    const listIds = listRows.map((row) => row.id);
    const { data: itemRows, error: itemsError } = await auth.supabase
      .from('purchase_list_items')
      .select(
        'id, list_id, ingredient_id, purchase_quantity, purchase_unit, is_bought, ingredients(id, name, purchase_unit)',
      )
      .in('list_id', listIds);

    if (itemsError) {
      console.error('[GET /api/shopping/history] Items error:', itemsError);
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil rincian item riwayat belanja.',
        500,
      );
    }

    const itemsByList = new Map<
      string,
      Array<{
        id: string;
        ingredientId: string;
        ingredientName: string;
        purchaseQuantity: number;
        purchaseUnit: string;
        isPurchased: boolean;
      }>
    >();

    for (const rawRow of (itemRows ?? []) as unknown as PurchaseListItemRow[]) {
      const ingredient = Array.isArray(rawRow.ingredients)
        ? rawRow.ingredients[0]
        : rawRow.ingredients;

      const listBucket = itemsByList.get(rawRow.list_id) ?? [];
      listBucket.push({
        id: rawRow.id,
        ingredientId: rawRow.ingredient_id,
        ingredientName: ingredient?.name ?? 'Bahan tidak diketahui',
        purchaseQuantity: Number(rawRow.purchase_quantity) || 0,
        purchaseUnit:
          rawRow.purchase_unit || ingredient?.purchase_unit || 'unit',
        isPurchased: Boolean(rawRow.is_bought),
      });
      itemsByList.set(rawRow.list_id, listBucket);
    }

    const history = listRows.map((list) => {
      const items = (itemsByList.get(list.id) ?? []).sort((a, b) =>
        a.ingredientName.localeCompare(b.ingredientName, 'id-ID'),
      );
      return {
        id: list.id,
        purchaseDate: list.purchase_date,
        status: list.status,
        createdAt: list.created_at,
        totalItems: items.length,
        purchasedItems: items.filter((item) => item.isPurchased).length,
        items,
      };
    });

    return apiSuccess(history, 'Riwayat belanja berhasil diambil.', 200);
  } catch (error) {
    console.error('[GET /api/shopping/history] Unexpected error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat mengambil riwayat belanja.',
      500,
    );
  }
}
