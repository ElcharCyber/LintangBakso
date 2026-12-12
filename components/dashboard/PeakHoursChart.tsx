
'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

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
    const visitHour = sale.visitHour?.trim();
    if (!visitHour) continue;

    const hour = visitHour.slice(0, 2);

    if (!/^\d{2}$/.test(hour)) continue;

    hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1);
  }

  const chartData = Array.from(hourCounts.entries())
    .map(([hour, total]) => ({
      hour: `${hour}:00`,
      total,
    }))
    .sort((a, b) => a.hour.localeCompare(b.hour));

  const total = chartData.reduce(
    (sum, item) => sum + item.total,
    0,
  );

  const hasData = total > 0;

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title category-chart-title">
            Jam Puncak Kunjungan
          </h2>
          <p className="dashboard-description category-chart-description">
            Jumlah transaksi berdasarkan jam kunjungan
          </p>
        </div>

        <span className="dashboard-badge">
          {loading ? 'Memuat Data' : hasData ? 'Data Aktual' : 'Belum Ada Data'}
        </span>
      </div>

      <div className="category-chart-plot">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 8, left: -18, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E5E7EB"
              />

              <XAxis
                dataKey="hour"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                formatter={(value) => [
                  `${Number(value).toLocaleString('id-ID')} transaksi`,
                  'Jumlah',
                ]}
              />

              <Bar
                dataKey="total"
                name="Transaksi"
                fill="#0A6C44"
                radius={[5, 5, 0, 0]}
                maxBarSize={38}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="dashboard-empty">
            {loading
              ? 'Memuat data jam kunjungan...'
              : 'Data jam kunjungan belum tersedia.'}
          </div>
        )}
      </div>

      {hasData && (
        <div className="category-chart-legend">
          <div className="category-chart-legend-row">
            <span className="dashboard-chart-label">
              Total transaksi
            </span>
            <span className="category-chart-legend-value">
              {total.toLocaleString('id-ID')}
            </span>
          </div>

          <div className="category-chart-legend-row">
            <span className="dashboard-chart-label">
              Jam paling ramai
            </span>
            <span className="category-chart-legend-value">
              {chartData.reduce(
                (peak, item) =>
                  item.total > peak.total ? item : peak,
                chartData[0],
              ).hour}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
