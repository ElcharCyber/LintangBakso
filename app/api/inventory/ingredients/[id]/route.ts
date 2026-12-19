import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  const auth = await requireRole(['owner', 'kitchen_staff']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!id?.trim()) {
    return apiError('BAD_REQUEST', 'ID bahan baku tidak valid.', 400);
  }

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

  const rawMinStock =
    body.minimumStock !== undefined ? body.minimumStock : body.min_stock_gram;
  const hasMinStock = rawMinStock !== undefined;
  const parsedMinStock = Number(rawMinStock);

  if (hasMinStock && (!Number.isFinite(parsedMinStock) || parsedMinStock < 0)) {
    return apiError(
      'VALIDATION_ERROR',
      'Stok minimal harus berupa angka 0 atau lebih.',
      422,
    );
  }

  const hasMenuIds = Array.isArray(body.menuIds);
  const menuIds: string[] = hasMenuIds
    ? Array.from(
        new Set(
          (body.menuIds as unknown[])
            .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
            .map((m) => m.trim()),
        ),
      )
    : [];

  if (!hasMinStock && !hasMenuIds) {
    return apiError(
      'BAD_REQUEST',
      'Tidak ada perubahan stok minimal atau menu yang dikirim.',
      400,
    );
  }

  try {
    const { data: existing, error: findError } = await auth.supabase
      .from('ingredients')
      .select('id, name, min_stock_gram, base_unit')
      .eq('id', id)
      .maybeSingle();

    if (findError) {
      return apiError(
        'INTERNAL_ERROR',
        'Gagal memeriksa data bahan baku.',
        500,
      );
    }

    if (!existing) {
      return apiError('NOT_FOUND', 'Bahan baku tidak ditemukan.', 404);
    }

    let updatedMinStock = Number(existing.min_stock_gram) || 0;
    if (hasMinStock) {
      updatedMinStock = Math.round(parsedMinStock * 1000) / 1000;
      const { error: updateError } = await auth.supabase
        .from('ingredients')
        .update({ min_stock_gram: updatedMinStock })
        .eq('id', id);

      if (updateError) {
        return apiError(
          'INTERNAL_ERROR',
          `Gagal memperbarui stok minimal: ${updateError.message}`,
          500,
        );
      }
    }

    if (hasMenuIds) {
      // Pertahankan takaran BOM (quantity_per_portion) yang sudah ada agar tidak tertimpa menjadi 1.
      const { data: prevRecipes } = await auth.supabase
        .from('recipe_items')
        .select('menu_id, quantity_per_portion, unit')
        .eq('ingredient_id', id);

      const prevRecipeByMenuId = new Map<
        string,
        { quantity_per_portion: number; unit: string }
      >();
      for (const prev of prevRecipes ?? []) {
        prevRecipeByMenuId.set(prev.menu_id, {
          quantity_per_portion: Number(prev.quantity_per_portion) || 1,
          unit: prev.unit || existing.base_unit,
        });
      }

      const { error: deleteRecipeError } = await auth.supabase
        .from('recipe_items')
        .delete()
        .eq('ingredient_id', id);

      if (deleteRecipeError) {
        return apiError(
          'INTERNAL_ERROR',
          `Gagal memperbarui relasi menu: ${deleteRecipeError.message}`,
          500,
        );
      }

      if (menuIds.length > 0) {
        const rowsToInsert = menuIds.map((menuId) => {
          const prev = prevRecipeByMenuId.get(menuId);
          return {
            menu_id: menuId,
            ingredient_id: id,
            quantity_per_portion: prev ? prev.quantity_per_portion : 1,
            unit: prev ? prev.unit : existing.base_unit,
          };
        });

        const { error: insertRecipeError } = await auth.supabase
          .from('recipe_items')
          .insert(rowsToInsert);

        if (insertRecipeError) {
          return apiError(
            'INTERNAL_ERROR',
            `Gagal menyimpan relasi menu baru: ${insertRecipeError.message}`,
            500,
          );
        }
      }
    }

    return apiSuccess(
      {
        id,
        name: existing.name,
        minimumStock: updatedMinStock,
        menuIds: hasMenuIds ? menuIds : undefined,
      },
      'Pengaturan bahan baku berhasil diperbarui.',
      200,
    );
  } catch (error) {
    console.error('[PATCH /api/inventory/ingredients/[id]] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan saat memperbarui bahan baku.',
      500,
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext,
) {
  const auth = await requireRole(['owner', 'kitchen_staff']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!id?.trim()) {
    return apiError('BAD_REQUEST', 'ID bahan baku tidak valid.', 400);
  }

  try {
    const { data: existing, error: findError } = await auth.supabase
      .from('ingredients')
      .select('id, name')
      .eq('id', id)
      .maybeSingle();

    if (findError) {
      return apiError(
        'INTERNAL_ERROR',
        'Gagal memeriksa data bahan baku.',
        500,
      );
    }

    if (!existing) {
      return apiError('NOT_FOUND', 'Bahan baku tidak ditemukan.', 404);
    }

    await auth.supabase
      .from('daily_inventory_inputs')
      .delete()
      .eq('ingredient_id', id);

    await auth.supabase
      .from('purchase_list_items')
      .delete()
      .eq('ingredient_id', id);

    await auth.supabase
      .from('recipe_items')
      .delete()
      .eq('ingredient_id', id);

    const { error: deleteError } = await auth.supabase
      .from('ingredients')
      .delete()
      .eq('id', id);

    if (deleteError) {
      return apiError(
        'INTERNAL_ERROR',
        `Gagal menghapus bahan baku: ${deleteError.message}`,
        500,
      );
    }

    return apiSuccess(
      { id, name: existing.name },
      `Bahan baku "${existing.name}" berhasil dihapus permanen.`,
      200,
    );
  } catch (error) {
    console.error('[DELETE /api/inventory/ingredients/[id]] Error:', error);
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan saat menghapus bahan baku.',
      500,
    );
  }
}