'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShoppingBasket,
  Utensils,
  TrendingUp,
} from 'lucide-react';

import type {
  ShoppingListData,
  ForecastingData,
  InventoryItem,
} from '@/lib/types';

import {
  formatCurrency,
  formatNumber,
  formatDate,
} from '@/lib/utils';

import {
  updateShoppingItemStatus,
} from '@/lib/services/shopping.service';

type ShoppingTab = 'tomorrow' | 'history';

interface MenuPreparation {
  menuId: string;
  menuName: string;
  totalQuantity: number;
}

interface ShoppingListProps {
  data: ShoppingListData;
  forecastingData?: ForecastingData | null;
  inventoryData: InventoryItem[];
  onSuccess?: () => void;
  previewMode?: boolean;
}

export default function ShoppingList({
  data,
  forecastingData,
  inventoryData,
  onSuccess,
  previewMode = false,
}: ShoppingListProps) {
  const [itemsState, setItemsState] = useState({
    sourceItems: data.items,
    items: data.items,
  });

  // Sinkronisasi state ketika data dari parent berubah.
  if (itemsState.sourceItems !== data.items) {
    setItemsState({
      sourceItems: data.items,
      items: data.items,
    });
  }

  const items = itemsState.items;

  const [loadingItems, setLoadingItems] = useState<string[]>([]);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [activeTab, setActiveTab] = useState<ShoppingTab>('tomorrow');
  const [errorMessage, setErrorMessage] = useState('');
  const [budgetInput, setBudgetInput] = useState(
    String(data.totalEstimatedCost),
  );

  // =========================================================
  // FORECASTING: RENCANA PERSIAPAN MENU 7 HARI
  // =========================================================

  const menuPreparations: MenuPreparation[] = [];

  if (forecastingData?.forecasts) {
    const menuMap = new Map<string, MenuPreparation>();

    forecastingData.forecasts.forEach((day) => {
      day.items.forEach((item) => {
        if (!item.menuId || !item.menuName) {
          return;
        }

        const existing = menuMap.get(item.menuId);

        if (existing) {
          existing.totalQuantity += item.predictedQuantity;
        } else {
          menuMap.set(item.menuId, {
            menuId: item.menuId,
            menuName: item.menuName,
            totalQuantity: item.predictedQuantity,
          });
        }
      });
    });

    menuPreparations.push(
      ...Array.from(menuMap.values()).sort(
        (a, b) => b.totalQuantity - a.totalQuantity,
      ),
    );
  }

  const totalPreparationQuantity = menuPreparations.reduce(
    (total, item) => total + item.totalQuantity,
    0,
  );

  const forecastDates =
    forecastingData?.forecasts
      .map((day) => day.date)
      .filter(Boolean) ?? [];

  const forecastStartDate = forecastDates.length
    ? forecastDates.reduce((a, b) => (a < b ? a : b))
    : null;

  const forecastEndDate = forecastDates.length
    ? forecastDates.reduce((a, b) => (a > b ? a : b))
    : null;

  const formatForecastDate = (date: string) =>
    new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(`${date.slice(0, 10)}T00:00:00`));

  // =========================================================
  // SMART PURCHASING
  // =========================================================

  const purchasedCount = items.filter(
    (item) => item.isPurchased,
  ).length;

  const remainingCount = items.length - purchasedCount;

  const progress =
    items.length > 0
      ? (purchasedCount / items.length) * 100
      : 0;

  const budget = Number(budgetInput) || 0;
  const budgetDifference = budget - data.totalEstimatedCost;

  const underBudget =
    budgetDifference > 0 ? budgetDifference : 0;

  const overBudget =
    budgetDifference < 0 ? Math.abs(budgetDifference) : 0;

  const handlePurchasedChange = async (
    itemId: string,
    isPurchased: boolean,
  ) => {
    setErrorMessage('');

    setLoadingItems((previous) => [...previous, itemId]);

    if (previewMode) {
      setItemsState((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.id === itemId
            ? { ...item, isPurchased }
            : item,
        ),
      }));

      setLoadingItems((previous) =>
        previous.filter((id) => id !== itemId),
      );

      return;
    }

    try {
      await updateShoppingItemStatus(itemId, isPurchased);

      setItemsState((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.id === itemId
            ? { ...item, isPurchased }
            : item,
        ),
      }));

      onSuccess?.();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui status pembelian.',
      );
    } finally {
      setLoadingItems((previous) =>
        previous.filter((id) => id !== itemId),
      );
    }
  };

  const handleMarkAllPurchased = async () => {
    const remainingItems = items.filter(
      (item) => !item.isPurchased,
    );

    if (remainingItems.length === 0 || isMarkingAll) {
      return;
    }

    setErrorMessage('');
    setIsMarkingAll(true);

    setLoadingItems(
      remainingItems.map((item) => item.id),
    );

    if (previewMode) {
      setItemsState((current) => ({
        ...current,
        items: current.items.map((item) => ({
          ...item,
          isPurchased: true,
        })),
      }));

      setLoadingItems([]);
      setIsMarkingAll(false);

      return;
    }

    try {
      for (const item of remainingItems) {
        await updateShoppingItemStatus(item.id, true);

        setItemsState((current) => ({
          ...current,
          items: current.items.map((currentItem) =>
            currentItem.id === item.id
              ? { ...currentItem, isPurchased: true }
              : currentItem,
          ),
        }));
      }

      onSuccess?.();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Sebagian status pembelian gagal diperbarui. Silakan periksa kembali daftar belanja.',
      );
    } finally {
      setLoadingItems([]);
      setIsMarkingAll(false);
    }
  };

  return (
    <section className="shopping-redesign">
      {/* HEADER */}
      <div className="shopping-redesign-heading">
        <div>
          <span className="shopping-eyebrow">
            SMART PURCHASING
          </span>

          <h2>Daftar Belanja Bahan Baku</h2>

          <p>
            Pantau kebutuhan pembelian bahan baku berdasarkan hasil
            forecasting dan persediaan inventaris.
          </p>
        </div>

        <div className="shopping-date-chip">
          <CalendarDays size={17} />
          <span>{formatDate(data.date)}</span>
        </div>
      </div>

      {/* RENCANA PERSIAPAN MENU */}
      <section className="shopping-preparation-section">
        <div className="shopping-preparation-heading">
          <div className="shopping-preparation-title">
            <div className="shopping-stat-icon shopping-stat-icon--green">
              <Utensils size={21} />
            </div>

            <div>
              <span className="shopping-eyebrow">
                FORECASTING INTEGRATION
              </span>

              <h3>Rencana Persiapan Menu</h3>

              <p>
                Estimasi jumlah porsi yang perlu dipersiapkan
                berdasarkan proyeksi permintaan.
              </p>
            </div>
          </div>

          {forecastingData && (
            <span className="shopping-forecast-badge">
              Proyeksi {forecastingData.periodDays} Hari
            </span>
          )}
        </div>

        {forecastingData ? (
          <>
            <div className="shopping-preparation-meta">
              <span>
                <CalendarDays size={15} />
                {forecastStartDate && forecastEndDate
                  ? `${formatForecastDate(forecastStartDate)} – ${formatForecastDate(forecastEndDate)}`
                  : 'Periode tidak tersedia'}
              </span>

              <span>
                Model: {forecastingData.modelUsed || 'Tidak tersedia'}
              </span>
            </div>

            <div className="shopping-preparation-total">
              <div>
                <span>Total estimasi persiapan</span>

                <strong>
                  {formatNumber(totalPreparationQuantity)} porsi
                </strong>

                <small>
                  Akumulasi seluruh menu selama periode proyeksi
                </small>
              </div>

              <div className="shopping-preparation-total-icon">
                <TrendingUp size={25} />
              </div>
            </div>

            {menuPreparations.length > 0 ? (
              <div className="shopping-preparation-table-wrapper">
                <table className="shopping-preparation-table">
                  <thead>
                    <tr>
                      <th>Menu</th>
                      <th className="text-right">
                        Total Prediksi
                      </th>
                      <th className="text-right">
                        Persentase
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {menuPreparations.map((menu) => {
                      const percentage =
                        totalPreparationQuantity > 0
                          ? (menu.totalQuantity /
                              totalPreparationQuantity) *
                            100
                          : 0;

                      return (
                        <tr key={menu.menuId}>
                          <td>
                            <strong>{menu.menuName}</strong>
                          </td>

                          <td className="text-right shopping-number-strong">
                            {formatNumber(menu.totalQuantity)} porsi
                          </td>

                          <td className="text-right">
                            {percentage.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="shopping-history-empty">
                <div className="shopping-history-icon">
                  <Utensils size={26} />
                </div>

                <h3>Data Proyeksi Menu Kosong</h3>

                <p>
                  Belum ada menu yang memiliki jumlah prediksi
                  selama periode ini.
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="shopping-history-empty">
            <div className="shopping-history-icon">
              <TrendingUp size={26} />
            </div>

            <h3>Data Forecasting Belum Tersedia</h3>

            <p>
              Rencana persiapan menu akan ditampilkan setelah
              data proyeksi tujuh hari berhasil dimuat.
            </p>
          </div>
        )}
      </section>

      {/* INVENTORY INTEGRATION */}
      <section className="shopping-preparation-section">
        <div className="shopping-preparation-heading">
          <div className="shopping-preparation-title">
            <div className="shopping-stat-icon shopping-stat-icon--green">
              <ShoppingBasket size={21} />
            </div>

            <div>
              <span className="shopping-eyebrow">
                INVENTORY INTEGRATION
              </span>

              <h3>Persediaan Bahan Baku</h3>

              <p>
                Data bahan dan stok aktual yang digunakan sebagai
                referensi kebutuhan belanja.
              </p>
            </div>
          </div>

          <span className="shopping-forecast-badge">
            {inventoryData.length} Jenis Bahan
          </span>
        </div>

        {inventoryData.length > 0 ? (
          <div className="shopping-preparation-table-wrapper">
            <table className="shopping-preparation-table">
              <thead>
                <tr>
                  <th>Nama Bahan</th>
                  <th>Kategori</th>
                  <th className="text-right">Stok Saat Ini</th>
                  <th className="text-right">Stok Minimum</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>

              <tbody>
                {inventoryData.map((ingredient) => (
                  <tr key={ingredient.id}>
                    <td>
                      <strong>{ingredient.name}</strong>
                    </td>

                    <td>
                      {ingredient.category.replaceAll('_', ' ')}
                    </td>

                    <td className="text-right shopping-number-strong">
                      {formatNumber(ingredient.currentStock)}{' '}
                      {ingredient.unitStock}
                    </td>

                    <td className="text-right">
                      {formatNumber(ingredient.minimumStock)}{' '}
                      {ingredient.unitStock}
                    </td>

                    <td className="text-center">
                      <span
                        className={
                          ingredient.status === 'aman'
                            ? 'shopping-status shopping-status--safe'
                            : ingredient.status === 'menipis'
                              ? 'shopping-status shopping-status--warning'
                              : 'shopping-status shopping-status--danger'
                        }
                      >
                        {ingredient.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="shopping-history-empty">
            <h3>Data Inventaris Belum Tersedia</h3>
            <p>
              Daftar bahan akan muncul setelah data Inventory berhasil dimuat.
            </p>
          </div>
        )}
      </section>

      {/* SUMMARY BAHAN BAKU */}
      <div className="shopping-redesign-summary">
        <article className="shopping-stat-card">
          <div className="shopping-stat-icon shopping-stat-icon--green">
            <ShoppingBasket size={21} />
          </div>

          <div>
            <span>Total Bahan Baku</span>
            <strong>{inventoryData.length}</strong>
            <small>Jenis bahan di inventaris</small>
          </div>
        </article>

        <article className="shopping-stat-card">
          <div className="shopping-stat-icon shopping-stat-icon--orange">
            <CheckCircle2 size={21} />
          </div>

          <div>
            <span>Sudah Dibeli</span>
            <strong>{purchasedCount}</strong>
            <small>Bahan sudah terpenuhi</small>
          </div>
        </article>

        <article className="shopping-stat-card">
          <div className="shopping-stat-icon shopping-stat-icon--blue">
            <ClipboardList size={21} />
          </div>

          <div>
            <span>Belum Dibeli</span>
            <strong>{remainingCount}</strong>
            <small>Bahan perlu dibeli</small>
          </div>
        </article>
      </div>

      {/* ESTIMASI BIAYA */}
      <div className="shopping-budget-card">
        <div className="shopping-budget-copy">
          <span>Total Estimasi Biaya Belanja</span>

          <strong>
            {formatCurrency(data.totalEstimatedCost)}
          </strong>

          <small>
            Perkiraan biaya seluruh kebutuhan pembelian
          </small>
        </div>

        <div className="shopping-budget-progress">
          <div className="shopping-progress-heading">
            <span>Progres pembelian</span>
            <strong>{Math.round(progress)}%</strong>
          </div>

          <div
            className="shopping-progress-track"
            role="progressbar"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progres pembelian bahan baku"
          >
            <span style={{ width: `${progress}%` }} />
          </div>

          <small>
            {purchasedCount} dari {items.length} bahan telah dibeli
          </small>
        </div>
      </div>

      {/* ANGGARAN */}
      <div className="shopping-budget-comparison">
        <div className="shopping-budget-input">
          <label htmlFor="shopping-budget">
            Anggaran Belanja
          </label>

          <input
            id="shopping-budget"
            type="number"
            min="0"
            step="1000"
            value={budgetInput}
            onChange={(event) =>
              setBudgetInput(event.target.value)
            }
          />
        </div>

        <div className="shopping-budget-difference">
          <span>Sisa Anggaran</span>
          <strong>{formatCurrency(underBudget)}</strong>
          <small>Anggaran masih tersedia</small>
        </div>

        <div className="shopping-budget-difference shopping-budget-difference--over">
          <span>Kelebihan Biaya</span>
          <strong>{formatCurrency(overBudget)}</strong>
          <small>Estimasi melewati anggaran</small>
        </div>
      </div>

      {errorMessage && (
        <div className="shopping-redesign-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* DAFTAR BELANJA DAN RIWAYAT */}
      <div className="shopping-list-panel">
        <div className="shopping-tabs-header">
          <div
            className="shopping-tabs"
            role="tablist"
            aria-label="Daftar belanja"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tomorrow'}
              className={
                activeTab === 'tomorrow'
                  ? 'shopping-tab shopping-tab--active'
                  : 'shopping-tab'
              }
              onClick={() => setActiveTab('tomorrow')}
            >
              Belanja Besok
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              className={
                activeTab === 'history'
                  ? 'shopping-tab shopping-tab--active'
                  : 'shopping-tab'
              }
              onClick={() => setActiveTab('history')}
            >
              Riwayat Belanja
            </button>
          </div>

          {activeTab === 'tomorrow' && (
            <div className="shopping-list-actions">
              <button
                type="button"
                className="shopping-recalculate-button"
                disabled
                title="Fitur akan tersedia setelah endpoint hitung ulang disediakan oleh backend."
              >
                <RefreshCw size={16} />
                Hitung Ulang
              </button>

              <button
                type="button"
                className="shopping-complete-button"
                onClick={() => void handleMarkAllPurchased()}
                disabled={
                  remainingCount === 0 || isMarkingAll
                }
              >
                <CheckCircle2 size={16} />

                {isMarkingAll
                  ? 'Menyimpan...'
                  : 'Tandai Selesai'}
              </button>
            </div>
          )}
        </div>

        {activeTab === 'history' ? (
          <div className="shopping-history-empty">
            <div className="shopping-history-icon">
              <ClipboardList size={28} />
            </div>

            <h3>Riwayat Belanja Belum Tersedia</h3>

            <p>
              Data riwayat pembelian akan ditampilkan setelah
              backend menyediakan endpoint riwayat belanja.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="shopping-history-empty">
            <div className="shopping-history-icon">
              <ShoppingBasket size={28} />
            </div>

            <h3>Belum Ada Daftar Belanja</h3>

            <p>
              Belum ada kebutuhan pembelian bahan baku yang tersedia.
            </p>
          </div>
        ) : (
          <div className="shopping-table-wrapper">
            <table className="shopping-table shopping-table--redesign">
              <thead>
                <tr>
                  <th>Bahan Baku</th>
                  <th className="text-right">Kebutuhan Kotor</th>
                  <th className="text-right">Stok Tersedia</th>
                  <th className="text-right">Kebutuhan Bersih</th>
                  <th className="text-right">Jumlah Pembelian</th>
                  <th className="text-right">Estimasi Biaya</th>
                  <th className="text-center">Status</th>
                  <th className="text-center">Detail</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => {
                  const isLoading = loadingItems.includes(
                    item.id,
                  );

                  return (
                    <tr key={item.id}>
                      <td className="shopping-item-name">
                        {item.ingredientName}
                      </td>

                      <td className="text-right">
                        {formatNumber(item.grossRequirement)}
                      </td>

                      <td className="text-right">
                        {formatNumber(item.remainingStock)}
                      </td>

                      <td className="text-right shopping-number-strong">
                        {formatNumber(item.netRequirement)}
                      </td>

                      <td className="text-right">
                        {formatNumber(item.purchaseQuantity)}{' '}
                        {item.purchaseUnit}
                      </td>

                      <td className="text-right shopping-cost-value">
                        {formatCurrency(item.estimatedSubtotal)}
                      </td>

                      <td className="text-center">
                        <label className="shopping-purchase-control">
                          <input
                            type="checkbox"
                            checked={item.isPurchased}
                            disabled={
                              isLoading || isMarkingAll
                            }
                            onChange={(event) =>
                              void handlePurchasedChange(
                                item.id,
                                event.target.checked,
                              )
                            }
                          />

                          <span
                            className={
                              item.isPurchased
                                ? 'purchased'
                                : 'not-purchased'
                            }
                          >
                            {isLoading
                              ? 'Menyimpan...'
                              : item.isPurchased
                                ? 'Sudah dibeli'
                                : 'Belum dibeli'}
                          </span>
                        </label>
                      </td>

                      <td className="text-center">
                        <Link
                          href={`/shopping/${encodeURIComponent(item.id)}`}
                          className="shopping-detail-link"
                        >
                          Lihat Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}