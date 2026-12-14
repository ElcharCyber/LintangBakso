'use client';

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import type { SalesData, MenuCategory } from '@/lib/types';
import { getMenuCategory } from '@/lib/menu-categories';

interface CategorySalesChartProps {
  data: SalesData | null;
  loading: boolean;
}

const categories: {
  key: MenuCategory;
  name: string;
  color: string;
}[] = [
  { key: 'bakso', name: 'Bakso', color: '#0A6C44' },
  { key: 'minuman', name: 'Minuman', color: '#0D9488' },
  { key: 'mie', name: 'Mie', color: '#4F46E5' },
  { key: 'gorengan', name: 'Gorengan', color: '#EA580C' },
  { key: 'bundle_package', name: 'Bundle Package', color: '#10B981' },
  { key: 'ice_cream_aice', name: 'Ice Cream Aice', color: '#F59E0B' },
  { key: 'tambahan', name: 'Tambahan', color: '#475569' },
  { key: 'uncategorized', name: 'Uncategorized', color: '#94A3B8' },
];

export default function CategorySalesChart({
  data,
  loading,
}: CategorySalesChartProps) {
  const categoryData = categories
    .map((category) => ({
      ...category,
      value: (data?.sales ?? [])
        .filter((sale) => getMenuCategory(sale.menuName) === category.key)
        .reduce((total, sale) => total + sale.revenue, 0),
    }))
    .sort((a, b) => b.value - a.value);

  const activeCategories = categoryData.filter((item) => item.value > 0);
  const totalRevenue = activeCategories.reduce(
    (total, item) => total + item.value,
    0,
  );
  const hasData = totalRevenue > 0;

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title category-chart-title">
            Kontribusi Kategori
          </h2>
          <p className="dashboard-description category-chart-description">
            Distribusi omzet berdasarkan kategori
          </p>
        </div>
      </div>

      {hasData ? (
        <div className="donut-inline-body">
          <div className="donut-inline-plot">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeCategories}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {activeCategories.map((item) => (
                    <Cell key={item.key} fill={item.color} />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) =>
                    `Rp ${Number(value).toLocaleString('id-ID')}`
                  }
                  contentStyle={{
                    fontSize: 12.5,
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="category-chart-center">
              <span className="category-chart-center-value">100%</span>
              <span className="category-chart-center-label">Total</span>
            </div>
          </div>

          <div className="donut-inline-legend">
            {activeCategories.slice(0, 6).map((item) => {
              const pct = ((item.value / totalRevenue) * 100).toFixed(1);
              return (
                <div key={item.key} className="donut-inline-legend-row">
                  <div className="category-chart-legend-label">
                    <span
                      className="category-chart-legend-dot"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="dashboard-chart-label">{item.name}</span>
                  </div>
                  <span className="category-chart-legend-value">{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="dashboard-empty">
          {loading
            ? 'Memuat data kategori...'
            : 'Data kategori belum tersedia.'}
        </div>
      )}
    </section>
  );
}
