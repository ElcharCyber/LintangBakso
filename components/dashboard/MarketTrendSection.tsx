
import Link from 'next/link';
import {
  ArrowRight,
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
} from 'lucide-react';

import type { MarketTrendsData } from '@/lib/types';

interface MarketTrendSectionProps {
  data: MarketTrendsData | null;
  loading: boolean;
  error: string | null;
  isFallback: boolean;
}

export default function MarketTrendSection({
  data,
  loading,
  error,
  isFallback,
}: MarketTrendSectionProps) {
  const commodities = data?.commodities ?? [];
  const foodTrends = data?.foodTrends ?? [];
  const visibleCommodities = commodities.slice(0, 10);
  const visibleFoodTrends = foodTrends.slice(
    0,
    Math.max(0, 10 - visibleCommodities.length),
  );

  const hasData =
    commodities.length > 0 || foodTrends.length > 0;

  return (
    <section className="dashboard-card market-trend-card">
      <div className="market-trend-header">
        <div className="market-trend-heading">
          <div className="market-trend-icon">
            <Activity size={20} />
          </div>

          <div>
            <h2 className="dashboard-card-title">
              Radar Tren Pasar
            </h2>
            <p className="dashboard-description">
              Pemantauan harga bahan baku dan tren pasar
            </p>
          </div>
        </div>

        <span className="dashboard-badge">
          {loading
            ? hasData
              ? 'Memperbarui...'
              : 'Memuat Data'
            : error
              ? hasData
                ? 'Data Sebelumnya'
                : 'Tidak Tersedia'
              : isFallback
                ? 'Data Fallback'
                : data
                  ? 'Data Terbaru'
                  : 'Belum Tersedia'}
        </span>
      </div>

      <div className="market-trend-list">
        {loading && (
          <div className="dashboard-empty" role="status">
            {hasData
              ? 'Memperbarui data tren pasar. Data sebelumnya tetap ditampilkan.'
              : 'Memuat data tren pasar...'}
          </div>
        )}

        {error && (
          <div className="dashboard-empty" role="alert">
            <div className="flex items-center gap-2">
              <AlertCircle size={17} />
              <span>
                {hasData
                  ? 'Pembaruan gagal. Data pasar sebelumnya tetap ditampilkan.'
                  : 'Data tren pasar belum dapat dimuat.'}
              </span>
            </div>
          </div>
        )}

        {!loading && !error && !hasData && (
          <div className="dashboard-empty">
            Belum ada data tren pasar yang tersedia.
          </div>
        )}

        {hasData && (
          <>
            {visibleCommodities.map((item, index) => {
              const change = item.changePercentage;

              const isIncreasing =
                typeof change === 'number' && change > 0;

              const isDecreasing =
                typeof change === 'number' && change < 0;

              const status =
                typeof change !== 'number'
                  ? 'Belum diketahui'
                  : isIncreasing
                    ? 'Naik'
                    : isDecreasing
                      ? 'Turun'
                      : 'Stabil';

              return (
                <article
                  key={`${item.name}-${item.date}-${index}`}
                  className="market-trend-item"
                >
                  <div className="market-trend-item-info">
                    <p className="market-trend-item-name">
                      {item.name}
                    </p>

                    <p className="market-trend-item-category">
                      Harga Bahan Baku
                      {item.price !== null
                        ? ` · Rp ${new Intl.NumberFormat('id-ID').format(item.price)}`
                        : ' · Harga belum tersedia'}
                    </p>
                  </div>

                  <div className="market-trend-item-status">
                    {isIncreasing ? (
                      <TrendingUp
                        size={17}
                        className="market-trend-direction-up"
                      />
                    ) : isDecreasing ? (
                      <TrendingDown
                        size={17}
                        className="market-trend-direction-down"
                      />
                    ) : (
                      <Minus
                        size={17}
                        className="market-trend-direction-neutral"
                      />
                    )}

                    <span className="market-trend-status">
                      {status}
                      {typeof change === 'number'
                        ? ` (${change > 0 ? '+' : ''}${change}%)`
                        : ''}
                    </span>
                  </div>
                </article>
              );
            })}

            {visibleFoodTrends.map((item, index) => (
              <article
                key={`${item.name}-${item.date}-${index}`}
                className="market-trend-item"
              >
                <div className="market-trend-item-info">
                  <p className="market-trend-item-name">
                    {item.name}
                  </p>

                  <p className="market-trend-item-category">
                    {item.payload.description}
                  </p>
                </div>

                <div className="market-trend-item-status">
                  <Activity
                    size={17}
                    className="market-trend-direction-neutral"
                  />

                  <span className="market-trend-status">
                    Tren Kuliner
                  </span>
                </div>
              </article>
            ))}
          </>
        )}
      </div>

      <div className="market-trend-footer">
        <div className="market-trend-footer-info">
          <h3 className="market-trend-footer-title">
            Pantau Kondisi Pasar
          </h3>

          <p className="market-trend-footer-description">
            {isFallback
              ? 'Informasi pasar menggunakan data fallback dari API.'
              : 'Lihat analisis harga dan perkembangan tren pasar.'}
          </p>
        </div>

        <Link
          href="/trends"
          className="market-trend-button"
        >
          Buka Radar Tren
          <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}
