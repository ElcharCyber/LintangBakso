'use client';

import type { SalesData } from '@/lib/types';

interface PaymentMethodChartProps {
  data: SalesData | null;
  loading: boolean;
}

export default function PaymentMethodChart({
  data,
  loading,
}: PaymentMethodChartProps) {
  const methodCounts = new Map<string, number>();

  for (const sale of data?.sales ?? []) {
    if (!sale.paymentMethod) continue;
    methodCounts.set(
      sale.paymentMethod,
      (methodCounts.get(sale.paymentMethod) ?? 0) + 1,
    );
  }

  const methods = Array.from(methodCounts.entries()).sort(
    (a, b) => b[1] - a[1],
  );
  const totalTransactions = methods.reduce(
    (sum, [, count]) => sum + count,
    0,
  );

  return (
    <section className="dashboard-card">
      <div className="category-chart-header">
        <div>
          <h2 className="dashboard-card-title payment-chart-title">
            Metode Pembayaran
          </h2>

          <p className="dashboard-description payment-chart-description">
            Distribusi transaksi berdasarkan pembayaran
          </p>
        </div>

        <span className="dashboard-badge">
          {loading
            ? 'Memuat Data'
            : totalTransactions > 0
              ? 'Data Aktual'
              : 'Belum Tersedia'}
        </span>
      </div>

      <div className="category-chart-plot">
        {totalTransactions > 0 ? (
          <div className="dashboard-empty">
            {methods.map(([method, count]) => (
              <p key={method}>
                {method}: {count} transaksi
              </p>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty">
            <p>Data metode pembayaran belum tersedia.</p>
          </div>
        )}

        <div className="category-chart-center">
          <span className="category-chart-center-label">
            Total Transaksi
          </span>

          <span className="payment-chart-center-value">
            {totalTransactions || '—'}
          </span>
        </div>
      </div>

      <div className="category-chart-legend">
        {methods.map(([method, count]) => (
          <div key={method} className="category-chart-legend-row">
            <span className="dashboard-chart-label">{method}</span>
            <span className="payment-chart-legend-value">{count}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
