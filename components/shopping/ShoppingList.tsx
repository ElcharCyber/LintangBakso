'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  ShoppingBasket,
  Utensils,
} from 'lucide-react';

import type {
  ShoppingListData,
  ForecastingData,
  InventoryItem,
} from '@/lib/types';

import {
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
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [showPrepRef, setShowPrepRef] = useState(false);
  const [showInventoryRef, setShowInventoryRef] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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

  const filteredShoppingItems = items.filter((item) => {
    if (statusFilter === 'pending') return !item.isPurchased;
    if (statusFilter === 'done') return item.isPurchased;
    return true;
  });

  return (
    <section className="shopping-redesign">
      {/* TOP BAR: TANGGAL & PERIODE PROYEKSI */}
      <div className="shopping-topbar">
        <div className="shopping-topbar-chips">
          <span className="shopping-date-chip">
            <CalendarDays size={15} />
            <span>Belanja: {formatDate(data.date)}</span>
          </span>

          {forecastStartDate && forecastEndDate && (
            <span className="shopping-meta-chip">
              <Utensils size={14} />
              <span>
                Basis proyeksi: {formatForecastDate(forecastStartDate)} –{' '}
                {formatForecastDate(forecastEndDate)}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* 1. RINGKASAN UTAMA: PROGRES PERSENTASE & STATUS BELANJA */}
      <div className="shopping-overview-grid shopping-overview-grid--three">
        <article className="shopping-kpi-card shopping-kpi-card--highlight">
          <div className="shopping-kpi-top">
            <span>Progres Belanja</span>
            <div className="shopping-kpi-icon">
              <ShoppingBasket size={17} />
            </div>
          </div>
          <strong>{Math.round(progress)}%</strong>
          <div className="shopping-kpi-progress">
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
              {purchasedCount} dari {items.length} bahan terpenuhi
            </small>
          </div>
        </article>

        <article className="shopping-kpi-card">
          <div className="shopping-kpi-top">
            <span>Belum Dibeli</span>
            <div className="shopping-kpi-icon shopping-kpi-icon--orange">
              <ClipboardList size={17} />
            </div>
          </div>
          <strong>{remainingCount} bahan</strong>
          <small>Perlu segera dibeli sesuai stok</small>
        </article>

        <article className="shopping-kpi-card">
          <div className="shopping-kpi-top">
            <span>Sudah Dibeli</span>
            <div className="shopping-kpi-icon shopping-kpi-icon--green">
              <CheckCircle2 size={17} />
            </div>
          </div>
          <strong>{purchasedCount} bahan</strong>
          <small>Dari total {items.length} item belanja</small>
        </article>
      </div>

      {errorMessage && (
        <div className="shopping-redesign-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* 2. FOKUS UTAMA: DAFTAR BELANJA BAHAN BAKU */}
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
              Belanja Besok ({items.length})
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
              <div className="shopping-status-filter" role="group" aria-label="Filter status pembelian">
                <button
                  type="button"
                  className={
                    statusFilter === 'all'
                      ? 'shopping-filter-pill shopping-filter-pill--active'
                      : 'shopping-filter-pill'
                  }
                  onClick={() => setStatusFilter('all')}
                >
                  Semua
                </button>
                <button
                  type="button"
                  className={
                    statusFilter === 'pending'
                      ? 'shopping-filter-pill shopping-filter-pill--active'
                      : 'shopping-filter-pill'
                  }
                  onClick={() => setStatusFilter('pending')}
                >
                  Belum ({remainingCount})
                </button>
                <button
                  type="button"
                  className={
                    statusFilter === 'done'
                      ? 'shopping-filter-pill shopping-filter-pill--active'
                      : 'shopping-filter-pill'
                  }
                  onClick={() => setStatusFilter('done')}
                >
                  Selesai ({purchasedCount})
                </button>
              </div>

              <button
                type="button"
                className="shopping-complete-button"
                onClick={() => void handleMarkAllPurchased()}
                disabled={remainingCount === 0 || isMarkingAll}
              >
                <CheckCircle2 size={16} />
                {isMarkingAll ? 'Menyimpan...' : 'Tandai Semua Selesai'}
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
        ) : filteredShoppingItems.length === 0 ? (
          <div className="shopping-history-empty">
            <div className="shopping-history-icon">
              <ShoppingBasket size={28} />
            </div>

            <h3>
              {items.length === 0
                ? 'Belum Ada Daftar Belanja'
                : 'Tidak Ada Item pada Filter Ini'}
            </h3>

            <p>
              {items.length === 0
                ? 'Belum ada kebutuhan pembelian bahan baku yang tersedia.'
                : 'Coba pilih filter status lain untuk melihat seluruh daftar belanja.'}
            </p>
          </div>
        ) : (
          <div className="shopping-table-wrapper">
            <table className="shopping-table shopping-table--redesign">
              <thead>
                <tr>
                  <th>Bahan Baku</th>
                  <th className="text-right">Kebutuhan</th>
                  <th className="text-right">Stok Saat Ini</th>
                  <th className="text-right">Perlu Beli</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>

              <tbody>
                {filteredShoppingItems.map((item) => {
                  const isLoading = loadingItems.includes(item.id);

                  return (
                    <tr
                      key={item.id}
                      className={
                        item.isPurchased ? 'shopping-row--purchased' : ''
                      }
                    >
                      <td className="shopping-item-name">
                        {item.ingredientName}
                      </td>

                      <td className="text-right">
                        {formatNumber(item.grossRequirement)}
                      </td>

                      <td className="text-right">
                        {formatNumber(item.remainingStock)}
                      </td>

                      <td className="text-right">
                        <span className="shopping-qty-badge">
                          {formatNumber(item.purchaseQuantity)}{' '}
                          {item.purchaseUnit}
                        </span>
                      </td>

                      <td className="text-center">
                        <label className="shopping-purchase-control">
                          <input
                            type="checkbox"
                            checked={item.isPurchased}
                            disabled={isLoading || isMarkingAll}
                            onChange={(event) =>
                              void handlePurchasedChange(
                                item.id,
                                event.target.checked,
                              )
                            }
                          />

                          <span
                            className={
                              item.isPurchased ? 'purchased' : 'not-purchased'
                            }
                          >
                            {isLoading
                              ? 'Menyimpan...'
                              : item.isPurchased
                                ? 'Selesai'
                                : 'Belum'}
                          </span>
                        </label>
                      </td>

                      <td className="text-right">
                        <Link
                          href={`/shopping/${encodeURIComponent(item.id)}`}
                          className="forecast-detail-link"
                        >
                          Detail
                          <ChevronRight size={14} />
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

      {/* 3. REFERENSI PERHITUNGAN (COLLAPSIBLE AGAR HALAMAN TETAP BERSIH) */}
      <div className="shopping-reference-grid">
        <section className="shopping-ref-card">
          <button
            type="button"
            className="shopping-ref-toggle"
            onClick={() => setShowPrepRef((prev) => !prev)}
            aria-expanded={showPrepRef}
          >
            <div className="shopping-ref-toggle-left">
              <div className="shopping-kpi-icon shopping-kpi-icon--green">
                <Utensils size={17} />
              </div>
              <div>
                <h3>Rencana Persiapan Menu</h3>
                <p>
                  {menuPreparations.length} menu ·{' '}
                  {formatNumber(totalPreparationQuantity)} porsi terproyeksi
                </p>
              </div>
            </div>
            <ChevronDown
              size={18}
              className={
                showPrepRef
                  ? 'shopping-ref-chevron shopping-ref-chevron--open'
                  : 'shopping-ref-chevron'
              }
            />
          </button>

          {showPrepRef && (
            <div className="shopping-ref-body">
              {menuPreparations.length > 0 ? (
                <div className="shopping-preparation-table-wrapper">
                  <table className="shopping-preparation-table">
                    <thead>
                      <tr>
                        <th>Menu</th>
                        <th className="text-right">Total Prediksi</th>
                        <th className="text-right">Porsi %</th>
                      </tr>
                    </thead>

                    <tbody>
                      {menuPreparations.map((menu) => {
                        const percentage =
                          totalPreparationQuantity > 0
                            ? (menu.totalQuantity / totalPreparationQuantity) *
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
                <p className="shopping-ref-empty">
                  Data proyeksi menu belum tersedia.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="shopping-ref-card">
          <button
            type="button"
            className="shopping-ref-toggle"
            onClick={() => setShowInventoryRef((prev) => !prev)}
            aria-expanded={showInventoryRef}
          >
            <div className="shopping-ref-toggle-left">
              <div className="shopping-kpi-icon shopping-kpi-icon--teal">
                <ShoppingBasket size={17} />
              </div>
              <div>
                <h3>Referensi Persediaan Bahan Baku</h3>
                <p>{inventoryData.length} jenis bahan di inventaris saat ini</p>
              </div>
            </div>
            <ChevronDown
              size={18}
              className={
                showInventoryRef
                  ? 'shopping-ref-chevron shopping-ref-chevron--open'
                  : 'shopping-ref-chevron'
              }
            />
          </button>

          {showInventoryRef && (
            <div className="shopping-ref-body">
              {inventoryData.length > 0 ? (
                <div className="shopping-preparation-table-wrapper">
                  <table className="shopping-preparation-table">
                    <thead>
                      <tr>
                        <th>Nama Bahan</th>
                        <th className="text-right">Stok Saat Ini</th>
                        <th className="text-right">Minimum</th>
                        <th className="text-center">Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {inventoryData.map((ingredient) => (
                        <tr key={ingredient.id}>
                          <td>
                            <strong>{ingredient.name}</strong>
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
                <p className="shopping-ref-empty">
                  Data inventaris belum tersedia.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}