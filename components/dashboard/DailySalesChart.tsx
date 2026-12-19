
'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { SalesData } from '@/lib/types';
import type { DashboardPeriod } from '@/components/dashboard/DashboardFilters';

interface DailySalesChartProps {
  data: SalesData | null;
  loading: boolean;
  period: DashboardPeriod;
}

function getPeriodTitle(period: DashboardPeriod): string {
  const titles: Record<DashboardPeriod, string> = {
    all: 'Penjualan Semua Periode',
    '1day': 'Top Menu Penjualan — 1 Hari Terakhir',
    '7days': 'Penjualan 7 Hari Terakhir',
    '30days': 'Penjualan 1 Bulan Terakhir',
    single_day: 'Top Menu Penjualan — Per Hari',
    custom: 'Penjualan Rentang Tanggal',
  };

  return titles[period];
}

function formatFullDateId(dateIso: string): string {
  if (!dateIso) return '';
  const parsed = new Date(`${dateIso}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
}

function shortenMenuLabel(name: string): string {
  const clean = name.trim();
  return clean.length > 14 ? `${clean.slice(0, 13)}…` : clean;
}

export default function DailySalesChart({
  data,
  loading,
  period,
}: DailySalesChartProps) {
  const salesList = data?.sales ?? [];

  const dailyRevenue = Object.values(
    salesList.reduce<
      Record<string, { date: string; revenue: number }>
    >((result, sale) => {
      if (!result[sale.date]) {
        result[sale.date] = {
          date: sale.date,
          revenue: 0,
        };
      }

      result[sale.date].revenue += sale.revenue;

      return result;
    }, {}),
  ).sort((a, b) => a.date.localeCompare(b.date));

  const isSingleDayBreakdown =
    (period === '1day' || period === 'single_day' || dailyRevenue.length === 1) &&
    dailyRevenue.length === 1;

  const activeSingleDate = isSingleDayBreakdown ? dailyRevenue[0].date : '';
  const activeSingleDateTotal = isSingleDayBreakdown ? dailyRevenue[0].revenue : 0;

  const chartData = isSingleDayBreakdown
    ? Object.values(
        salesList.reduce<
          Record<string, { key: string; fullName: string; label: string; revenue: number }>
        >((acc, sale) => {
          const name = sale.menuName.trim();
          if (!acc[name]) {
            acc[name] = {
              key: name,
              fullName: name,
              label: shortenMenuLabel(name),
              revenue: 0,
            };
          }
          acc[name].revenue += sale.revenue;
          return acc;
        }, {}),
      )
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 8)
    : dailyRevenue.map((item) => ({
        key: item.date,
        fullName: item.date,
        revenue: item.revenue,
        label: new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          timeZone: 'Asia/Jakarta',
        }).format(new Date(`${item.date}T00:00:00+07:00`)),
      }));

  const hasData = chartData.length > 0;
  const maxRevenue = chartData.reduce(
    (max, item) => (item.revenue > max ? item.revenue : max),
    0,
  );
  const peakEntry =
    maxRevenue > 0
      ? chartData.find((item) => item.revenue === maxRevenue) ?? null
      : null;

  const getBarFill = (revenue: number) => {
    if (maxRevenue <= 0) return 'url(#barGradMid)';
    if (revenue === maxRevenue) return 'url(#barGradPeak)';
    const ratio = revenue / maxRevenue;
    if (ratio >= 0.75) return 'url(#barGradHigh)';
    if (ratio >= 0.45) return 'url(#barGradMid)';
    return 'url(#barGradLow)';
  };

  return (
    <section className="dashboard-card daily-sales-card">
      <div className="daily-sales-header">
        <div>
          <h2 className="dashboard-card-title daily-sales-title">
            Analisis Penjualan
          </h2>

          <p className="dashboard-description daily-sales-description">
            {isSingleDayBreakdown && activeSingleDate
              ? `Top Menu Omzet · ${formatFullDateId(activeSingleDate)}`
              : getPeriodTitle(period)}
          </p>
        </div>

        <span className="dashboard-badge">
          {loading
            ? 'Memuat Data'
            : hasData
              ? 'Data Aktual'
              : 'Belum Ada Data'}
        </span>
      </div>

      <div className="daily-sales-plot">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id="barGradLow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6EE7B7" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
                <linearGradient id="barGradMid" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#0D8A5E" />
                </linearGradient>
                <linearGradient id="barGradHigh" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0F8A5B" />
                  <stop offset="100%" stopColor="#064E32" />
                </linearGradient>
                <linearGradient id="barGradPeak" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F06449" />
                  <stop offset="100%" stopColor="#C9382B" />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: '#64748B' }}
              />

              <YAxis
                tickFormatter={(value) =>
                  `${Number(value) / 1000} rb`
                }
                tickLine={false}
                axisLine={false}
                width={58}
                tick={{ fontSize: 12, fill: '#64748B' }}
              />

              <Tooltip
                cursor={{ fill: 'rgba(10, 108, 68, 0.06)' }}
                formatter={(value) => [
                  `Rp ${Number(value).toLocaleString('id-ID')}`,
                  'Pendapatan',
                ]}
                labelFormatter={(label, payload) => {
                  const full =
                    payload && payload[0]?.payload?.fullName
                      ? String(payload[0].payload.fullName)
                      : String(label);
                  return isSingleDayBreakdown
                    ? `Menu: ${full}`
                    : `Tanggal: ${label}`;
                }}
                contentStyle={{
                  fontSize: 12.5,
                  borderRadius: 8,
                  border: '1px solid #E2E8F0',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                }}
              />

              <Bar
                dataKey="revenue"
                name="Pendapatan"
                radius={[7, 7, 0, 0]}
                maxBarSize={42}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={getBarFill(entry.revenue)}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="daily-sales-empty">
            <p>
              {loading
                ? 'Memuat data penjualan...'
                : 'Belum ada data penjualan untuk periode ini.'}
            </p>
          </div>
        )}
      </div>

      <p className="daily-sales-note">
        {peakEntry ? (
          isSingleDayBreakdown ? (
            <>
              Menu terlaris hari ini:{' '}
              <strong style={{ color: '#C23528' }}>
                {peakEntry.fullName} (Rp{' '}
                {peakEntry.revenue.toLocaleString('id-ID')})
              </strong>{' '}
              · Total omzet {formatFullDateId(activeSingleDate)}: Rp{' '}
              {activeSingleDateTotal.toLocaleString('id-ID')}.
            </>
          ) : (
            <>
              Puncak penjualan:{' '}
              <strong style={{ color: '#C23528' }}>
                {peakEntry.label} (Rp {peakEntry.revenue.toLocaleString('id-ID')})
              </strong>{' '}
              · Intensitas warna menunjukkan tingkat omzet harian.
            </>
          )
        ) : (
          'Grafik menggunakan data penjualan aktual dari API.'
        )}
      </p>
    </section>
  );
}
