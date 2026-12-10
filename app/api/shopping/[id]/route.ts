import { NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      isPurchased?: boolean;
    } | null;

    if (typeof body?.isPurchased !== 'boolean') {
      return NextResponse.json(
        {
          success: false,
          message: 'Field isPurchased wajib berupa boolean.',
        },
        { status: 400 },
      );
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from('purchase_list_items')
      .update({ is_bought: body.isPurchased })
      .eq('id', id)
      .select('id, is_bought')
      .single();

    if (error) {
      return NextResponse.json(
        {
          success: false,
          message: `Gagal memperbarui item belanja: ${error.message}`,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Status pembelian berhasil diperbarui.',
      data: {
        id: data.id,
        isPurchased: Boolean(data.is_bought),
      },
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
            : 'Gagal memperbarui status pembelian.',
      },
      { status: 500 },
    );
  }
}
