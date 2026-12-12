
'use client';

import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PaymentMethodChart from '@/components/dashboard/PaymentMethodChart';
import SalesChannelChart from '@/components/dashboard/SalesChannelChart';
import PeakHoursChart from '@/components/dashboard/PeakHoursChart';
import type { SalesData } from '@/lib/types';

interface SalesAnalyticsProps {
  data: SalesData | null;
  loading: boolean;
}

interface MenuPerformance {
  menuName: string;
  category: string;
  quantity: number;
  revenue: number;
  contribution: number;
  status: string;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

const formatAxisCurrency = (value: number) => {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString('id-ID', {
      maximumFractionDigits: 1,
    })} jt`;
  }

  return `${(value / 1_000).toLocaleString('id-ID', {
    maximumFractionDigits: 0,
  })} rb`;
};

export default function SalesAnalytics({
  data,
  loading,
}: SalesAnalyticsProps) {
  const menuPerformance = useMemo<MenuPerformance[]>(() => {
    const grouped = new Map<
      string,
      { menuName: string; category: string; quantity: number; revenue: number }
    >();

    (data?.sales ?? []).forEach((sale) => {
      const current = grouped.get(sale.menuId);

      if (current) {
        current.quantity += sale.quantity;
        current.revenue += sale.revenue;
      } else {
        grouped.set(sale.menuId, {
          menuName: sale.menuName,
          category: sale.category,
          quantity: sale.quantity,
          revenue: sale.revenue,
        });
      }
    });

    const totalRevenue = Array.from(grouped.values()).reduce(
      (total, item) => total + item.revenue,
      0,
    );

    return Array.from(grouped.values())
      .sort((a, b) => b.revenue - a.revenue)
      .map((item, index) => ({
        ...item,
        contribution:
          totalRevenue > 0 ? (item.revenue / totalRevenue) * 100 : 0,
        status:
          index === 0
            ? 'Tertinggi'
            : index < 3
              ? 'Tinggi'
              : index < 6
                ? 'Stabil'
                : 'Rendah',
      }));
  }, [data]);

  // Distribusi omzet berdasarkan setiap tanggal penjualan.
  const dailySales = useMemo(() => {
    const grouped = new Map<string, number>();

    (data?.sales ?? []).forEach((sale) => {
      grouped.set(
        sale.date,
        (grouped.get(sale.date) ?? 0) + sale.revenue,
      );
    });

    return Array.from(grouped.entries())
      .map(([date, revenue]) => {
        const parsedDate = new Date(`${date}T00:00:00+07:00`);

        return {
          date,
          label: new Intl.DateTimeFormat('id-ID', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            timeZone: 'Asia/Jakarta',
          }).format(parsedDate),
          revenue,
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data]);

  const hasMenuData = menuPerformance.length > 0;
  const hasDailyData = dailySales.length > 0;

  return (
    <div className="sales-analytics">
      {/* TOP MENU OMZET */}
      <section className="dashboard-card sales-analytics-card">
        <div className="sales-analytics-header">
          <div>
            <h2 className="dashboard-card-title">
              Top Menu Omzet
            </h2>
            <p className="dashboard-description">
              10 menu dengan omzet tertinggi
            </p>
          </div>

          <span className="dashboard-badge">
            {loading ? 'Memuat Data' : 'Data Aktual'}
          </span>
        </div>

        <div className="sales-top-menu-chart">
          {hasMenuData ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={menuPerformance.slice(0, 15)}
                margin={{ top: 12, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E5E7EB"
                />

                <XAxis
                  dataKey="menuName"
                  interval={0}
                  height={60}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  tickFormatter={formatAxisCurrency}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={55}
                />

                <Tooltip
                  formatter={(value) => formatCurrency(Number(value))}
                />

                <Bar
                  dataKey="revenue"
                  name="Omzet"
                  fill="#0A6C44"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="dashboard-empty">
              {loading
                ? 'Memuat data menu...'
                : 'Data menu belum tersedia.'}
            </div>
          )}
        </div>
      </section>

      {/* DISTRIBUSI PENJUALAN DAN JAM PUNCAK */}
      <div className="owner-dashboard-grid owner-dashboard-grid--two">
        <section className="dashboard-card sales-analytics-card">
          <div className="sales-analytics-header">
            <div>
              <h2 className="dashboard-card-title">
                Distribusi Penjualan per Hari
              </h2>
              <p className="dashboard-description">
                Total omzet berdasarkan tanggal penjualan
              </p>
            </div>

            <span className="dashboard-badge">
              {loading ? 'Memuat Data' : 'Data Aktual'}
            </span>
          </div>

          <div className="sales-daily-chart">
            {hasDailyData ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailySales}
                  margin={{ top: 12, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E5E7EB"
                  />

                  <XAxis
                    dataKey="label"
                    interval={0}
                    height={48}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11 }}
                  />

                  <YAxis
                    tickFormatter={formatAxisCurrency}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={55}
                  />

                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                    labelFormatter={(label) => `Tanggal: ${label}`}
                  />

                  <Bar
                    dataKey="revenue"
                    name="Omzet"
                    fill="#0A6C44"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={38}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="dashboard-empty">
                {loading
                  ? 'Memuat distribusi penjualan...'
                  : 'Data distribusi belum tersedia.'}
              </div>
            )}
          </div>
        </section>

        <PeakHoursChart data={data} loading={loading} />
      </div>

      {/* KINERJA PRODUK */}
      <section className="dashboard-card sales-analytics-card">
        <div className="sales-analytics-header">
          <div>
            <h2 className="dashboard-card-title">
              Kinerja Produk
            </h2>
            <p className="dashboard-description">
              Peringkat menu berdasarkan omzet tertinggi
            </p>
          </div>

          <span className="dashboard-badge">
            Semua Menu · Scroll untuk melihat lainnya
          </span>
        </div>

        <div className="sales-performance-scroll">
          <table className="sales-performance-table">
            <thead>
              <tr>
                <th>Peringkat</th>
                <th>Nama Menu</th>
                <th>Kategori</th>
                <th>Terjual</th>
                <th>Net Sales</th>
                <th>Kontribusi Omzet</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {menuPerformance.map((item, index) => (
                <tr key={`${item.menuName}-${index}`}>
                  <td>#{index + 1}</td>
                  <td>{item.menuName}</td>
                  <td>{item.category}</td>
                  <td>{item.quantity.toLocaleString('id-ID')} porsi</td>
                  <td>{formatCurrency(item.revenue)}</td>
                  <td>{item.contribution.toFixed(1)}%</td>
                  <td>
                    <span
                      className={`sales-performance-status sales-performance-status--${item.status.toLowerCase()}`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* METODE PEMBAYARAN DAN SALURAN PENJUALAN */}
      <div className="owner-dashboard-grid owner-dashboard-grid--two">
        <PaymentMethodChart data={data} loading={loading} />
        <SalesChannelChart data={data} loading={loading} />
      </div>
    </div>
  );
}
