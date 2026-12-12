'use client';

import type { SalesData } from '@/lib/types';

interface PeakHoursChartProps {
  data: SalesData | null;
  loading: boolean;
}

export default function PeakHoursChart({
  data,
  loading,
}: PeakHoursChartProps) {
  const hourCounts = new Map<string, number>();

  for (const sale of data?.sales ?? []) {
    if (!sale.visitHour) continue;
    const hour = sale.visitHour.slice(0, 2);
    hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1);
  }

  const hours = Array.from(hourCounts.entries()).sort(
    (a, b) => b[1] - a[1],
  );
  const total = hours.reduce((sum, [, count]) => sum + count, 0);

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title category-chart-title">
            Jam Puncak Kunjungan
          </h2>
          <p className="dashboard-description category-chart-description">
            Jam dengan transaksi terbanyak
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
            {hours.slice(0, 5).map(([hour, count]) => (
              <p key={hour}>
                {hour}:00 – {count} transaksi
              </p>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty">
            Data jam kunjungan belum tersedia.
          </div>
        )}
      </div>
    </section>
  );
}
