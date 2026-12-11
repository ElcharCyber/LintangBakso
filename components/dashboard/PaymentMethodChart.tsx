'use client';

export default function PaymentMethodChart() {
  const methods = [
    'Cash',
    'GoPay',
    'BCA',
    'GoFood',
    'GrabFood',
    'Split (GoPay + Cash)',
  ];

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
          Belum Terintegrasi
        </span>
      </div>

      <div className="category-chart-plot">
        <div className="dashboard-empty">
          <p>Data metode pembayaran belum tersedia.</p>
          <p>
            Menunggu dukungan field metode pembayaran dari Backend.
          </p>
        </div>

        <div className="category-chart-center">
          <span className="category-chart-center-label">
            Total Transaksi
          </span>

          <span className="payment-chart-center-value">
            —
          </span>
        </div>
      </div>

      <div className="category-chart-legend">
        {methods.map((method) => (
          <div key={method} className="category-chart-legend-row">
            <span className="dashboard-chart-label">{method}</span>
            <span className="payment-chart-legend-value">—</span>
          </div>
        ))}
      </div>
    </section>
  );
}
