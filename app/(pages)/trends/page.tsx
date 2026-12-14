
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock3,
  Lightbulb,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { useSidebar } from '@/hooks/use-sidebar';

import type { ApiResponseMeta } from '@/lib/api';
import type { MarketTrendsData } from '@/lib/types';
import { getMarketTrends } from '@/lib/services/trends.service';

function formatRupiah(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return 'Belum tersedia';
  }

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value?: string) {
  if (!value) return 'Belum tersedia';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function getChangeLabel(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return 'Belum tersedia';
  }

  if (value > 0) return `Naik ${value}%`;
  if (value < 0) return `Turun ${Math.abs(value)}%`;

  return 'Stabil';
}

function getChangeClass(value: number | null) {
  if (value === null) return 'radar-change-neutral';
  if (value > 0) return 'radar-change-up';
  if (value < 0) return 'radar-change-down';

  return 'radar-change-neutral';
}
function estimateSevenDayPrice(commodity: {
  price: number | null;
  changePercentage: number | null;
  priceHistory?: Array<{ date: string; price: number }>;
}): number | null {
  const validHistory = (commodity.priceHistory ?? [])
    .filter(
      (point) =>
        typeof point.price === 'number' &&
        Number.isFinite(point.price) &&
        point.price > 0,
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const basePrice =
    commodity.price !== null &&
    Number.isFinite(commodity.price) &&
    commodity.price > 0
      ? commodity.price
      : validHistory.length > 0
        ? validHistory[validHistory.length - 1].price
        : null;

  if (basePrice === null) {
    return null;
  }

  if (validHistory.length >= 2) {
    const firstPoint = validHistory[0];
    const lastPoint = validHistory[validHistory.length - 1];
    const msDiff =
      new Date(`${lastPoint.date.slice(0, 10)}T00:00:00+07:00`).getTime() -
      new Date(`${firstPoint.date.slice(0, 10)}T00:00:00+07:00`).getTime();
    const daySpan = Math.max(1, Math.round(msDiff / (1000 * 60 * 60 * 24)));
    const rawDailyRate =
      (lastPoint.price - firstPoint.price) /
      Math.max(1, firstPoint.price) /
      daySpan;
    const clampedDailyRate = Math.max(-0.05, Math.min(0.05, rawDailyRate));
    const projected = basePrice * Math.pow(1 + clampedDailyRate, 7);

    return Number.isFinite(projected) && projected > 0
      ? Math.round(projected)
      : null;
  }

  if (
    commodity.changePercentage !== null &&
    Number.isFinite(commodity.changePercentage)
  ) {
    const clampedChangePct = Math.max(-35, Math.min(35, commodity.changePercentage));
    const projected = basePrice * (1 + clampedChangePct / 100);

    return Number.isFinite(projected) && projected > 0
      ? Math.round(projected)
      : null;
  }

  return null;
}


export default function TrendsPage() {
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();
  const [data, setData] = useState<MarketTrendsData | null>(null);
  const [meta, setMeta] = useState<ApiResponseMeta | undefined>();
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCommodityName, setSelectedCommodityName] = useState('');

const loadTrends = useCallback(async (refresh = false) => {
  try {
    setLoading(true);
    setErrorMessage('');

    const response = await getMarketTrends(refresh);

    setData(response.data);
    setMeta(response.meta);
  } catch (error) {
    // Pertahankan data dan metadata sebelumnya.
    // Jangan menghapus data ketika refresh gagal.
    setErrorMessage(
      error instanceof Error
        ? error.message
        : 'Gagal mengambil data tren pasar.',
    );
  } finally {
    setLoading(false);
  }
}, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadTrends(true);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadTrends]);

  const commodities = useMemo(
  () => data?.commodities ?? [],
  [data?.commodities]
  );
  const foodTrends = data?.foodTrends ?? [];

  const selectedCommodity = useMemo(
    () =>
      commodities.find(
        (item) => item.name === selectedCommodityName,
      ) ?? commodities[0],
    [commodities, selectedCommodityName],
  );

  const filteredCommodities = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    if (!keyword) return commodities;

    return commodities.filter((item) =>
      item.name.toLowerCase().includes(keyword),
    );
  }, [commodities, searchQuery]);

  const recommendations = data?.executiveSummary.actionItems ?? [];
  const updatedAt = meta?.timestamp ?? data?.executiveSummary.generatedAt;

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          onMenuClick={toggleSidebar}
          title="Radar Tren"
          description="Pantau tren kuliner dan perubahan harga bahan pokok"
        />

        <div className="owner-dashboard-content radar-page">
          <section className="radar-toolbar">
            <div className="radar-toolbar-info">
              <span className="radar-update-label">
                <Clock3 size={14} />
                {updatedAt
                  ? `Diperbarui ${formatDate(updatedAt)}`
                  : 'Waktu pembaruan belum tersedia'}
              </span>

              {meta?.isFallback && (
                <span className="radar-fallback-label">
                  Menggunakan data cadangan
                </span>
              )}
            </div>

            <div className="radar-toolbar-actions">
              <p>
                Informasi pasar berbasis AI untuk mendukung keputusan bisnis.
              </p>

              <button
                type="button"
                className="radar-refresh-button"
                onClick={() => void loadTrends(true)}
                disabled={loading}
              >
                <RefreshCw
                  size={16}
                  className={loading ? 'radar-spin' : ''}
                />
                Segarkan
              </button>
            </div>

            {meta?.isFallback && meta.fallbackReason && (
              <p className="radar-fallback-description">
                {meta.fallbackReason}
              </p>
            )}
          </section>

          {data && errorMessage && (
            <div className="radar-inline-error" role="alert">
              <AlertCircle size={17} />
              <span>
                Gagal memperbarui data. Informasi sebelumnya tetap ditampilkan.
                Detail: {errorMessage}
              </span>
            </div>
          )}
          {loading && !data && (
            <div className="radar-state-card">
              <RefreshCw className="radar-spin" size={28} />
              <p>Memuat informasi tren pasar...</p>
            </div>
          )}

          {!loading && errorMessage && !data && (
            <div className="radar-error-card">
              <AlertCircle size={24} />
              <div>
                <h2>Data Radar Tren belum tersedia</h2>
                <p>{errorMessage}</p>
                <button
                  type="button"
                  onClick={() => void loadTrends(true)}
                >
                  Coba Lagi
                </button>
              </div>
            </div>
          )}

          {data && (
            <>
              <section className="radar-main-grid">
                <article className="radar-panel radar-food-panel">
                  <div className="radar-panel-heading">
                    <div>
                      <h2>Tren kuliner</h2>
                      <p>Insight pasar terkini dari AI</p>
                    </div>
                    <span className="radar-heading-icon">
                      <TrendingUp size={20} />
                    </span>
                  </div>

                  {foodTrends.length === 0 ? (
                    <div className="radar-empty">
                      Belum ada informasi tren kuliner.
                    </div>
                  ) : (
                    <div className="radar-food-list">
                      {foodTrends.map((trend, index) => (
                        <div
                          className="radar-food-item"
                          key={`${trend.name}-${trend.date}-${index}`}
                        >
                          <span className="radar-food-icon">
                            <TrendingUp size={17} />
                          </span>

                          <div className="radar-food-content">
                            <h3>{trend.name}</h3>
                            <p>{trend.payload.description}</p>

                            {trend.payload.recommendation && (
                              <span className="radar-food-recommendation">
                                Saran: {trend.payload.recommendation}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

                <article className="radar-panel radar-price-panel">
                  <div className="radar-panel-heading">
                    <div>
                      <h2>Harga bahan pokok</h2>
                      <p>Informasi harga dan perubahan komoditas</p>
                    </div>
                  </div>

                  {commodities.length === 0 ? (
                    <div className="radar-empty">
                      Belum ada data harga bahan pokok.
                    </div>
                  ) : (
                    <>
                      <div className="radar-commodity-tabs">
                        {commodities.map((commodity, index) => (
                          <button
                            type="button"
                            key={`${commodity.name}-${index}`}
                            className={
                              selectedCommodity?.name === commodity.name
                                ? 'radar-commodity-tab radar-commodity-tab-active'
                                : 'radar-commodity-tab'
                            }
                            onClick={() =>
                              setSelectedCommodityName(commodity.name)
                            }
                          >
                            {commodity.name}
                          </button>
                        ))}
                      </div>

                      {selectedCommodity && (
                        <div className="radar-price-detail">
                          <div className="radar-price-highlight">
                            <strong>
                              {formatRupiah(selectedCommodity.price)}
                            </strong>
                            <span
                              className={getChangeClass(
                                selectedCommodity.changePercentage,
                              )}
                            >
                              {getChangeLabel(
                                selectedCommodity.changePercentage,
                              )}
                            </span>
                          </div>

                          {(selectedCommodity.priceHistory?.length ?? 0) >= 2 ? (
                            <div
                              style={{
                                width: '100%',
                                height: 190,
                                marginTop: 12,
                              }}
                            >
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                  data={(selectedCommodity.priceHistory ?? []).map(
                                    (point) => ({
                                      ...point,
                                      label: new Intl.DateTimeFormat('id-ID', {
                                        day: '2-digit',
                                        month: 'short',
                                        timeZone: 'Asia/Jakarta',
                                      }).format(
                                        new Date(
                                          `${point.date.slice(0, 10)}T00:00:00+07:00`,
                                        ),
                                      ),
                                    }),
                                  )}
                                  margin={{
                                    top: 10,
                                    right: 16,
                                    left: 8,
                                    bottom: 4,
                                  }}
                                >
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
                                      `${Math.round(Number(value) / 1000)} rb`
                                    }
                                    tickLine={false}
                                    axisLine={false}
                                    width={58}
                                    tick={{ fontSize: 12, fill: '#64748B' }}
                                  />
                                  <Tooltip
                                    formatter={(value) => [
                                      formatRupiah(Number(value)),
                                      'Harga',
                                    ]}
                                    contentStyle={{
                                      fontSize: 12.5,
                                      borderRadius: 8,
                                      border: '1px solid #E2E8F0',
                                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                                    }}
                                  />
                                  <Line
                                    type="monotone"
                                    dataKey="price"
                                    stroke="#0A6C44"
                                    strokeWidth={2.5}
                                    dot={{ r: 3.5, fill: '#0A6C44' }}
                                    activeDot={{ r: 5 }}
                                  />
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                          ) : (
                            <div className="radar-chart-placeholder">
                              <TrendingUp size={30} />
                              <h3>Grafik riwayat harga</h3>
                              <p>
                                {(selectedCommodity.priceHistory?.length ?? 0) ===
                                1
                                  ? 'Baru tersedia 1 titik data historis. Grafik tren akan muncul setelah minimal 2 hari pencatatan harga.'
                                  : 'Data historis harga 7 hari belum tersedia pada database.'}
                              </p>
                            </div>
                          )}

                          <div className="radar-price-meta">
                            <span>
                              Wilayah: {selectedCommodity.region || 'Belum tersedia'}
                            </span>
                            <span>
                              Tanggal: {formatDate(selectedCommodity.date)}
                            </span>
                            <span>
                              Sumber: {selectedCommodity.source || 'Belum tersedia'}
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </article>
              </section>

              <section className="radar-panel radar-table-panel">
                <div className="radar-table-heading">
                  <div>
                    <h2>Semua bahan</h2>
                    <p>Daftar harga komoditas yang tersedia</p>
                  </div>

                  <div className="radar-search">
                    <Search size={17} />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Cari bahan..."
                      aria-label="Cari bahan"
                    />
                  </div>
                </div>

                <div className="radar-table-scroll">
                  <table className="radar-table">
                    <thead>
                      <tr>
                        <th>Bahan</th>
                        <th>Harga tercatat</th>
                        <th>Perubahan</th>
                        <th>Prediksi 7 hari</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCommodities.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="radar-table-empty">
                            {commodities.length === 0
                              ? 'Belum ada data bahan.'
                              : 'Bahan yang dicari tidak ditemukan.'}
                          </td>
                        </tr>
                      ) : (
                        filteredCommodities.map((commodity, index) => (
                          <tr
                            key={`${commodity.name}-${commodity.date}-${index}`}
                          >
                            <td className="radar-table-name">
                              {commodity.name}
                            </td>
                            <td>{formatRupiah(commodity.price)}</td>
                            <td>
                              <span
                                className={getChangeClass(
                                  commodity.changePercentage,
                                )}
                              >
                                {getChangeLabel(commodity.changePercentage)}
                              </span>
                            </td>
                            <td>
                              {(() => {
                                const forecast7d = estimateSevenDayPrice(commodity);
                                return forecast7d !== null ? (
                                  <strong>{formatRupiah(forecast7d)}</strong>
                                ) : (
                                  <span className="radar-not-available">
                                    Belum tersedia
                                  </span>
                                );
                              })()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="radar-recommendation">
                <div className="radar-recommendation-heading">
                  <div>
                    <Sparkles size={21} />
                    <h2>Rekomendasi AI</h2>
                  </div>
                  <span>
                    {updatedAt ? formatDate(updatedAt) : 'Data terbaru'}
                  </span>
                </div>

                {recommendations.length === 0 ? (
                  <div className="radar-recommendation-empty">
                    Belum ada rekomendasi AI yang tersedia.
                  </div>
                ) : (
                  <div className="radar-recommendation-grid">
                    {recommendations.slice(0, 3).map((recommendation, index) => (
                      <article
                        className="radar-recommendation-card"
                        key={`${recommendation}-${index}`}
                      >
                        <div>
                          <Lightbulb size={18} />
                          <strong>Rekomendasi {index + 1}</strong>
                        </div>
                        <p>{recommendation}</p>
                      </article>
                    ))}
                  </div>
                )}

                {data.executiveSummary.content && (
                  <div className="radar-summary">
                    <h3>{data.executiveSummary.headline}</h3>
                    <p>{data.executiveSummary.content}</p>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

