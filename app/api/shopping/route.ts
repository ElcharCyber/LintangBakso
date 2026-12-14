import { NextRequest } from 'next/server';
import { addDaysToIsoDate, getJakartaDateString } from '@/lib/ai';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import type {
  PurchaseUnit,
  ShoppingItem,
  ShoppingListData,
} from '@/lib/types';
import { validateShoppingQuery } from '@/lib/validations/shopping.schema';

type JoinedIngredient = {
  id: string;
  name: string;
  purchase_unit: PurchaseUnit;
};

type PurchaseListItemRow = {
  id: string;
  ingredient_id: string;
  gross_requirement: number;
  remaining_stock: number;
  net_requirement: number;
  purchase_quantity: number;
  purchase_unit: string;
  estimated_subtotal: number;
  is_bought: boolean;
  ingredients: JoinedIngredient | JoinedIngredient[] | null;
};

function getLocalJakartaDateString(offsetDays = 0): string {
  return getJakartaDateString(offsetDays);
}

export async function GET(request: NextRequest) {
  const auth = await requireRole(['owner', 'kitchen_staff']);

  if (auth.error) {
    return auth.error;
  }

  const { searchParams } = request.nextUrl;

  const validation = validateShoppingQuery({
    date: searchParams.get('date') ?? undefined,
    status: searchParams.get('status') ?? undefined,
  });

  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));

    return apiError(
      'VALIDATION_ERROR',
      'Parameter query daftar belanja tidak valid.',
      422,
      details,
    );
  }

  const { date, status } = validation.data;
  const todayJakarta = getLocalJakartaDateString(0);
  const tomorrowJakarta = getLocalJakartaDateString(1);

  try {
    let targetList = null;

    if (date) {
      const { data: exactList, error: exactError } = await auth.supabase
        .from('purchase_lists')
        .select('*')
        .eq('purchase_date', date)
        .neq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (exactError) {
        console.error('[GET /api/shopping] Exact date query error:', exactError);
        return apiError(
          'INTERNAL_ERROR',
          'Gagal mengambil daftar belanja dari database.',
          500,
        );
      }

      targetList = exactList;
    } else {
      // Prioritaskan daftar belanja aktif (belum diselesaikan) hari ini/mendatang, fallback ke aktif terbaru.
      const { data: upcomingList, error: upcomingError } = await auth.supabase
        .from('purchase_lists')
        .select('*')
        .neq('status', 'completed')
        .gte('purchase_date', todayJakarta)
        .order('purchase_date', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (upcomingError) {
        console.error(
          '[GET /api/shopping] Upcoming list query error:',
          upcomingError,
        );
        return apiError(
          'INTERNAL_ERROR',
          'Gagal mengambil daftar belanja dari database.',
          500,
        );
      }

      if (upcomingList) {
        targetList = upcomingList;
      } else {
        const { data: latestList, error: latestError } = await auth.supabase
          .from('purchase_lists')
          .select('*')
          .neq('status', 'completed')
          .order('purchase_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latestError) {
          console.error(
            '[GET /api/shopping] Latest list query error:',
            latestError,
          );
          return apiError(
            'INTERNAL_ERROR',
            'Gagal mengambil daftar belanja dari database.',
            500,
          );
        }

        targetList = latestList;
      }
    }

    if (!targetList) {
      const emptyData: ShoppingListData = {
        date: date ?? tomorrowJakarta,
        totalEstimatedCost: 0,
        isStockFallbackZero: false,
        items: [],
      };

      return apiSuccess(
        emptyData,
        'Daftar belanja belum tersedia',
        200,
        {
          isFallback: true,
          fallbackReason: date
            ? `Belum ada daftar belanja untuk tanggal ${date}.`
            : 'Daftar belanja belum dihasilkan.',
        },
      );
    }

    const prevDate = addDaysToIsoDate(targetList.purchase_date, -1);

    const [itemsResult, historyResult, stockInputsResult] = await Promise.all([
      auth.supabase
        .from('purchase_list_items')
        .select(
          'id, ingredient_id, gross_requirement, remaining_stock, net_requirement, purchase_quantity, purchase_unit, estimated_subtotal, is_bought, ingredients!inner(id, name, purchase_unit)',
        )
        .eq('list_id', targetList.id),
      auth.supabase
        .from('purchase_lists')
        .select('id, purchase_date, status, total_cost')
        .order('purchase_date', { ascending: false })
        .limit(14),
      auth.supabase
        .from('daily_inventory_inputs')
        .select('id')
        .eq('stock_date', prevDate)
        .limit(1),
    ]);

    if (itemsResult.error) {
      console.error('[GET /api/shopping] Items query error:', itemsResult.error);
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil detail item daftar belanja.',
        500,
      );
    }

    const rawItems = (itemsResult.data ?? []) as unknown as PurchaseListItemRow[];

    const mappedItems: ShoppingItem[] = rawItems
      .filter((row) => {
        if (status === 'pending') return !row.is_bought;
        if (status === 'purchased') return Boolean(row.is_bought);
        return true;
      })
      .map((row) => {
        const ingredient = Array.isArray(row.ingredients)
          ? row.ingredients[0]
          : row.ingredients;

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

    const computedSubtotal = mappedItems.reduce(
      (sum, item) => sum + item.estimatedSubtotal,
      0,
    );

    const totalEstimatedCost =
      status === 'all' && Number(targetList.total_cost) > 0
        ? Number(targetList.total_cost)
        : computedSubtotal;

    const hasStockInputsForPrevDate = (stockInputsResult.data?.length ?? 0) > 0;
    const isStockFallbackZero =
      !hasStockInputsForPrevDate &&
      rawItems.length > 0 &&
      rawItems.every((item) => Number(item.remaining_stock) === 0);

    const responseData: ShoppingListData = {
      date: targetList.purchase_date,
      totalEstimatedCost,
      isStockFallbackZero,
      items: mappedItems,
    };

    return apiSuccess(responseData, 'Daftar belanja berhasil diambil', 200, {
      isFallback: false,
      listStatus: targetList.status ?? null,
      historyLists: (historyResult.data ?? []).map((entry) => ({
        id: entry.id,
        date: entry.purchase_date,
        status: entry.status ?? null,
        totalEstimatedCost: Number(entry.total_cost) || 0,
      })),
    });
  } catch (error) {
    console.error('[GET /api/shopping] Unexpected error:', error);

    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat mengambil daftar belanja.',
      500,
    );
  }
}
