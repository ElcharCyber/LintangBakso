import {
  Banknote,
  Receipt,
  Star,
} from 'lucide-react';

import type { SalesData } from '@/lib/types';

interface SalesSummaryProps {
  data: SalesData | null;
  loading: boolean;
}

const formatRupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

export default function SalesSummary({
  data,
  loading,
}: SalesSummaryProps) {
  const hasData = Boolean(data && data.sales.length > 0);

  const topMenu = hasData && data
    ? data.sales.reduce((top, current) =>
        current.quantity > top.quantity ? current : top,
      )
    : null;

  const summaryData = [
    {
      title: 'Total Penjualan',
      value: data ? formatRupiah(data.summary.totalRevenue) : '—',
      description: loading
        ? 'Memuat data penjualan...'
        : data
          ? 'Omzet pada periode terpilih'
          : 'Data penjualan belum tersedia',
      icon: Banknote,
    },
    {
      title: 'Total Porsi Terjual',
      value: data ? data.summary.totalPortions.toLocaleString('id-ID') : '—',
      description: loading
        ? 'Memuat data penjualan...'
        : data
          ? 'Jumlah porsi pada periode terpilih'
          : 'Data penjualan belum tersedia',
      icon: Receipt,
    },
    {
      title: 'Menu Terlaris',
      value: topMenu?.menuName ?? '—',
      description: topMenu
        ? `${topMenu.quantity.toLocaleString('id-ID')} porsi terjual`
        : 'Belum ada data menu',
      icon: Star,
    },
  ];

  return (
    <section className="sales-summary-grid">
      {summaryData.map((item) => {
        const Icon = item.icon;

        return (
          <article
            key={item.title}
            className="sales-summary-card"
          >
            <div className="sales-summary-icon">
              <Icon size={25} strokeWidth={2.2} />
            </div>

            <p className="sales-summary-label">
              {item.title}
            </p>

            <h3 className="sales-summary-value">
              {loading && !data ? (
                <span
                  className="dashboard-skeleton dashboard-skeleton--value"
                  aria-label="Memuat data"
                />
              ) : (
                item.value
              )}
            </h3>

            <p className="sales-summary-description">
              {loading && !data ? (
                <span
                  className="dashboard-skeleton dashboard-skeleton--description"
                  aria-hidden="true"
                />
              ) : (
                item.description
              )}
            </p>
          </article>
        );
      })}
    </section>
  );
}

