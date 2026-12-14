'use client';

import { useMemo, useState } from 'react';
import { Save, Trash2 } from 'lucide-react';

import {
  updateSalesUploadRow,
} from '@/lib/services/sales.service';
import type {
  SalesUploadDetail,
  SalesUploadDetailRow,
} from '@/lib/types';
import { MENU_CATEGORIES } from '@/lib/constants';
import { getMenuCategory } from '@/lib/menu-categories';

interface SalesUploadDetailProps {
  detail: SalesUploadDetail;
  onUpdated: (row: SalesUploadDetailRow) => void;
  onDeleted?: () => void;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

export default function SalesUploadDetail({
  detail,
  onUpdated,
  onDeleted,
}: SalesUploadDetailProps) {
  const [draftRows, setDraftRows] = useState<
    Record<string, SalesUploadDetailRow>
  >({});
  const [savingRowId, setSavingRowId] = useState('');
  const [message, setMessage] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function handleConfirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const response = await fetch(
        `/api/sales/batches/${encodeURIComponent(detail.batch.batchId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || 'Gagal menghapus dokumen.');
      }
      setShowDeleteConfirm(false);
      onDeleted?.();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Gagal menghapus dokumen.',
      );
    } finally {
      setDeleting(false);
    }
  }

  const rows = useMemo(
    () =>
      detail.rows.map((row) => draftRows[row.id] ?? row),
    [detail.rows, draftRows],
  );

  function updateDraft(
    rowId: string,
    field: keyof SalesUploadDetailRow,
    value: string | number,
  ) {
    const original = detail.rows.find((row) => row.id === rowId);

    if (!original) return;

    setDraftRows((previous) => ({
      ...previous,
      [rowId]: {
        ...(previous[rowId] ?? original),
        [field]: value,
      },
    }));
  }

  async function saveRow(row: SalesUploadDetailRow) {
    setSavingRowId(row.id);
    setMessage('');

    try {
      const updated = await updateSalesUploadRow(
        detail.batch.batchId,
        row.id,
        {
          saleDate: row.saleDate,
          quantity: row.quantity,
          revenue: row.revenue,
          status: row.status,
          refundReason: row.refundReason,
        },
      );

      onUpdated(updated);
      setDraftRows((previous) => {
        const next = { ...previous };
        delete next[row.id];
        return next;
      });
      setMessage(`Baris ${row.menuName} berhasil diperbarui.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Perubahan baris gagal disimpan.',
      );
    } finally {
      setSavingRowId('');
    }
  }

  return (
    <section className="sales-upload-detail-card">
      <div className="sales-upload-detail-header">
        <div>
          <h2>{detail.batch.fileName}</h2>
          <p>
            {detail.batch.processedRows} baris diproses ·{' '}
            {detail.batch.errorRows} baris bermasalah
          </p>
        </div>

        <div className="sales-upload-detail-actions">
          <span className="dashboard-badge">Dapat Diedit</span>
          <button
            type="button"
            className="danger-icon-button"
            onClick={() => {
              setDeleteError('');
              setShowDeleteConfirm(true);
            }}
          >
            <Trash2 size={15} />
            <span>Hapus Dokumen</span>
          </button>
        </div>
      </div>

      {showDeleteConfirm && (
        <div
          className="profile-dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-detail-title"
          onClick={() => {
            if (!deleting) setShowDeleteConfirm(false);
          }}
        >
          <div
            className="profile-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-detail-title">Konfirmasi Hapus Dokumen</h3>
            <p>
              Apakah Anda yakin ingin menghapus{' '}
              <strong>{detail.batch.fileName}</strong>? Dokumen ini beserta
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
                onClick={() => setShowDeleteConfirm(false)}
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

      {message && (
        <p className="sales-upload-detail-message" role="status">
          {message}
        </p>
      )}

      <div className="sales-upload-detail-scroll">
        <table className="sales-upload-detail-table">
          <thead>
            <tr>
              <th>Nama Menu</th>
              <th>Kategori</th>
              <th>Tanggal</th>
              <th>Jumlah</th>
              <th>Revenue</th>
              <th>Status</th>
              <th>Alasan Refund</th>
              <th>Aksi</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.menuName}</td>
                <td>
                  {MENU_CATEGORIES.find(
                    (category) =>
                      category.value === getMenuCategory(row.menuName),
                  )?.label ?? 'Uncategorized'}
                </td>
                <td>
                  <input
                    type="date"
                    value={row.saleDate}
                    onChange={(event) =>
                      updateDraft(
                        row.id,
                        'saleDate',
                        event.target.value,
                      )
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    value={row.quantity}
                    onChange={(event) =>
                      updateDraft(
                        row.id,
                        'quantity',
                        Number(event.target.value),
                      )
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    value={row.revenue}
                    onChange={(event) =>
                      updateDraft(
                        row.id,
                        'revenue',
                        Number(event.target.value),
                      )
                    }
                  />
                </td>
                <td>
                  <select
                    value={row.status}
                    onChange={(event) =>
                      updateDraft(
                        row.id,
                        'status',
                        event.target.value,
                      )
                    }
                  >
                    <option value="sale">Sale</option>
                    <option value="refund">Refund</option>
                  </select>
                </td>
                <td>
                  <input
                    value={row.refundReason ?? ''}
                    onChange={(event) =>
                      updateDraft(
                        row.id,
                        'refundReason',
                        event.target.value,
                      )
                    }
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="sales-upload-detail-save"
                    disabled={savingRowId === row.id}
                    onClick={() => void saveRow(row)}
                  >
                    <Save size={15} />
                    {savingRowId === row.id
                      ? 'Menyimpan...'
                      : 'Simpan'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="sales-upload-detail-note">
        Perubahan disimpan ke database dan langsung memengaruhi
        grafik, ringkasan, serta analitik penjualan.
      </p>

      <p className="sales-upload-detail-revenue">
        Total revenue baris: {formatCurrency(
          rows.reduce((total, row) => total + row.revenue, 0),
        )}
      </p>
    </section>
  );
}
