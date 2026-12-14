'use client';

import {
  CheckCircle2,
  AlertCircle,
  Clock3,
  FileSpreadsheet,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';

import type { SalesUploadResult } from '@/lib/types';

type SalesHistoryProps = {
  items: SalesUploadResult[];
  onDeleted?: (batchId: string) => void;
};

export default function SalesHistory({ items }: SalesHistoryProps) {
  if (items.length === 0) {
    return (
      <div className="sales-history-empty">
        <Clock3 size={30} />
        <p>Belum ada riwayat unggahan penjualan.</p>
      </div>
    );
  }

  return (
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
          <Link
            key={item.batchId}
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
        );
      })}
    </div>
  );
}
