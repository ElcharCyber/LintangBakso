'use client';

import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';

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
}: SalesUploadDetailProps) {
  const [draftRows, setDraftRows] = useState<
    Record<string, SalesUploadDetailRow>
  >({});
  const [savingRowId, setSavingRowId] = useState('');
  const [message, setMessage] = useState('');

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

        <span className="dashboard-badge">Dapat Diedit</span>
      </div>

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
