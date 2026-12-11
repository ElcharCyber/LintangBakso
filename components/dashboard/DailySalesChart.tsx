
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
import type { DashboardPeriod } from '@/components/dashboard/DashboardFilters';

interface DailySalesChartProps {
  data: SalesData | null;
  loading: boolean;
  period: DashboardPeriod;
}

function getPeriodTitle(period: DashboardPeriod): string {
  const titles: Record<DashboardPeriod, string> = {
    all: 'Penjualan Semua Periode',
    '7days': 'Penjualan 7 Hari Terakhir',
    '30days': 'Penjualan 30 Hari Terakhir',
    'previous-month': 'Penjualan 2 Bulan Sebelumnya',
    q1: 'Penjualan Kuartal 1',
    q2: 'Penjualan Kuartal 2',
    q3: 'Penjualan Kuartal 3',
    custom: 'Penjualan Rentang Kustom',
  };

  return titles[period];
}

export default function DailySalesChart({
  data,
  loading,
  period,
}: DailySalesChartProps) {
  const dailyRevenue = Object.values(
    (data?.sales ?? []).reduce<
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

  const chartData = dailyRevenue.map((item) => ({
    ...item,
    label: new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(`${item.date}T00:00:00+07:00`)),
  }));

  const hasData = chartData.length > 0;

  return (
    <section className="dashboard-card daily-sales-card">
      <div className="daily-sales-header">
        <div>
          <h2 className="dashboard-card-title daily-sales-title">
            {getPeriodTitle(period)}
          </h2>

          <p className="dashboard-description daily-sales-description">
            Pendapatan aktual berdasarkan tanggal penjualan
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
              margin={{ top: 10, right: 20, left: 15, bottom: 10 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 14, fill: '#000000' }}
              />

              <YAxis
                tickFormatter={(value) =>
                  `${Number(value) / 1000} rb`
                }
                tickLine={false}
                axisLine={false}
                width={65}
                tick={{ fontSize: 14, fill: '#000000' }}
              />

              <Tooltip
                formatter={(value) => [
                  `Rp ${Number(value).toLocaleString('id-ID')}`,
                  'Pendapatan',
                ]}
                labelFormatter={(label) => `Tanggal: ${label}`}
                contentStyle={{ fontSize: 14 }}
              />

              <Bar
                dataKey="revenue"
                name="Pendapatan"
                fill="#087b4b"
                radius={[6, 6, 0, 0]}
                maxBarSize={48}
              />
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
        Grafik menggunakan data penjualan aktual dari API.
      </p>
    </section>
  );
}
