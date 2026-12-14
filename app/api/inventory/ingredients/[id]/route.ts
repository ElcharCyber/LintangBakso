import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

    // Hapus data turunan terkait terlebih dahulu agar tidak terhalang foreign key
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
