'use client';

import { useCallback, useEffect, useState } from 'react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import ForecastSummary from '@/components/forecasting/ForecastSummary';
import ForecastChart from '@/components/forecasting/ForecastChart';
import ForecastTable from '@/components/forecasting/ForecastTable';
import DemoForecasting from '@/components/forecasting/DemoForecasting';

import { getForecastingWithMeta } from '@/lib/services/forecasting.service';
import { ApiRequestError } from '@/lib/api';
import type { ApiResponseMeta } from '@/lib/api';
import type { ForecastingData } from '@/lib/types';

interface DemoForecastRow {
  date: string;
  item_name: string;
  model_used: string;
  forecast_mean: string | number;
  p80_daily_share: string | number;
  p90_daily_share: string | number;
  weekly_p80_ceil: string | number;
  weekly_p90_ceil: string | number;
  is_inactive: string | boolean;
}

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function getNextSevenDays(): {
  startDate: string;
  endDate: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = new Date(today);
  start.setDate(start.getDate() + 1);

  const end = new Date(today);
  end.setDate(end.getDate() + 7);

  return {
    startDate: toDateKey(start),
    endDate: toDateKey(end),
  };
}

function formatGeneratedAt(date: string): string {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(parsedDate);
}

async function getDemoForecasting(): Promise<DemoForecastRow[]> {
  const response = await fetch('/demo/forecast_7_days_v4.json', {
    method: 'GET',
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error('Gagal mengambil data demo forecasting.');
  }

  const result: unknown = await response.json();

  if (!Array.isArray(result) || result.length === 0) {
    throw new Error('Data demo forecasting kosong atau tidak valid.');
  }

  return result as DemoForecastRow[];
}

export default function ForecastingPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [data, setData] = useState<ForecastingData | null>(null);
  const [demoData, setDemoData] = useState<DemoForecastRow[] | null>(null);
  const [meta, setMeta] = useState<ApiResponseMeta | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchForecast = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await getForecastingWithMeta(7);
      const { startDate, endDate } = getNextSevenDays();

      const upcomingForecasts = result.data.forecasts
        .filter((day) => {
          const date = day.date.slice(0, 10);
          return date >= startDate && date <= endDate;
        })
        .sort((a, b) => a.date.localeCompare(b.date));

      if (upcomingForecasts.length === 0) {
        setError(
          'Belum ada data prediksi untuk tujuh hari mendatang. Silakan coba lagi setelah proses forecasting dijalankan.',
        );
        return;
      }

      setDemoData(null);
      setMeta(result.meta);

      setData({
        ...result.data,
        forecasts: upcomingForecasts,
      });
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 501) {
        try {
          const fallbackData = await getDemoForecasting();

          setData(null);
          setMeta(undefined);
          setDemoData(fallbackData);
          setError('');
        } catch (fallbackError) {
          setError(
            fallbackError instanceof Error
              ? fallbackError.message
              : 'Data demo forecasting gagal dimuat.',
          );
        }

        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mengambil data forecasting.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchForecast();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchForecast]);

  const lastUpdated = meta?.timestamp || data?.generatedAt;

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title={demoData ? "Proyeksi Demand — Data Demo" : "Proyeksi Demand"}
          description={
            demoData
              ? "Visualisasi hasil riset Data Science untuk periode 25 September–1 Oktober 2026."
              : "Prediksi permintaan menu untuk tujuh hari mendatang"
          }
          onMenuClick={() => setSidebarOpen((previous) => !previous)}
        />

        <div className="owner-dashboard-content forecast-page-content">
          {loading && !data && !demoData ? (
            <section className="forecast-state-card">
              <div className="forecast-loading-spinner" />
              <p>Sedang mengambil data forecasting...</p>
            </section>
          ) : !data && !demoData ? (
            <section
              className={`forecast-state-card ${error ? 'forecast-error' : ''}`}
            >
              <h2>
                {error
                  ? 'Data forecasting belum tersedia'
                  : 'Belum ada data forecasting'}
              </h2>

              {error && <p>{error}</p>}

              <button
                type="button"
                onClick={() => void fetchForecast()}
                disabled={loading}
                className="forecast-primary-button"
              >
                {loading ? 'Memuat...' : 'Coba Lagi'}
              </button>
            </section>
          ) : demoData ? (
            <>
              {loading && (
                <p>Sedang memeriksa ketersediaan data produksi...</p>
              )}

              <DemoForecasting
                data={demoData}
                onRefresh={() => void fetchForecast()}
              />
            </>
          ) : data ? (
            <>
              {error && (
                <section className="forecast-state-card forecast-error">
                  <h2>Gagal memperbarui data</h2>
                  <p>{error}</p>
                  <p>Data forecasting sebelumnya tetap ditampilkan.</p>
                </section>
              )}

              {meta?.isFallback && (
                <section className="forecast-state-card">
                  <strong>Data fallback sedang digunakan</strong>
                  <p>
                    {meta.fallbackReason ||
                      'Data yang ditampilkan berasal dari sumber fallback.'}
                  </p>
                </section>
              )}

              <div className="forecast-live-meta">
                <div>
                  <span className="forecast-meta-label">Model</span>
                  <strong>{data.modelUsed}</strong>
                </div>

                <div>
                  <span className="forecast-meta-label">
                    Terakhir diperbarui
                  </span>
                  <strong>
                    {lastUpdated
                      ? formatGeneratedAt(lastUpdated)
                      : 'Informasi waktu belum tersedia'}
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={() => void fetchForecast()}
                  disabled={loading}
                  className="forecast-secondary-button"
                >
                  {loading ? 'Memperbarui...' : 'Muat Ulang'}
                </button>
              </div>

              {loading && (
                <p>Sedang memperbarui data forecasting...</p>
              )}

              <ForecastSummary data={data} />
              <ForecastChart data={data.forecasts} />
              <ForecastTable data={data.forecasts} />
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
