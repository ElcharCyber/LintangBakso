
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ShoppingCart,
  Package,
  ClipboardList,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

import { getShoppingList } from '@/lib/services/shopping.service';
import type { ShoppingListData } from '@/lib/types';

export default function SmartShoppingSection() {
  const [data, setData] = useState<ShoppingListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadShoppingList = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await getShoppingList();
      setData(result);
    } catch (err) {
      // Pertahankan data sebelumnya ketika request gagal.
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

  const itemsToBuy =
    data?.items.filter((item) => item.purchaseQuantity > 0) ?? [];

  const purchasedItems =
    itemsToBuy.filter((item) => item.isPurchased).length;

  const totalItems = itemsToBuy.length;
  const hasData = data !== null;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(value);

  const shoppingStatus = data
    ? data.isStockFallbackZero
      ? 'Stok menggunakan fallback'
      : totalItems === 0
        ? 'Tidak ada kebutuhan belanja'
        : purchasedItems === totalItems
          ? 'Semua bahan sudah dibeli'
          : `${purchasedItems} dari ${totalItems} bahan dibeli`
    : 'Belum tersedia';

  const shoppingItems = [
    {
      name: 'Total bahan perlu dibeli',
      value: loading && !hasData
        ? 'Memuat...'
        : data
          ? `${totalItems} bahan`
          : 'Belum tersedia',
    },
    {
      name: 'Estimasi biaya belanja',
      value: loading && !hasData
        ? 'Memuat...'
        : data
          ? formatCurrency(data.totalEstimatedCost)
          : 'Belum tersedia',
    },
    {
      name: 'Status daftar belanja',
      value: loading && !hasData
        ? 'Memuat...'
        : shoppingStatus,
    },
  ];

  const icons = [Package, ShoppingCart, ClipboardList];

  return (
    <section className="smart-shopping-card">
      <div className="smart-shopping-header">
        <div className="smart-shopping-heading">
          <div className="smart-shopping-icon">
            <ShoppingCart size={20} />
          </div>

          <div>
            <h2 className="smart-shopping-title">
              Smart Belanja
            </h2>
            <p className="smart-shopping-description">
              Rekomendasi pembelian bahan baku
            </p>
          </div>
        </div>

        <span className="smart-shopping-status">
          {loading
            ? hasData
              ? 'Memperbarui...'
              : 'Memuat Data'
            : error
              ? hasData
                ? 'Data Sebelumnya'
                : 'Data Tidak Tersedia'
              : data?.isStockFallbackZero
                ? 'Fallback Stok'
                : hasData
                  ? 'Data API'
                  : 'Belum Tersedia'}
        </span>
      </div>

      {loading && hasData && (
        <p className="smart-shopping-description" role="status">
          <RefreshCw size={14} className="inline-block animate-spin" />
          {' '}Memperbarui data. Data sebelumnya tetap ditampilkan.
        </p>
      )}

      <div className="smart-shopping-grid">
        {shoppingItems.map((item, index) => {
          const Icon = icons[index];

          return (
            <article
              key={item.name}
              className="smart-shopping-item"
            >
              <Icon
                size={20}
                className="smart-shopping-item-icon"
              />

              <p className="smart-shopping-item-label">
                {item.name}
              </p>

              <p className="smart-shopping-item-value">
                {item.value}
              </p>
            </article>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="smart-shopping-description">
          <p>
            <AlertCircle size={15} className="inline-block" />
            {' '}
            {hasData
              ? `Gagal memperbarui data. Menampilkan data sebelumnya. ${error}`
              : error}
          </p>

          <button
            type="button"
            onClick={() => void loadShoppingList()}
            disabled={loading}
            className="dashboard-filter-button"
            style={{ marginTop: 10 }}
          >
            <RefreshCw size={14} />
            {loading ? 'Memuat...' : 'Coba Lagi'}
          </button>
        </div>
      )}

      {!loading && !error && hasData && totalItems === 0 && (
        <p role="status" className="smart-shopping-description">
          Belum ada kebutuhan pembelian bahan baku.
        </p>
      )}

      {!loading && !error && !hasData && (
        <p role="status" className="smart-shopping-description">
          Data daftar belanja belum tersedia.
        </p>
      )}

      <div className="smart-shopping-link-section">
        <div>
          <h3 className="smart-shopping-link-title">
            Lihat Daftar Belanja
          </h3>

          <p className="smart-shopping-link-description">
            Periksa rekomendasi kebutuhan bahan baku.
          </p>
        </div>

        <Link
          href="/shopping"
          className="smart-shopping-button"
        >
          Buka Daftar <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}
