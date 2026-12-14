'use client';

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { useSidebar } from '@/hooks/use-sidebar';
import SalesUploadDetail from '@/components/sales/SalesUploadDetail';
import {
  getSalesUploadDetail,
} from '@/lib/services/sales.service';
import type {
  SalesUploadDetail as SalesUploadDetailData,
  SalesUploadDetailRow,
} from '@/lib/types';

function SalesUploadDetailContent({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const router = useRouter();
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();
  const [batchId, setBatchId] = useState('');
  const [detail, setDetail] =
    useState<SalesUploadDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    params
      .then(({ batchId: id }) => {
        if (active) setBatchId(id);
        return id;
      })
      .then((id) => getSalesUploadDetail(id))
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Detail upload belum dapat dimuat.',
          );
        }

      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params]);

  const handleUpdated = useCallback(
    (updatedRow: SalesUploadDetailRow) => {
      setDetail((previous) =>
        previous
          ? {
              ...previous,
              rows: previous.rows.map((row) =>
                row.id === updatedRow.id ? updatedRow : row,
              ),
            }
          : previous,
      );
    },
    [],
  );

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Rincian Upload CSV"
          description="Periksa dan edit data penjualan yang sudah diupload."
          onBack={() => router.push('/sales')}
          onMenuClick={toggleSidebar}
        />

        <div className="owner-dashboard-content sales-page-content">
          {loading ? (
            <p>Memuat rincian upload...</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : detail ? (
            <SalesUploadDetail
              detail={detail}
              onUpdated={handleUpdated}
              onDeleted={() => router.push('/sales/history')}
            />
          ) : (
            <p>Rincian upload belum tersedia.</p>
          )}

          {!loading && !error && batchId && (
            <p className="sales-upload-detail-batch">
              Batch ID: {batchId}
            </p>
          )}

          <button
            type="button"
            className="sales-upload-detail-back"
            onClick={() => router.push('/sales')}
          >
            <ArrowLeft size={16} />
            Back
          </button>
        </div>
      </main>
    </div>
  );
}

export default function SalesUploadDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  return (
    <Suspense fallback={<p>Memuat rincian upload...</p>}>
      <SalesUploadDetailContent params={params} />
    </Suspense>
  );
}
