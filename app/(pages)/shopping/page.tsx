
'use client';

import { useCallback, useEffect, useState } from 'react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import ShoppingList from '@/components/shopping/ShoppingList';

import type { ShoppingListData } from '@/lib/types';
import { getShoppingListWithMeta } from '@/lib/services/shopping.service';
import { shoppingPreviewList } from '@/lib/mocks/shopping-preview';
import type { ApiResponseMeta } from '@/lib/api';

const isPreviewMode =
  process.env.NEXT_PUBLIC_SHOPPING_PREVIEW === 'true';

export default function ShoppingPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [shoppingData, setShoppingData] =
    useState<ShoppingListData | null>(null);
  const [meta, setMeta] = useState<ApiResponseMeta | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadShoppingList = useCallback(async () => {
    if (isPreviewMode) {
      setShoppingData(shoppingPreviewList);
      setMeta(undefined);
      setErrorMessage('');
      setIsLoading(false);
      return;
    }

    // Pertahankan tampilan data lama saat refresh.
    setErrorMessage('');

    try {
      const response = await getShoppingListWithMeta();

      setShoppingData(response.data);
      setMeta(response.meta);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil daftar belanja.',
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
          onMenuClick={() =>
            setSidebarOpen((previous) => !previous)
          }
        />

        <div className="owner-dashboard-content shopping-page">
          {shoppingData && errorMessage && (<div className="shopping-error" role="alert"><p>Gagal memperbarui daftar belanja. Data sebelumnya tetap ditampilkan. Detail: {errorMessage}</p></div>)}

          {isPreviewMode && (
            <div className="shopping-preview-notice">
              Mode Preview Aktif â€” data yang ditampilkan merupakan
              data simulasi, bukan data aktual.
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

              <ShoppingList
                data={shoppingData}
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



