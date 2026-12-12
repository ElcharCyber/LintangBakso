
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

const colors = ['#0A6C44', '#EAB308', '#DC2626'];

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

  const total = channelData.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  const hasData = total > 0;

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title category-chart-title">
            Saluran Penjualan
          </h2>
          <p className="dashboard-description category-chart-description">
            Perbandingan transaksi berdasarkan saluran
          </p>
        </div>

        <span className="dashboard-badge">
          {loading ? 'Memuat Data' : hasData ? 'Data Aktual' : 'Belum Ada Data'}
        </span>
      </div>

      <div className="category-chart-plot">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={channelData}
                dataKey="value"
                nameKey="name"
                innerRadius={65}
                outerRadius={95}
                paddingAngle={3}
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
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="dashboard-empty">
            {loading ? 'Memuat data saluran...' : 'Data saluran belum tersedia.'}
          </div>
        )}

        <div className="category-chart-center">
          <span className="category-chart-center-label">
            Total Transaksi
          </span>
          <span className="category-chart-center-value">
            {hasData ? total.toLocaleString('id-ID') : '—'}
          </span>
        </div>
      </div>

      <div className="category-chart-legend">
        {channelData.map((item) => (
          <div key={item.name} className="category-chart-legend-row">
            <div className="category-chart-legend-label">
              <span
                className="category-chart-legend-dot"
                style={{ backgroundColor: item.color }}
              />
              <span className="dashboard-chart-label">{item.name}</span>
            </div>
            <span className="category-chart-legend-value">
              {item.value.toLocaleString('id-ID')}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
