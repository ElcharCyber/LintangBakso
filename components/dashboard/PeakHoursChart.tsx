'use client';

import {
  Area,
  AreaChart,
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
  variant?: 'compact' | 'expanded';
}

export default function PeakHoursChart({
  data,
  loading,
  variant = 'compact',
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
      hourNum: Number(hour),
      hour: `${hour}.00`,
      total,
    }))
    .sort((a, b) => a.hourNum - b.hourNum);

  const total = chartData.reduce((sum, item) => sum + item.total, 0);
  const hasData = total > 0;

  const peakItem = hasData
    ? chartData.reduce(
        (peak, item) => (item.total > peak.total ? item : peak),
        chartData[0],
      )
    : null;

  const maxTotal = peakItem?.total ?? 0;

  const peakRange = peakItem
    ? `${String(peakItem.hourNum).padStart(2, '0')}.00 - ${String(
        (peakItem.hourNum + 1) % 24,
      ).padStart(2, '0')}.00`
    : '—';

  if (variant === 'expanded') {
    return (
      <section className="dashboard-card sales-analytics-card">
        <div className="sales-analytics-header">
          <div>
            <h2 className="dashboard-card-title">Jam Puncak Kunjungan</h2>
            <p className="dashboard-description">
              Tren transaksi berdasarkan jam kunjungan pelanggan
            </p>
          </div>

          {hasData && (
            <span
              className="dashboard-badge"
              style={{
                background: '#FEF2F1',
                color: '#C23528',
                borderColor: '#FBCBC6',
              }}
            >
              Puncak: {peakRange}
            </span>
          )}
        </div>

        <div className="sales-daily-chart">
          {hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 14, right: 16, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="peakAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E0483A" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#E0483A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />

                <XAxis
                  dataKey="hour"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />

                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />

                <Tooltip
                  formatter={(value) => [
                    `${Number(value).toLocaleString('id-ID')} transaksi`,
                    'Kunjungan',
                  ]}
                  labelFormatter={(label) => `Jam ${label}`}
                  contentStyle={{
                    fontSize: 12.5,
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                />

                <Area
                  type="monotone"
                  dataKey="total"
                  name="Kunjungan"
                  stroke="#E0483A"
                  strokeWidth={2.6}
                  fill="url(#peakAreaGrad)"
                  dot={(props) => {
                    const { cx, cy, payload } = props as {
                      cx?: number;
                      cy?: number;
                      payload?: { total?: number; hour?: string };
                    };
                    if (cx === undefined || cy === undefined) return <g key={`empty-${payload?.hour ?? ''}`} />;
                    const isPeak = payload?.total === maxTotal && maxTotal > 0;
                    return (
                      <circle
                        key={`dot-${payload?.hour ?? cx}`}
                        cx={cx}
                        cy={cy}
                        r={isPeak ? 5.5 : 3}
                        fill={isPeak ? '#C9382B' : '#FFFFFF'}
                        stroke="#E0483A"
                        strokeWidth={isPeak ? 2.5 : 2}
                      />
                    );
                  }}
                  activeDot={{ r: 6, fill: '#C9382B', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="dashboard-empty">
              {loading
                ? 'Memuat jam kunjungan...'
                : 'Data jam kunjungan belum tersedia.'}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title category-chart-title">
            Jam Puncak Kunjungan
          </h2>
        </div>
      </div>

      {hasData ? (
        <div className="peak-hours-inline">
          <div className="peak-hours-highlight">
            <span className="peak-hours-time">{peakRange}</span>
            <span className="peak-hours-caption">Waktu paling ramai</span>
          </div>

          <div className="peak-hours-spark">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 6, right: 4, left: 4, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="peakGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E0483A" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#E0483A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <Tooltip
                  formatter={(value) => [
                    `${Number(value).toLocaleString('id-ID')} transaksi`,
                    'Jumlah',
                  ]}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.hour
                      ? `Jam ${payload[0].payload.hour}`
                      : ''
                  }
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#E0483A"
                  strokeWidth={2.2}
                  fill="url(#peakGrad)"
                  dot={false}
                  activeDot={{ r: 4, fill: '#E0483A' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="dashboard-empty">
          {loading
            ? 'Memuat jam kunjungan...'
            : 'Data jam kunjungan belum tersedia.'}
        </div>
      )}
    </section>
  );
}
