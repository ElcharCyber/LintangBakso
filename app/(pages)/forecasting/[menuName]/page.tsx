'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

import Header from '@/components/layout/header';
import Sidebar from '@/components/layout/sidebar';
import { getSales } from '@/lib/services/sales.service';
import {
  getMenuIngredients,
  type MenuIngredient,
} from '@/lib/services/menu-ingredients.service';
import type { SalesData } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

interface ForecastItem {
  menuName: string;
  predictedQuantity: number;
  estimatedRevenue: number;
  modelUsed: string;
  isInactive: boolean;
}

interface ForecastDay {
  date: string;
  items: ForecastItem[];
}

interface ForecastResponse {
  success: boolean;
  message?: string;
  data?: {
    modelUsed?: string;
    forecasts: ForecastDay[];
  };
}

interface RawForecastRow {
  date: string;
  item_name: string;
  model_used: string;
  forecast_mean: string | number;
  is_inactive: string | boolean;
}

function normalizeMenuName(value: string) {
  return value.trim().toLowerCase();
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`));
}

function ForecastMenuDetailPageContent() {
  const params = useParams<{ menuName: string }>();
  const router = useRouter();
  const menuName = decodeURIComponent(params.menuName ?? '');
  const normalizedMenuName = normalizeMenuName(menuName);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [forecastDays, setForecastDays] = useState<ForecastDay[]>([]);
  const [rawForecastRows, setRawForecastRows] =
    useState<RawForecastRow[]>([]);
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [ingredients, setIngredients] = useState<MenuIngredient[]>([]);
  const [ingredientSource, setIngredientSource] = useState('');
  const [modelUsedFallback, setModelUsedFallback] = useState('-');
  const [ingredientError, setIngredientError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const [forecastResponse, salesResult, rawForecastResponse] =
          await Promise.all([
          fetch('/api/forecasting?days=7', {
            method: 'GET',
            cache: 'no-store',
          }),
          getSales(),
          fetch('/demo/forecast_7_days_v4.json', {
            cache: 'no-store',
          }),
        ]);

        const forecastResult =
          (await forecastResponse.json()) as ForecastResponse;

        if (!forecastResponse.ok || !forecastResult.success) {
          throw new Error(
            forecastResult.message ??
              'Gagal mengambil detail proyeksi menu.',
          );
        }

        if (!cancelled) {
          setForecastDays(forecastResult.data?.forecasts ?? []);
          setSalesData(salesResult);

          if (rawForecastResponse.ok) {
            const rawRows =
              (await rawForecastResponse.json()) as RawForecastRow[];
            setRawForecastRows(rawRows);
            const rawModel = rawRows.find(
              (row) =>
                normalizeMenuName(row.item_name) === normalizedMenuName,
            )?.model_used;

            setModelUsedFallback(
              rawModel ||
                forecastResult.data?.modelUsed ||
                '-',
            );
          } else {
            setModelUsedFallback(
              forecastResult.data?.modelUsed ?? '-',
            );
          }
        }

        try {
          const menuIngredients = await getMenuIngredients(menuName);

          if (!cancelled) {
            setIngredients(menuIngredients.ingredients);
            setIngredientSource(
              'Database: menus + recipe_items + ingredients',
            );
          }
        } catch (error) {
          if (!cancelled) {
            setIngredients([]);
            setIngredientError(
              error instanceof Error
                ? error.message
                : 'Gagal mengambil rincian bahan menu.',
            );
          }
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Gagal mengambil detail menu.',
          );
        }

      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, [menuName, normalizedMenuName]);

  const forecastItems = useMemo(
    () => {
      const apiItems = forecastDays.flatMap((day) =>
        day.items
          .filter(
            (item) =>
              !item.isInactive &&
              normalizeMenuName(item.menuName) === normalizedMenuName,
          )
          .map((item) => ({
            ...item,
            date: day.date,
          })),
      );

      if (apiItems.some((item) => item.predictedQuantity > 0)) {
        return apiItems;
      }

      return rawForecastRows
        .filter(
          (row) =>
            normalizeMenuName(row.item_name) === normalizedMenuName &&
            String(row.is_inactive).toLowerCase() !== 'true',
        )
        .map((row) => ({
          menuName: row.item_name,
          predictedQuantity: Number(row.forecast_mean) || 0,
          estimatedRevenue: 0,
          modelUsed: row.model_used,
          isInactive: false,
          date: row.date.slice(0, 10),
        }));
    },
    [forecastDays, normalizedMenuName, rawForecastRows],
  );

  const actualSales = useMemo(
    () =>
      salesData?.sales.filter(
        (sale) =>
          normalizeMenuName(sale.menuName) === normalizedMenuName,
      ) ?? [],
    [salesData, normalizedMenuName],
  );

  const actualQuantity = actualSales.reduce(
    (total, sale) => total + sale.quantity,
    0,
  );
  const actualRevenue = actualSales.reduce(
    (total, sale) => total + sale.revenue,
    0,
  );
  const averageRevenuePerPortion =
    actualQuantity > 0 ? actualRevenue / actualQuantity : 0;
  const forecastQuantity = forecastItems.reduce(
    (total, item) => total + item.predictedQuantity,
    0,
  );
  const forecastRevenue = forecastItems.reduce(
    (total, item) =>
      total +
      (item.estimatedRevenue > 0
        ? item.estimatedRevenue
        : item.predictedQuantity * averageRevenuePerPortion),
    0,
  );
  const modelUsed =
    forecastItems[0]?.modelUsed &&
    !['belum tersedia', 'unknown', '-'].includes(
      forecastItems[0].modelUsed.toLowerCase(),
    )
      ? forecastItems[0].modelUsed
      : modelUsedFallback &&
          !['belum tersedia', 'unknown', '-'].includes(
            modelUsedFallback.toLowerCase(),
          )
        ? modelUsedFallback
        : 'Tidak tersedia';
  const grossRequirementByIngredient = useMemo(
    () =>
      ingredients.map((ingredient) => ({
        ...ingredient,
        grossRequirement:
          ingredient.quantityPerPortion * forecastQuantity,
      })),
    [forecastQuantity, ingredients],
  );
  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Rincian Menu"
          description="Detail proyeksi permintaan dan omzet menu."
          onBack={() => router.push('/forecasting')}
          onMenuClick={() => setSidebarOpen((previous) => !previous)}
        />

        <div className="owner-dashboard-content forecast-page-content">
          <section className="forecast-panel forecast-detail-menu-panel">
            <div className="forecast-panel-heading forecast-detail-menu-header">
              <div>
                <h2>{menuName || 'Menu'}</h2>
                <p>
                  Ringkasan proyeksi 7 hari dan penjualan aktual 30 hari
                  terakhir.
                </p>
              </div>
            </div>

            {isLoading ? (
              <div className="forecast-state-card">
                <div className="forecast-loading-spinner" />
                <p>Sedang mengambil rincian menu...</p>
              </div>
            ) : errorMessage ? (
              <div className="forecast-state-card forecast-error">
                <h2>Rincian menu belum tersedia</h2>
                <p>{errorMessage}</p>
              </div>
            ) : (
              <>
                <div className="forecast-detail-summary">
                  <article>
                    <span>Model digunakan</span>
                    <strong>{modelUsed}</strong>
                  </article>
                  <article>
                    <span>Proyeksi porsi 7 hari</span>
                    <strong>
                      {forecastQuantity.toLocaleString('id-ID')} porsi
                    </strong>
                  </article>
                  <article>
                    <span>Aktual porsi 30 hari</span>
                    <strong>
                      {actualQuantity.toLocaleString('id-ID')} porsi
                    </strong>
                  </article>
                  <article>
                    <span>Proyeksi omzet</span>
                    <strong>{formatCurrency(forecastRevenue)}</strong>
                  </article>
                  <article>
                    <span>Omzet aktual</span>
                    <strong>{formatCurrency(actualRevenue)}</strong>
                  </article>
                </div>

                <div className="forecast-table-scroll forecast-detail-table-scroll">
                  <table className="forecast-daily-table">
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th className="text-right">Proyeksi porsi</th>
                        <th className="text-right">Proyeksi omzet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecastItems.map((item) => (
                        <tr key={item.date}>
                          <td>{formatDate(item.date)}</td>
                          <td className="text-right">
                            {item.predictedQuantity.toLocaleString('id-ID')}
                          </td>
                          <td className="text-right">
                            {formatCurrency(
                              item.estimatedRevenue > 0
                                ? item.estimatedRevenue
                                : item.predictedQuantity *
                                    averageRevenuePerPortion,
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="forecast-detail-ingredients">
                  <div className="forecast-detail-section-heading">
                    <h3>Bahan / Ingredients</h3>
                    <p>
                      {ingredientSource ||
                        'Data master bahan baku dari tabel ingredients.'}
                    </p>
                  </div>

                  <div className="forecast-table-scroll forecast-detail-table-scroll">
                    <table className="forecast-daily-table">
                      <thead>
                        <tr>
                          <th>Nama Bahan</th>
                          <th className="text-right">Jumlah Produksi</th>
                          <th className="text-right">Proyeksi Kebutuhan</th>
                          <th>Satuan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {grossRequirementByIngredient.map((ingredient) => (
                          <tr
                            key={`${ingredient.ingredientId}-${ingredient.baseUnit}`}
                          >
                            <td>{ingredient.ingredientName}</td>
                            <td className="text-right">
                              {ingredient.quantityPerPortion.toLocaleString(
                                'id-ID',
                              )}
                            </td>
                            <td className="text-right">
                              {ingredient.grossRequirement.toLocaleString(
                                'id-ID',
                              )}
                            </td>
                            <td>{ingredient.baseUnit}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {ingredients.length === 0 && (
                    <p className="forecast-table-empty">
                      {ingredientError ||
                        'Belum ada rincian bahan untuk menu ini.'}
                    </p>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function ForecastMenuDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="owner-dashboard">
          <main className="owner-dashboard-main">
            <div className="owner-dashboard-content forecast-page-content">
              <section className="forecast-state-card">
                <div className="forecast-loading-spinner" />
                <p>Sedang mengambil rincian menu...</p>
              </section>
            </div>
          </main>
        </div>
      }
    >
      <ForecastMenuDetailPageContent />
    </Suspense>
  );
}
