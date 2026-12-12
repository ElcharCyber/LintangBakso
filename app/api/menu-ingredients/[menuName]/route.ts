import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';

type RouteContext = {
  params: Promise<{ menuName: string }>;
};

type JoinedIngredient = {
  id: string;
  name: string;
  base_unit: string;
  purchase_unit: string;
};

type RecipeItemRow = {
  ingredient_id: string;
  quantity_per_portion: number;
  unit: string;
  ingredients: JoinedIngredient | JoinedIngredient[] | null;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  const auth = await requireRole(['owner', 'kitchen_staff']);

  if (auth.error) {
    return auth.error;
  }

  const { menuName: rawMenuName } = await context.params;
  const menuName = decodeURIComponent(rawMenuName).trim();

  if (!menuName) {
    return apiError(
      'VALIDATION_ERROR',
      'Nama menu wajib diisi.',
      422,
    );
  }

  try {
    const { data: menu, error: menuError } = await auth.supabase
      .from('menus')
      .select('id, name')
      .eq('name', menuName)
      .maybeSingle();

    if (menuError) {
      console.error(
        '[GET /api/menu-ingredients/[menuName]] Menu query error:',
        menuError,
      );
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil data menu.',
        500,
      );
    }

    if (!menu) {
      return apiError(
        'NOT_FOUND',
        'Menu tidak ditemukan.',
        404,
      );
    }

    const { data: recipeRows, error: recipeError } = await auth.supabase
      .from('recipe_items')
      .select(
        'ingredient_id, quantity_per_portion, unit, ingredients!inner(id, name, base_unit, purchase_unit)',
      )
      .eq('menu_id', menu.id)
      .order('ingredient_id', { ascending: true });

    if (recipeError) {
      console.error(
        '[GET /api/menu-ingredients/[menuName]] Recipe query error:',
        recipeError,
      );
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil ingredients menu.',
        500,
      );
    }

    const ingredients = ((recipeRows ?? []) as unknown as RecipeItemRow[])
      .map((row) => {
        const ingredient = Array.isArray(row.ingredients)
          ? row.ingredients[0]
          : row.ingredients;

        return {
          ingredientId: row.ingredient_id,
          ingredientName: ingredient?.name ?? 'Bahan Baku',
          quantityPerPortion:
            Number(row.quantity_per_portion) || 0,
          unit: row.unit,
          baseUnit: ingredient?.base_unit ?? 'gram',
          purchaseUnit: ingredient?.purchase_unit ?? 'gram',
        };
      })
      .filter((item) => item.quantityPerPortion > 0);

    return apiSuccess(
      {
        menuId: menu.id,
        menuName: menu.name,
        ingredients,
      },
      'Ingredients menu berhasil diambil',
      200,
    );
  } catch (error) {
    console.error(
      '[GET /api/menu-ingredients/[menuName]] Unexpected error:',
      error,
    );

    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat mengambil ingredients menu.',
      500,
    );
  }
}
