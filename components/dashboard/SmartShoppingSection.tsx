'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

import {
  getShoppingList,
  updateShoppingItemStatus,
} from '@/lib/services/shopping.service';
import type { ShoppingListData } from '@/lib/types';

function ShoppingBasketIllustration() {
  return (
    <svg
      width="72"
      height="60"
      viewBox="0 0 96 80"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="48" cy="70" rx="28" ry="5" fill="#E2E8F0" />
      <path d="M30 34 C26 22, 34 14, 42 22 C44 16, 52 18, 50 32 Z" fill="#16A34A" stroke="#0F172A" strokeWidth="1.6" />
      <rect x="52" y="16" width="12" height="20" rx="3" fill="#FDE68A" stroke="#0F172A" strokeWidth="1.6" />
      <circle cx="44" cy="29" r="6" fill="#E0483A" stroke="#0F172A" strokeWidth="1.6" />
      <path
        d="M18 34 L78 34 L71 64 C70.5 66.5 68.5 68 66 68 L30 68 C27.5 68 25.5 66.5 25 64 Z"
        fill="#ECF7F1"
        stroke="#0A6C44"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect x="14" y="30" width="68" height="7" rx="3.5" fill="#0A6C44" />
      <line x1="33" y1="42" x2="35" y2="61" stroke="#0A6C44" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="43" y1="42" x2="44" y2="61" stroke="#0A6C44" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="53" y1="42" x2="52" y2="61" stroke="#0A6C44" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="63" y1="42" x2="61" y2="61" stroke="#0A6C44" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M26 30 C32 15, 64 15, 70 30" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export default function SmartShoppingSection() {
  const [data, setData] = useState<ShoppingListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingIds, setTogglingIds] = useState<string[]>([]);

  const loadShoppingList = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await getShoppingList();
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Data daftar belanja belum dapat dimuat.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initialLoad() {
      try {
        const result = await getShoppingList();

        if (active) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Data daftar belanja belum dapat dimuat.',
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void initialLoad();

    return () => {
      active = false;
    };
  }, []);

  const handleToggleItem = async (itemId: string, nextPurchased: boolean) => {
    if (togglingIds.includes(itemId)) return;

    setError(null);
    setTogglingIds((prev) => [...prev, itemId]);

    // Optimistic update
    setData((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((it) =>
              it.id === itemId ? { ...it, isPurchased: nextPurchased } : it,
            ),
          }
        : prev,
    );

    try {
      await updateShoppingItemStatus(itemId, nextPurchased);
    } catch (err) {
      // Revert on failure
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.id === itemId ? { ...it, isPurchased: !nextPurchased } : it,
              ),
            }
          : prev,
      );
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui status checklist belanja.',
      );
    } finally {
      setTogglingIds((prev) => prev.filter((id) => id !== itemId));
    }
  };

  const itemsToBuy =
    data?.items.filter((item) => item.purchaseQuantity > 0) ?? [];
  const previewItems = itemsToBuy.slice(0, 5);
  const totalItems = itemsToBuy.length;
  const purchasedItems = itemsToBuy.filter((item) => item.isPurchased).length;
  const progressPercent =
    totalItems > 0 ? Math.round((purchasedItems / totalItems) * 100) : 0;
  const hasData = data !== null;

  const formatQty = (value: number) =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value);

  return (
    <section className="smart-shopping-card">
      <div className="smart-shopping-header">
        <div>
          <h2 className="smart-shopping-title">Smart Belanja</h2>
          <p className="smart-shopping-description">
            Checklist daftar pembelian bahan baku
          </p>
        </div>

        {hasData && totalItems > 0 && (
          <span className="smart-shopping-status">
            {progressPercent}% selesai
          </span>
        )}
      </div>

      <div className="smart-shopping-hero-body" style={{ flex: 'none' }}>
        <div className="smart-shopping-hero-copy">
          <p className="smart-shopping-hero-count">
            {loading && !hasData ? (
              'Memuat...'
            ) : hasData ? (
              <>
                <strong>{totalItems - purchasedItems}</strong>{' '}
                <span>bahan perlu dibeli</span>
              </>
            ) : (
              'Belum tersedia'
            )}
          </p>

          <p className="smart-shopping-hero-est">
            {loading && !hasData
              ? 'Menghitung progres belanja...'
              : hasData
                ? `Progres belanja ${progressPercent}% (${purchasedItems}/${totalItems} bahan)`
                : 'Data daftar belanja belum tersedia'}
          </p>
        </div>

        <ShoppingBasketIllustration />
      </div>

      {error && (
        <div role="alert" className="smart-shopping-description">
          <p>
            <AlertCircle size={14} className="inline-block" />{' '}
            {hasData ? error : error}
          </p>
          <button
            type="button"
            onClick={() => void loadShoppingList()}
            disabled={loading}
            className="dashboard-filter-button"
            style={{ marginTop: 6 }}
          >
            <RefreshCw size={13} />
            {loading ? 'Memuat...' : 'Coba Lagi'}
          </button>
        </div>
      )}

      {previewItems.length > 0 && (
        <ul
          className="smart-shopping-preview-list"
          aria-label="Daftar bahan yang perlu dibeli"
        >
          {previewItems.map((item) => {
            const isToggling = togglingIds.includes(item.id);
            return (
              <li key={item.id} className="smart-shopping-preview-item">
                <button
                  type="button"
                  className="smart-shopping-check-btn"
                  disabled={isToggling}
                  onClick={() =>
                    void handleToggleItem(item.id, !item.isPurchased)
                  }
                  aria-pressed={item.isPurchased}
                >
                  {item.isPurchased ? (
                    <CheckCircle2
                      size={16}
                      color="#0A6C44"
                      className="shrink-0"
                    />
                  ) : (
                    <Circle
                      size={16}
                      color="#94A3B8"
                      className="shrink-0"
                    />
                  )}
                  <span
                    className={`smart-shopping-preview-name ${
                      item.isPurchased ? 'smart-shopping-preview-name--done' : ''
                    }`}
                  >
                    {item.ingredientName}
                  </span>
                </button>

                <div className="smart-shopping-preview-right">
                  <span className="smart-shopping-preview-qty">
                    {formatQty(item.purchaseQuantity)} {item.purchaseUnit}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && !error && hasData && totalItems === 0 && (
        <p className="smart-shopping-description" role="status">
          Belum ada kebutuhan pembelian bahan baku saat ini.
        </p>
      )}

      <div className="smart-shopping-link-section">
        <span className="smart-shopping-link-description">
          {totalItems > 5
            ? `Menampilkan 5 dari ${totalItems} bahan`
            : 'Klik item untuk menandai selesai'}
        </span>

        <Link href="/shopping" className="menu-preparation-more-link">
          Buka Daftar <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}
