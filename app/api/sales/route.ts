import { NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import type { MenuCategory, SaleItem, SalesData } from '@/lib/types';

type DbRow = Record<string, unknown>;

const VALID_CATEGORIES = new Set<MenuCategory>([
  'bakso',
  'pelengkap',
  'minuman',
]);

function normalizeCategory(value: unknown): MenuCategory {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase() as MenuCategory;
    if (VALID_CATEGORIES.has(lower)) {
      return lower;
    }
  }
  return 'bakso';
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const startDate = searchParams.get('startDate')?.trim() || '';
    const endDate = searchParams.get('endDate')?.trim() || '';
    const categoryParam = searchParams.get('category')?.trim().toLowerCase() || '';
    const pageParam = searchParams.get('page');
    const limitParam = searchParams.get('limit');

    const supabase = await createClient();

    let salesQuery = supabase
      .from('daily_sales')
      .select('id, menu_id, sale_date, quantity, revenue, created_at')
      .order('sale_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (startDate) {
      salesQuery = salesQuery.gte('sale_date', startDate);
    }
    if (endDate) {
      salesQuery = salesQuery.lte('sale_date', endDate);
    }

    const [salesResult, menusResult] = await Promise.all([
      salesQuery,
      supabase.from('menus').select('id, name, category, price'),
    ]);

    if (salesResult.error) {
      throw new Error(
        `Gagal membaca tabel daily_sales: ${salesResult.error.message}`,
      );
    }

    if (menusResult.error) {
      throw new Error(
        `Gagal membaca tabel menus: ${menusResult.error.message}`,
      );
    }

    const menuMap = new Map<
      string,
      { name: string; category: MenuCategory; price: number }
    >();

    for (const row of (menusResult.data as DbRow[] | null) ?? []) {
      const id = typeof row.id === 'string' ? row.id : '';
      if (!id) continue;
      menuMap.set(id, {
        name: typeof row.name === 'string' ? row.name : 'Menu',
        category: normalizeCategory(row.category),
        price: Number(row.price ?? 0) || 0,
      });
    }

    let items: SaleItem[] = ((salesResult.data as DbRow[] | null) ?? []).map(
      (row) => {
        const menuId = typeof row.menu_id === 'string' ? row.menu_id : '';
        const menu = menuMap.get(menuId);
        const quantity = Math.round(Number(row.quantity ?? 0) || 0);
        const revenue = Number(row.revenue ?? 0) || 0;

        return {
          id: String(row.id ?? ''),
          date:
            typeof row.sale_date === 'string'
              ? row.sale_date.slice(0, 10)
              : '',
          menuId,
          menuName: menu?.name ?? 'Menu Tidak Dikenal',
          category: menu?.category ?? 'bakso',
          quantity,
          revenue,
        };
      },
    );

    if (
      categoryParam &&
      VALID_CATEGORIES.has(categoryParam as MenuCategory)
    ) {
      items = items.filter((item) => item.category === categoryParam);
    }

    const totalRevenue = items.reduce((sum, item) => sum + item.revenue, 0);
    const totalPortions = items.reduce((sum, item) => sum + item.quantity, 0);

    let paginatedSales = items;
    if (pageParam !== null || limitParam !== null) {
      const page = Math.max(1, Number(pageParam ?? '1') || 1);
      const limit = Math.max(1, Math.min(200, Number(limitParam ?? '50') || 50));
      const offset = (page - 1) * limit;
      paginatedSales = items.slice(offset, offset + limit);
    }

    const data: SalesData = {
      summary: {
        totalRevenue,
        totalPortions,
      },
      sales: paginatedSales,
    };

    return NextResponse.json({
      success: true,
      message: 'Data penjualan berhasil diambil.',
      data,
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
            : 'Gagal mengambil data penjualan dari Supabase.',
      },
      { status: 500 },
    );
  }
}
