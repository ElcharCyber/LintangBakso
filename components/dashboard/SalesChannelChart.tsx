'use client';

import type { SalesData } from '@/lib/types';

interface SalesChannelChartProps {
  data: SalesData | null;
  loading: boolean;
}

export default function SalesChannelChart({
  data,
  loading,
}: SalesChannelChartProps) {
  const channelCounts = new Map<string, number>();

  for (const sale of data?.sales ?? []) {
    if (!sale.salesChannel) continue;
    channelCounts.set(
      sale.salesChannel,
      (channelCounts.get(sale.salesChannel) ?? 0) + 1,
    );
  }

  const channels = Array.from(channelCounts.entries()).sort(
    (a, b) => b[1] - a[1],
  );
  const total = channels.reduce((sum, [, count]) => sum + count, 0);

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title category-chart-title">
            Saluran Penjualan
          </h2>

          <p className="dashboard-description category-chart-description">
            Perbandingan penjualan dine-in dan online
          </p>
        </div>

        <span className="dashboard-badge">
          {loading
            ? 'Memuat Data'
            : total > 0
              ? 'Data Aktual'
              : 'Belum Tersedia'}
        </span>
      </div>

      <div className="category-chart-plot">
        {total > 0 ? (
          <div className="dashboard-empty">
            {channels.map(([channel, count]) => (
              <p key={channel}>
                {channel}: {count} transaksi
              </p>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty">
            <p>Data saluran penjualan belum tersedia.</p>
          </div>
        )}

        <div className="category-chart-center">
          <span className="category-chart-center-label">
            Total Transaksi
          </span>

          <span className="category-chart-center-value">
            {total || '—'}
          </span>
        </div>
      </div>

      <div className="category-chart-legend">
        {channels.map(([channel, count]) => (
          <div
            key={channel}
            className="category-chart-legend-row"
          >
            <span className="dashboard-chart-label">{channel}</span>
            <span className="category-chart-legend-value">{count}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
