
'use client';

import { useCallback, useEffect, useState } from 'react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { useSidebar } from '@/hooks/use-sidebar';
import ShoppingList from '@/components/shopping/ShoppingList';

import type {
  ShoppingListData,
  ForecastingData,
  InventoryItem,
} from '@/lib/types';

import { getShoppingListWithMeta } from '@/lib/services/shopping.service';
import { getOperationalForecasting } from '@/lib/services/forecasting.service';
import { getInventory } from '@/lib/services/inventory.service';

import { shoppingPreviewList } from '@/lib/mocks/shopping-preview';

import type { ApiResponseMeta } from '@/lib/api';

const isPreviewMode =
  process.env.NEXT_PUBLIC_SHOPPING_PREVIEW === 'true';

export default function ShoppingPage() {
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();

  const [shoppingData, setShoppingData] =
    useState<ShoppingListData | null>(null);

  const [forecastingData, setForecastingData] =
    useState<ForecastingData | null>(null);

  const [inventoryData, setInventoryData] =
    useState<InventoryItem[]>([]);

  const [meta, setMeta] =
    useState<ApiResponseMeta | undefined>();

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [forecastError, setForecastError] = useState('');
  const [inventoryError, setInventoryError] = useState('');

  const loadShoppingList = useCallback(async () => {
    setErrorMessage('');
    setForecastError('');
    setInventoryError('');

    if (isPreviewMode) {
      setShoppingData(shoppingPreviewList);
      setMeta(undefined);
    }

    try {
      const shoppingRequest = isPreviewMode
        ? Promise.resolve(null)
        : getShoppingListWithMeta();

      const [shoppingResult, forecastResult, inventoryResult] =
        await Promise.allSettled([
          shoppingRequest,
          getOperationalForecasting(7),
          getInventory(),
        ]);

      // Daftar belanja
      if (
        shoppingResult.status === 'fulfilled' &&
        shoppingResult.value !== null
      ) {
        setShoppingData(shoppingResult.value.data);
        setMeta(shoppingResult.value.meta);
      } else if (shoppingResult.status === 'rejected') {
        setErrorMessage(
          shoppingResult.reason instanceof Error
            ? shoppingResult.reason.message
            : 'Gagal memuat data belanja.',
        );
      }

      // Forecasting 7 hari
      if (forecastResult.status === 'fulfilled') {
        setForecastingData(forecastResult.value);
      } else {
        setForecastingData(null);
        setForecastError(
          forecastResult.reason instanceof Error
            ? forecastResult.reason.message
            : 'Gagal mengambil data forecasting.',
        );
      }

      // Inventory bahan dan stok
      if (inventoryResult.status === 'fulfilled') {
        setInventoryData(inventoryResult.value);
      } else {
        setInventoryData([]);
        setInventoryError(
          inventoryResult.reason instanceof Error
            ? inventoryResult.reason.message
            : 'Gagal mengambil data inventaris.',
        );
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat mengambil data.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadShoppingList();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadShoppingList]);

  return (
    <div className="owner-dashboard shopping-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Smart Belanja"
          description="Kelola kebutuhan pembelian bahan baku Bakso Lintang"
          onMenuClick={toggleSidebar}
        />

        <div className="owner-dashboard-content shopping-page">
          {shoppingData && errorMessage && (
            <div className="shopping-error" role="alert">
              <p>
                Gagal memperbarui daftar belanja.
                Data sebelumnya tetap ditampilkan.
                Detail: {errorMessage}
              </p>
            </div>
          )}

          {isPreviewMode && (
            <div className="shopping-preview-notice">
              Mode Preview Aktif — data daftar belanja
              merupakan data simulasi, bukan data aktual.
            </div>
          )}

          {isLoading && !shoppingData ? (
            <div className="shopping-feedback">
              Memuat daftar belanja...
            </div>
          ) : errorMessage && !shoppingData ? (
            <div className="shopping-error" role="alert">
              <p>{errorMessage}</p>

              <button
                type="button"
                onClick={() => void loadShoppingList()}
              >
                Coba Lagi
              </button>
            </div>
          ) : shoppingData ? (
            <>
              {meta?.isFallback && (
                <div className="shopping-warning" role="status">
                  <p className="shopping-warning-title">
                    Data fallback sedang digunakan.
                  </p>

                  <p>
                    {meta.fallbackReason ||
                      'Data daftar belanja berasal dari sumber fallback API.'}
                  </p>
                </div>
              )}

              {shoppingData.isStockFallbackZero && (
                <div className="shopping-warning">
                  <p className="shopping-warning-title">
                    Perhatian: Data stok menggunakan fallback nol.
                  </p>

                  <p>
                    Periksa kembali stok inventaris sebelum melakukan
                    pembelian bahan baku.
                  </p>
                </div>
              )}

              {forecastError && (
                <div className="shopping-warning" role="status">
                  <p className="shopping-warning-title">
                    Data proyeksi belum tersedia.</p>
                  <p>{forecastError}</p>
                </div>
              )}

              {inventoryError && (
                <div className="shopping-warning" role="status">
                  <p className="shopping-warning-title">
                    Data inventaris belum tersedia.
                  </p>
                  <p>{inventoryError}</p>
                </div>
              )}

              <ShoppingList
                data={shoppingData}
                forecastingData={forecastingData}
                inventoryData={inventoryData}
                previewMode={isPreviewMode}
                onSuccess={() => void loadShoppingList()}
              />
            </>
          ) : (
            <div className="shopping-feedback">
              Data daftar belanja belum tersedia.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
