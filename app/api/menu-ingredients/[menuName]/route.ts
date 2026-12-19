import { createHash } from 'crypto';
import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import { getMenuCategory } from '@/lib/menu-categories';
import { createAdminClient } from '@/lib/supabase/admin';

function mapCategoryForMenusTable(
  menuName: string,
): 'bakso' | 'pelengkap' | 'minuman' | null {
  const category = getMenuCategory(menuName);
  if (category === 'bakso') return 'bakso';
  if (category === 'minuman') return 'minuman';
  if (category === 'uncategorized') return null;
  return 'pelengkap';
}

function generateMenuCode(menuName: string): string {
  const normalized = menuName.trim().toLowerCase().replace(/\s+/g, ' ');
  const hash = createHash('sha256')
    .update(normalized)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
  return `AUTO-${hash}`;
}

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
    const { data: exactMenu, error: menuError } = await auth.supabase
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

    let menu = exactMenu;
    if (!menu) {
      const { data: ilikeMenu } = await auth.supabase
        .from('menus')
        .select('id, name')
        .ilike('name', menuName)
        .limit(1)
        .maybeSingle();
      menu = ilikeMenu;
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

export async function PUT(
  request: NextRequest,
  context: RouteContext,
) {
  const auth = await requireRole(['owner']);

  if (auth.error) {
    return auth.error;
  }

  const { menuName: rawMenuName } = await context.params;
  const menuName = decodeURIComponent(rawMenuName).trim();

  if (!menuName) {
    return apiError('VALIDATION_ERROR', 'Nama menu wajib diisi.', 422);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError('BAD_REQUEST', 'Body request harus berupa JSON valid.', 400);
  }

  const rawItems =
    body && typeof body === 'object' && Array.isArray((body as { items?: unknown }).items)
      ? (body as { items: unknown[] }).items
      : null;

  if (!rawItems) {
    return apiError(
      'VALIDATION_ERROR',
      'Field items (daftar bahan baku resep) wajib berupa array.',
      422,
    );
  }

  const dedupedByIngredient = new Map<string, number>();
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      return apiError('VALIDATION_ERROR', 'Format item resep tidak valid.', 422);
    }

    const ingredientId =
      typeof (entry as { ingredientId?: unknown }).ingredientId === 'string'
        ? (entry as { ingredientId: string }).ingredientId.trim()
        : '';
    const qty = Number(
      (entry as { quantityPerPortion?: unknown }).quantityPerPortion,
    );

    if (!ingredientId) {
      return apiError(
        'VALIDATION_ERROR',
        'Setiap baris resep wajib memilih bahan baku.',
        422,
      );
    }

    if (!Number.isFinite(qty) || qty <= 0) {
      return apiError(
        'VALIDATION_ERROR',
        'Takaran per porsi harus berupa angka lebih dari 0.',
        422,
      );
    }

    dedupedByIngredient.set(
      ingredientId,
      Math.round(qty * 1000) / 1000,
    );
  }

  const supabase = (() => {
    try {
      return createAdminClient();
    } catch {
      return auth.supabase;
    }
  })();

  try {
    const { data: exactMenu, error: menuError } = await supabase
      .from('menus')
      .select('id, name')
      .eq('name', menuName)
      .maybeSingle();

    if (menuError) {
      return apiError('INTERNAL_ERROR', 'Gagal memeriksa data menu.', 500);
    }

    let menu = exactMenu;
    if (!menu) {
      const { data: ilikeMenu } = await supabase
        .from('menus')
        .select('id, name')
        .ilike('name', menuName)
        .limit(1)
        .maybeSingle();
      menu = ilikeMenu;
    }

    if (!menu) {
      if (dedupedByIngredient.size === 0) {
        return apiError('NOT_FOUND', 'Menu tidak ditemukan.', 404);
      }

      const candidateCode = generateMenuCode(menuName);
      const { data: existingByCode } = await supabase
        .from('menus')
        .select('id, name')
        .eq('code', candidateCode)
        .maybeSingle();

      if (existingByCode) {
        menu = existingByCode;
      } else {
        const { data: createdMenu, error: createMenuError } = await supabase
          .from('menus')
          .insert({
            code: candidateCode,
            name: menuName,
            category: mapCategoryForMenusTable(menuName),
            price: 0,
            is_active: true,
          })
          .select('id, name')
          .single();

        if (createMenuError || !createdMenu) {
          return apiError(
            'INTERNAL_ERROR',
            `Gagal membuat menu baru "${menuName}": ${createMenuError?.message ?? 'Unknown error'}`,
            500,
          );
        }

        menu = createdMenu;
      }
    }

    const ingredientIds = Array.from(dedupedByIngredient.keys());
    const ingredientMap = new Map<string, JoinedIngredient>();

    if (ingredientIds.length > 0) {
      const { data: ingRows, error: ingError } = await supabase
        .from('ingredients')
        .select('id, name, base_unit, purchase_unit')
        .in('id', ingredientIds);

      if (ingError) {
        return apiError(
          'INTERNAL_ERROR',
          `Gagal memverifikasi master bahan baku: ${ingError.message}`,
          500,
        );
      }

      for (const ing of ingRows ?? []) {
        ingredientMap.set(ing.id, ing);
      }

      if (ingredientMap.size !== ingredientIds.length) {
        return apiError(
          'VALIDATION_ERROR',
          'Sebagian bahan baku yang dipilih tidak ditemukan di master inventaris.',
          422,
        );
      }
    }

    const { error: deleteError } = await supabase
      .from('recipe_items')
      .delete()
      .eq('menu_id', menu.id);

    if (deleteError) {
      return apiError(
        'INTERNAL_ERROR',
        `Gagal memperbarui resep lama: ${deleteError.message}`,
        500,
      );
    }

    if (ingredientIds.length > 0) {
      const insertPayload = ingredientIds.map((ingredientId) => {
        const ing = ingredientMap.get(ingredientId)!;
        return {
          menu_id: menu.id,
          ingredient_id: ingredientId,
          quantity_per_portion: dedupedByIngredient.get(ingredientId)!,
          unit: ing.base_unit,
        };
      });

      const { error: insertError } = await supabase
        .from('recipe_items')
        .insert(insertPayload);

      if (insertError) {
        return apiError(
          'INTERNAL_ERROR',
          `Gagal menyimpan resep BOM baru: ${insertError.message}`,
          500,
        );
      }
    }

    const updatedIngredients = ingredientIds
      .map((ingredientId) => {
        const ing = ingredientMap.get(ingredientId)!;
        return {
          ingredientId,
          ingredientName: ing.name,
          quantityPerPortion: dedupedByIngredient.get(ingredientId)!,
          unit: ing.base_unit,
          baseUnit: ing.base_unit,
          purchaseUnit: ing.purchase_unit,
        };
      })
      .sort((a, b) => a.ingredientName.localeCompare(b.ingredientName, 'id'));

    return apiSuccess(
      {
        menuId: menu.id,
        menuName: menu.name,
        ingredients: updatedIngredients,
      },
      'Resep BOM menu berhasil disimpan.',
      200,
    );
  } catch (error) {
    console.error('[PUT /api/menu-ingredients/[menuName]] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat menyimpan resep BOM menu.',
      500,
    );
  }
}
