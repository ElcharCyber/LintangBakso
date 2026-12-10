
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ShoppingCart,
  Package,
  ClipboardList,
} from 'lucide-react';

import { getShoppingList } from '@/lib/services/shopping.service';
import type { ShoppingListData } from '@/lib/types';

interface SmartShoppingSectionProps {
  refreshKey?: number;
  overrideData?: ShoppingListData | null;
}

export default function SmartShoppingSection({
  refreshKey = 0,
  overrideData = null,
}: SmartShoppingSectionProps) {
  const [data, setData] = useState<ShoppingListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadShoppingList() {
      try {
        setLoading(true);
        setError(null);

        const result = await getShoppingList();

        if (active) {
          if (result.items.length === 0 && overrideData) {
            setData(overrideData);
          } else {
            setData(result);
          }
        }
      } catch (err) {
        if (active) {
          if (overrideData) {
            setData(overrideData);
            setError(null);
          } else {
            setData(null);
            setError(
              err instanceof Error
                ? err.message
                : 'Data daftar belanja belum dapat dimuat.',
            );
          }
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadShoppingList();

    return () => {
      active = false;
    };
  }, [refreshKey, overrideData]);

  const itemsToBuy =
    data?.items.filter((item) => item.purchaseQuantity > 0) ?? [];

  const purchasedItems =
    itemsToBuy.filter((item) => item.isPurchased).length;

  const totalItems = itemsToBuy.length;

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
      value: loading
        ? 'Memuat...'
        : data
          ? `${totalItems} bahan`
          : 'Belum tersedia',
    },
    {
      name: 'Estimasi biaya belanja',
      value: loading
        ? 'Memuat...'
        : data
          ? formatCurrency(data.totalEstimatedCost)
          : 'Belum tersedia',
    },
    {
      name: 'Status daftar belanja',
      value: loading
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
            ? 'Memuat Data'
            : error
              ? 'Data Tidak Tersedia'
              : data?.isStockFallbackZero
                ? 'Fallback Stok'
                : 'Data API'}
        </span>
      </div>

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
        <p role="status" className="smart-shopping-description">
          {error}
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
