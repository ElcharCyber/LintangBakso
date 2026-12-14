'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Clock3,
  FileSpreadsheet,
  Trash2,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';

import type { SalesUploadResult } from '@/lib/types';

type SalesHistoryProps = {
  items: SalesUploadResult[];
  onDeleted?: (batchId: string) => void;
};

export default function SalesHistory({
  items,
  onDeleted,
}: SalesHistoryProps) {
  const [confirmBatch, setConfirmBatch] = useState<SalesUploadResult | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleConfirmDelete = async () => {
    if (!confirmBatch || deleting) return;

    setDeleting(true);
    setDeleteError('');

    try {
      const response = await fetch(
        `/api/sales/batches/${encodeURIComponent(confirmBatch.batchId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || 'Gagal menghapus dokumen.');
      }

      const deletedId = confirmBatch.batchId;
      setConfirmBatch(null);
      onDeleted?.(deletedId);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Gagal menghapus dokumen.',
      );
    } finally {
      setDeleting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="sales-history-empty">
        <Clock3 size={30} />
        <p>Belum ada riwayat unggahan penjualan.</p>
      </div>
    );
  }

  return (
    <>
      <div className="sales-history-list">
        {items.map((item) => {
          const status =
            item.processedRows === 0
              ? 'Gagal'
              : item.errorRows > 0
                ? 'Sebagian Bermasalah'
                : 'Berhasil';

          const StatusIcon =
            item.processedRows === 0
              ? XCircle
              : item.errorRows > 0
                ? AlertCircle
                : CheckCircle2;

          return (
            <div key={item.batchId} className="sales-history-row">
              <Link
                href={`/sales/history/${item.batchId}`}
                className="sales-history-item"
              >
                <div className="sales-history-file-icon">
                  <FileSpreadsheet size={22} />
                </div>

                <div className="sales-history-info">
                  <p className="sales-history-name">{item.fileName}</p>

                  <p className="sales-history-meta">
                    {item.format.toUpperCase()} · {item.processedRows} baris
                    diproses · {item.errorRows} baris bermasalah
                  </p>

                  <p className="sales-history-date">
                    {new Date(item.uploadedAt).toLocaleString('id-ID')}
                  </p>
                </div>

                <div className="sales-history-status">
                  <StatusIcon size={17} />
                  {status}
                </div>
              </Link>

              <button
                type="button"
                className="danger-icon-button"
                aria-label={`Hapus ${item.fileName}`}
                title="Hapus permanen dokumen"
                onClick={() => {
                  setDeleteError('');
                  setConfirmBatch(item);
                }}
              >
                <Trash2 size={16} />
                <span>Hapus</span>
              </button>
            </div>
          );
        })}
      </div>

      {confirmBatch && (
        <div
          className="profile-dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-batch-title"
          onClick={() => {
            if (!deleting) setConfirmBatch(null);
          }}
        >
          <div
            className="profile-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-batch-title">Konfirmasi Hapus Dokumen</h3>
            <p>
              Apakah Anda yakin ingin menghapus{' '}
              <strong>{confirmBatch.fileName}</strong>? Dokumen ini beserta
              seluruh data transaksinya akan dihapus secara permanen.
            </p>
            {deleteError && (
              <p className="inventory-message error">{deleteError}</p>
            )}
            <div className="confirm-dialog-actions">
              <button
                type="button"
                className="forecast-secondary-button"
                disabled={deleting}
                onClick={() => setConfirmBatch(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="danger-solid-button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
              >
                <Trash2 size={15} />
                {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
