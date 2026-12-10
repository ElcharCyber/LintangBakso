'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  ClipboardCheck,
  ShoppingBasket,
  ShoppingCart,
} from 'lucide-react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import StatCard from '@/components/shared/StatCard';
import SmartShoppingSection from '@/components/dashboard/SmartShoppingSection';

import { useInventory, isUpdatedToday } from '@/hooks/use-inventory';
import { getShoppingListWithMeta } from '@/lib/services/shopping.service';
import { getForecastingWithMeta } from '@/lib/services/forecasting.service';
import { getMarketTrends } from '@/lib/services/trends.service';

import AIExecutiveSummary from '@/components/dashboard/AIExecutiveSummary';
import MenuPreparationTable from '@/components/dashboard/MenuPreparationTable';

import type {
  ExecutiveSummary,
  ForecastingData,
  InventoryItem,
  ShoppingListData,
  User,
} from '@/lib/types';

interface StaffDashboardProps {
  user: User;
  /** Data contoh untuk mode preview (hanya development). */
  preview?: {
    inventory: InventoryItem[];
    shopping: ShoppingListData;
  };
}

const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const amountFormat = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 2,
});

const STATUS_LABEL: Record<InventoryItem['status'], string> = {
  habis: 'Habis',
  menipis: 'Menipis',
  aman: 'Aman',
};

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function ProgressRing({ done, total }: { done: number; total: number }) {
  const ratio = total > 0 ? done / total : 0;

  return (
    <div
      className="staff-ring"
      role="img"
      aria-label={`${done} dari ${total} bahan sudah diisi hari ini`}
    >
      <svg viewBox="0 0 120 120" width="150" height="150" aria-hidden="true">
        <circle className="staff-ring-track" cx="60" cy="60" r={RING_RADIUS} />
        <circle
          className="staff-ring-value"
          cx="60"
          cy="60"
          r={RING_RADIUS}
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - ratio)}
          transform="rotate(-90 60 60)"
        />
      </svg>

      <span className="staff-ring-percent">{Math.round(ratio * 100)}%</span>
    </div>
  );
}

export default function StaffDashboard({
  user,
  preview,
}: StaffDashboardProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const { items, loading, error, saving, reload, saveStock } = useInventory(preview?.inventory);

  // Daftar belanja (untuk kartu ringkasan)
  const [shopping, setShopping] = useState<ShoppingListData | null>(
    preview?.shopping ?? null,
  );
  const [shoppingError, setShoppingError] = useState<string | null>(null);

  // Form input stok
  const [selectedId, setSelectedId] = useState('');
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState('');
  const [formInfo, setFormInfo] = useState('');

  const [forecastData, setForecastData] = useState<ForecastingData | null>(null);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [forecastError, setForecastError] = useState<string | null>(null);

  const [executiveSummary, setExecutiveSummary] =
    useState<ExecutiveSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchForecasting() {
      try {
        setForecastLoading(true);
        setForecastError(null);
        const result = await getForecastingWithMeta(7);
        if (cancelled) return;
        setForecastData(result.data);
      } catch (err) {
        if (cancelled) return;
        setForecastError(
          err instanceof Error ? err.message : 'Gagal mengambil data forecasting.',
        );
      } finally {
        if (!cancelled) setForecastLoading(false);
      }
    }

    void fetchForecasting();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchExecutiveSummary() {
      try {
        setSummaryLoading(true);
        setSummaryError(null);
        const result = await getMarketTrends();
        if (cancelled) return;
        setExecutiveSummary(result.data.executiveSummary ?? null);
      } catch (err) {
        if (cancelled) return;
        setSummaryError(
          err instanceof Error ? err.message : 'Gagal mengambil AI Summary.',
        );
      } finally {
        if (!cancelled) setSummaryLoading(false);
      }
    }

    void fetchExecutiveSummary();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (preview) return;

    let cancelled = false;

    async function fetchShopping() {
      try {
        const result = await getShoppingListWithMeta();
        if (cancelled) return;

        setShopping(result.data);
        setShoppingError(null);
      } catch (err) {
        if (cancelled) return;

        setShoppingError(
          err instanceof Error
            ? err.message
            : 'Gagal mengambil daftar belanja.',
        );
      }
    }

    void fetchShopping();

    return () => {
      cancelled = true;
    };
  }, [preview]);

  const selectedItem = items.find((item) => item.id === selectedId) ?? null;

  const criticalItems = useMemo(() => {
    const order = { habis: 0, menipis: 1, aman: 2 } as const;

    return items
      .filter((item) => item.status !== 'aman')
      .sort((a, b) => order[a.status] - order[b.status]);
  }, [items]);

  const emptyCount = criticalItems.filter((i) => i.status === 'habis').length;
  const lowCount = criticalItems.length - emptyCount;
  const filledToday = items.filter((i) => isUpdatedToday(i.lastUpdated)).length;

  const unpurchasedCount = shopping
    ? shopping.items.filter((item) => !item.isPurchased).length
    : 0;

  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'full',
  }).format(new Date());

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    setFormInfo('');

    if (!selectedItem) {
      setFormError('Pilih bahan terlebih dahulu.');
      return;
    }

    const value = Number(amount.replace(',', '.'));

    if (amount.trim() === '' || !Number.isFinite(value) || value < 0) {
      setFormError('Masukkan jumlah stok yang valid (0 atau lebih).');
      return;
    }

    try {
      await saveStock(selectedItem.id, value);

      setFormInfo(
        `Stok ${selectedItem.name} tersimpan: ${amountFormat.format(value)} ${selectedItem.unitStock}.`,
      );
      setAmount('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Stok gagal disimpan.',
      );
    }
  }

  return (
    <div className="owner-dashboard staff-theme">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Ringkasan Stok"
          description="Pantau dan isi stok bahan hari ini."
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
          user={user}
        />

        <div className="owner-dashboard-content">
          <p className="staff-dashboard-date">{todayLabel}</p>

          <div className="owner-dashboard-grid owner-dashboard-grid--two">
            <AIExecutiveSummary
            data={executiveSummary}
            loading={summaryLoading}
            error={summaryError}
          />
            <MenuPreparationTable
            data={forecastData}
            loading={forecastLoading}
            error={forecastError}
          />
          </div>

          {error && (
            <div className="dashboard-api-error" role="alert">
              <p>Data stok belum dapat dimuat.</p>
              <p>{error}</p>

              <button type="button" onClick={reload} disabled={loading}>
                {loading ? 'Memuat...' : 'Coba Lagi'}
              </button>
            </div>
          )}

          <div className="staff-dashboard-stats">
            <StatCard
              title="Stok Kritis"
              value={loading ? 'ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : `${criticalItems.length} Bahan`}
              description={
                loading ? undefined : `${emptyCount} habis, ${lowCount} menipis`
              }
              icon={<AlertTriangle size={22} />}
            />

            <StatCard
              title="Stok Terisi Hari Ini"
              value={loading ? 'ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : `${filledToday} dari ${items.length}`}
              description="Bahan yang sudah dicatat"
              icon={<ClipboardCheck size={22} />}
            />

            <StatCard
              title="Estimasi Belanja"
              value={shopping ? currency.format(shopping.totalEstimatedCost) : 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“'}
              description={
                shopping ? `Untuk ${shopping.items.length} item` : undefined
              }
              icon={<ShoppingBasket size={22} />}
            />

            <StatCard
              title="Belum Dibeli"
              value={shopping ? `${unpurchasedCount} Item` : 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“'}
              description={
                shopping ? `Dari ${shopping.items.length} item` : undefined
              }
              icon={<ShoppingCart size={22} />}
            />
          </div>

          {shoppingError && (
            <p className="staff-form-error" role="alert">
              Daftar belanja belum dapat dimuat: {shoppingError}
            </p>
          )}

          {shopping?.isStockFallbackZero && (
            <p className="staff-form-info">
              Estimasi belanja dihitung tanpa data stok hari ini. Isi stok
              bahan agar kebutuhan belanja lebih akurat.
            </p>
          )}

          <div className="owner-dashboard-grid owner-dashboard-grid--two">
            <section className="staff-dashboard-card">
              <h2>Status Pengisian Stok Hari Ini</h2>

              <div className="staff-stock-layout">
                <form
                  className="staff-stock-form"
                  onSubmit={handleSubmit}
                  noValidate
                >
                  <label className="staff-form-field">
                    <span>Nama Bahan</span>
                    <select
                      className="staff-form-input"
                      value={selectedId}
                      onChange={(e) => {
                        setSelectedId(e.target.value);
                        setFormError('');
                        setFormInfo('');
                      }}
                      disabled={loading || items.length === 0}
                    >
                      <option value="">Pilih bahanÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  {selectedItem && (
                    <p className="staff-form-hint">
                      Stok tercatat: {amountFormat.format(selectedItem.currentStock)}{' '}
                      {selectedItem.unitStock} (minimum{' '}
                      {amountFormat.format(selectedItem.minimumStock)})
                    </p>
                  )}

                  <label className="staff-form-field">
                    <span>
                      Jumlah{selectedItem ? ` (${selectedItem.unitStock})` : ''}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="staff-form-input"
                      placeholder="Masukkan jumlahÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      autoComplete="off"
                    />
                  </label>

                  {formError && (
                    <p className="staff-form-error" role="alert">
                      {formError}
                    </p>
                  )}

                  {formInfo && (
                    <p className="staff-form-info" role="status">
                      {formInfo}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="profile-button-primary"
                    disabled={saving || loading}
                  >
                    {saving ? 'MenyimpanÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : 'Simpan Data'}
                  </button>
                </form>

                <div className="staff-ring-wrap">
                  <ProgressRing done={filledToday} total={items.length} />
                  <strong>
                    {filledToday} dari {items.length} terisi
                  </strong>
                </div>
              </div>
            </section>

            <SmartShoppingSection />
          </div>

          <section className="staff-dashboard-card">
            <h2>Bahan yang Perlu Diperhatikan</h2>

            {loading ? (
              <p className="staff-form-hint">Memuat data stokÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</p>
            ) : criticalItems.length === 0 ? (
              <p className="staff-form-hint">
                Semua bahan berstatus aman.
              </p>
            ) : (
              <ul className="staff-alert-list">
                {criticalItems.map((item) => (
                  <li className="staff-alert-item" key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <span>
                        Stok {amountFormat.format(item.currentStock)}{' '}
                        {item.unitStock} Ãƒâ€šÃ‚Â· minimum{' '}
                        {amountFormat.format(item.minimumStock)}
                      </span>
                    </div>

                    <span
                      className={`staff-status-badge staff-status-badge--${item.status}`}
                    >
                      {STATUS_LABEL[item.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}