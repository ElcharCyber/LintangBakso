
'use client';

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import type { SalesData } from '@/lib/types';

interface PaymentMethodChartProps {
  data: SalesData | null;
  loading: boolean;
}

const colors = ['#0A6C44', '#EAB308', '#DC2626'];

export default function PaymentMethodChart({
  data,
  loading,
}: PaymentMethodChartProps) {
  const counts = new Map<string, number>();

  for (const sale of data?.sales ?? []) {
    const method = sale.paymentMethod?.trim();
    if (!method) continue;

    counts.set(method, (counts.get(method) ?? 0) + 1);
  }

  const methodData = Array.from(counts.entries())
    .map(([name, value], index) => ({
      name,
      value,
      color: colors[index % colors.length],
    }))
    .sort((a, b) => b.value - a.value);

  const total = methodData.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  const hasData = total > 0;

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
          {loading ? 'Memuat Data' : hasData ? 'Data Aktual' : 'Belum Ada Data'}
        </span>
      </div>

      <div className="category-chart-plot">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={methodData}
                dataKey="value"
                nameKey="name"
                innerRadius={65}
                outerRadius={95}
                paddingAngle={3}
              >
                {methodData.map((item) => (
                  <Cell key={item.name} fill={item.color} />
                ))}
              </Pie>

              <Tooltip
                formatter={(value) => [
                  `${Number(value).toLocaleString('id-ID')} transaksi`,
                  'Jumlah',
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="dashboard-empty">
            {loading ? 'Memuat data pembayaran...' : 'Data pembayaran belum tersedia.'}
          </div>
        )}

        <div className="category-chart-center">
          <span className="category-chart-center-label">
            Total Transaksi
          </span>
          <span className="payment-chart-center-value">
            {hasData ? total.toLocaleString('id-ID') : '—'}
          </span>
        </div>
      </div>

      <div className="category-chart-legend">
        {methodData.map((item) => (
          <div key={item.name} className="category-chart-legend-row">
            <div className="category-chart-legend-label">
              <span
                className="category-chart-legend-dot"
                style={{ backgroundColor: item.color }}
              />
              <span className="dashboard-chart-label">{item.name}</span>
            </div>
            <span className="payment-chart-legend-value">
              {item.value.toLocaleString('id-ID')}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
