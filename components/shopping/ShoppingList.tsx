
'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShoppingBasket,
} from 'lucide-react';

import type { ShoppingListData } from '@/lib/types';
import {
  formatCurrency,
  formatNumber,
  formatDate,
} from '@/lib/utils';
import { updateShoppingItemStatus } from '@/lib/services/shopping.service';

interface ShoppingListProps {
  data: ShoppingListData;
  onSuccess?: () => void;
  previewMode?: boolean;
}

type ShoppingTab = 'tomorrow' | 'history';

export default function ShoppingList({
  data,
  onSuccess,
  previewMode = false,
}: ShoppingListProps) {
  const [itemsState, setItemsState] = useState({
    sourceItems: data.items,
    items: data.items,
  });

  // Sinkronisasi state ketika data dari parent berubah.
  // React akan melakukan render ulang sebelum menampilkan hasilnya.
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

  const purchasedCount = items.filter((item) => item.isPurchased).length;
  const remainingCount = items.length - purchasedCount;
  const progress =
    items.length > 0 ? (purchasedCount / items.length) * 100 : 0;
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
          item.id === itemId ? { ...item, isPurchased } : item,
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
          item.id === itemId ? { ...item, isPurchased } : item,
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
    const remainingItems = items.filter((item) => !item.isPurchased);

    if (remainingItems.length === 0 || isMarkingAll) {
      return;
    }

    setErrorMessage('');
    setIsMarkingAll(true);
    setLoadingItems(remainingItems.map((item) => item.id));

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

      <div className="shopping-redesign-summary">
        <article className="shopping-stat-card">
          <div className="shopping-stat-icon shopping-stat-icon--green">
            <ShoppingBasket size={21} />
          </div>
          <div>
            <span>Total Bahan Baku</span>
            <strong>{items.length}</strong>
            <small>Jenis bahan baku</small>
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

      <div className="shopping-budget-card">
        <div className="shopping-budget-copy">
          <span>Total Estimasi Biaya Belanja</span>
          <strong>{formatCurrency(data.totalEstimatedCost)}</strong>
          <small>Perkiraan biaya seluruh kebutuhan pembelian</small>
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

      <div className="shopping-budget-comparison">
        <div className="shopping-budget-input">
          <label htmlFor="shopping-budget">Anggaran Belanja</label>
          <input
            id="shopping-budget"
            type="number"
            min="0"
            step="1000"
            value={budgetInput}
            onChange={(event) => setBudgetInput(event.target.value)}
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
                disabled={remainingCount === 0 || isMarkingAll}
              >
                <CheckCircle2 size={16} />
                {isMarkingAll ? 'Menyimpan...' : 'Tandai Selesai'}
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
              Data riwayat pembelian akan ditampilkan setelah backend
              menyediakan endpoint riwayat belanja.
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
                  const isLoading = loadingItems.includes(item.id);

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
