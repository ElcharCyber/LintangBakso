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

  const dailySales = useMemo(() => {
    const grouped = new Map<string, number>();

    (data?.sales ?? []).forEach((sale) => {
      grouped.set(sale.date, (grouped.get(sale.date) ?? 0) + sale.revenue);
    });

    return Array.from(grouped.entries())
      .map(([date, revenue]) => ({
        date,
        label: new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          timeZone: 'Asia/Jakarta',
        }).format(new Date(`${date}T00:00:00+07:00`)),
        revenue,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data]);

  const hasMenuData = menuPerformance.length > 0;
  const hasDailyData = dailySales.length > 0;

  return (
    <div className="sales-analytics">
      <div className="owner-dashboard-grid owner-dashboard-grid--two">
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
                  data={menuPerformance.slice(0, 10)}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 10, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(value) =>
                      `${Number(value) / 1000} rb`
                    }
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="menuName"
                    width={115}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 14 }}
                  />
                  <Tooltip
                    formatter={(value) =>
                      formatCurrency(Number(value))
                    }
                  />
                  <Bar
                    dataKey="revenue"
                    fill="#0A6C44"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={28}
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

        <section className="dashboard-card sales-analytics-card">
          <div className="sales-analytics-header">
            <div>
              <h2 className="dashboard-card-title">
                Distribusi Penjualan Per Hari
              </h2>
              <p className="dashboard-description">
                Omzet aktual berdasarkan tanggal penjualan
              </p>
            </div>
          </div>

          <div className="sales-daily-chart">
            {hasDailyData ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySales}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 14 }}
                  />
                  <YAxis
                    tickFormatter={(value) =>
                      `${Number(value) / 1000} rb`
                    }
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    formatter={(value) =>
                      formatCurrency(Number(value))
                    }
                  />
                  <Bar
                    dataKey="revenue"
                    fill="#DC2626"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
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
      </div>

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

      <div className="owner-dashboard-grid owner-dashboard-grid--three">
        <PaymentMethodChart />
        <SalesChannelChart />

        <section className="dashboard-card sales-analytics-card">
          <div className="sales-analytics-header">
            <div>
              <h2 className="dashboard-card-title">
                Jam Puncak Kunjungan
              </h2>
              <p className="dashboard-description">
                Perkiraan waktu kunjungan paling ramai
              </p>
            </div>
            <span className="dashboard-badge">
              Belum Terintegrasi
            </span>
          </div>

          <div className="dashboard-empty">
            Data jam transaksi belum tersedia pada API penjualan saat ini.
          </div>
        </section>
      </div>
    </div>
  );
}
