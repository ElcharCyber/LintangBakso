'use client';

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import type { SalesData } from '@/lib/types';

interface SalesChannelChartProps {
  data: SalesData | null;
  loading: boolean;
}

const colors = ['#0A6C44', '#0D9488', '#EA580C', '#64748B'];

export default function SalesChannelChart({
  data,
  loading,
}: SalesChannelChartProps) {
  const counts = new Map<string, number>();

  for (const sale of data?.sales ?? []) {
    const channel = sale.salesChannel?.trim();
    if (!channel) continue;

    counts.set(channel, (counts.get(channel) ?? 0) + 1);
  }

  const channelData = Array.from(counts.entries())
    .map(([name, value], index) => ({
      name,
      value,
      color: colors[index % colors.length],
    }))
    .sort((a, b) => b.value - a.value);

  const total = channelData.reduce((sum, item) => sum + item.value, 0);
  const hasData = total > 0;

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title category-chart-title">
            Saluran Penjualan
          </h2>
        </div>
      </div>

      {hasData ? (
        <div className="donut-inline-body">
          <div className="donut-inline-plot donut-inline-plot--sm">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={channelData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={32}
                  outerRadius={48}
                  paddingAngle={2}
                >
                  {channelData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) => [
                    `${Number(value).toLocaleString('id-ID')} transaksi`,
                    'Jumlah',
                  ]}
                  contentStyle={{
                    fontSize: 12.5,
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="donut-inline-legend">
            {channelData.map((item) => {
              const pct = ((item.value / total) * 100).toFixed(0);
              return (
                <div key={item.name} className="donut-inline-legend-row">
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
            ? 'Memuat data saluran...'
            : 'Data saluran belum tersedia.'}
        </div>
      )}
    </section>
  );
}
