'use client';

import { useEffect, useState } from 'react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { useSidebar } from '@/hooks/use-sidebar';
import SalesHistory from '@/components/sales/SalesHistory';
import { getSalesUploadHistory } from '@/lib/services/sales.service';
import type { SalesUploadResult } from '@/lib/types';

export default function SalesHistoryPage() {
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();
  const [history, setHistory] = useState<SalesUploadResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    getSalesUploadHistory()
      .then((items) => {
        if (active) setHistory(items);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Riwayat upload belum dapat dimuat.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Riwayat Upload Penjualan"
          description="Lihat unggahan laporan penjualan berdasarkan bulan."
          onMenuClick={toggleSidebar}
        />

        <div className="owner-dashboard-content sales-page-content">
          <section className="sales-history-card">
            <div className="sales-history-heading">
              <div>
                <h3>Riwayat Upload CSV</h3>
                <p>
                  Daftar unggahan tersimpan pada perangkat ini.
                </p>
              </div>
            </div>

            {loading ? (
              <p>Memuat riwayat upload...</p>
            ) : error ? (
              <p role="alert">{error}</p>
            ) : (
              <SalesHistory
                items={history}
                onDeleted={(deletedBatchId) =>
                  setHistory((prev) =>
                    prev.filter((item) => item.batchId !== deletedBatchId),
                  )
                }
              />
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
