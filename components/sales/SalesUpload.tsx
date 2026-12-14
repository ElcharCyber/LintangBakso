'use client';

import { useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  FileUp,
  LoaderCircle,
  Upload,
  FileSpreadsheet,
  X,
} from 'lucide-react';

import SalesPreview from './SalesPreview';
import { uploadSalesFile } from '@/lib/services/sales.service';
import { ApiRequestError } from '@/lib/api';
import type { SalesUploadResult } from '@/lib/types';

type SalesUploadProps = {
  onSuccess: (result: SalesUploadResult) => void;
};

const MAX_FILE_SIZE = 15 * 1024 * 1024;

const KNOWN_HEADER_KEYWORDS = [
  'menu',
  'item',
  'produk',
  'product',
  'qty',
  'quantity',
  'jumlah',
  'revenue',
  'pendapatan',
  'total',
  'subtotal',
  'tanggal',
  'date',
  'waktu',
  'time',
  'transaksi',
  'transaction',
  'pembayaran',
  'payment',
];

function isHeaderRow(row: string[]): boolean {
  if (row.length === 0) return false;

  // Jika kolom pertama mirip timestamp atau angka murni, kemungkinan besar ini baris data (tanpa header)
  const firstCell = row[0]?.trim() ?? '';
  if (/^\d{4}-\d{2}-\d{2}/.test(firstCell) || /^\d+(\.\d+)?$/.test(firstCell)) {
    return false;
  }

  const normalizedCells = row.map((cell) => cell.trim().toLowerCase());
  const keywordMatches = normalizedCells.filter((cell) =>
    KNOWN_HEADER_KEYWORDS.some((keyword) => cell.includes(keyword)),
  ).length;

  return keywordMatches >= 2;
}

function detectDelimiter(text: string): ',' | ';' | '\t' {
  const firstLine =
    text.split(/\r?\n/).find((line) => line.trim()) ?? '';
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semicolonCount = (firstLine.match(/;/g) ?? []).length;
  const tabCount = (firstLine.match(/\t/g) ?? []).length;

  if (tabCount > commaCount && tabCount > semicolonCount) return '\t';
  return semicolonCount > commaCount ? ';' : ',';
}

function parseCsvRows(text: string): string[][] {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (character === '\n' || character === '\r') {
      row.push(field.trim());

      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }

      row = [];
      field = '';

      if (character === '\r' && text[index + 1] === '\n') {
        index += 1;
      }
    } else {
      field += character;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());

    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

function serializeCsv(rows: string[][], delimiter: ',' | ';' | '\t') {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const escaped = cell.replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(delimiter),
    )
    .join('\n');
}

export default function SalesUpload({
  onSuccess,
}: SalesUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [reportDate, setReportDate] = useState('');
  const [error, setError] = useState('');
  const [details, setDetails] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvDelimiter, setCsvDelimiter] =
    useState<',' | ';' | '\t'>(',');

  const hasHeaderRow = useMemo(() => {
    if (csvRows.length === 0) return true;
    return isHeaderRow(csvRows[0]);
  }, [csvRows]);

  const previewHeaders = useMemo(() => {
    if (csvRows.length === 0) return [];
    const maxCols = Math.max(...csvRows.map((r) => r.length));

    if (hasHeaderRow) {
      return Array.from({ length: maxCols }, (_, i) =>
        csvRows[0][i]?.trim() ? csvRows[0][i].trim() : `Kolom ${i + 1}`,
      );
    }

    return Array.from({ length: maxCols }, (_, i) => `Kolom ${i + 1}`);
  }, [csvRows, hasHeaderRow]);

  const bodyRowsWithOriginalIndex = useMemo(() => {
    const startIndex = hasHeaderRow ? 1 : 0;
    return csvRows
      .slice(startIndex)
      .map((row, offset) => ({
        row,
        originalIndex: startIndex + offset,
      }));
  }, [csvRows, hasHeaderRow]);

  async function validateFile(selectedFile: File): Promise<boolean> {
    setError('');
    setDetails([]);

    const validExtension = /\.(csv|xlsx)$/i.test(
      selectedFile.name,
    );

    if (!validExtension) {
      setFile(null);
      setCsvRows([]);
      setError('Format file harus CSV atau XLSX.');
      return false;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setFile(null);
      setCsvRows([]);
      setError('Ukuran file maksimal 15 MB.');
      return false;
    }

    if (selectedFile.size === 0) {
      setFile(null);
      setCsvRows([]);
      setError('File tidak boleh kosong.');
      return false;
    }

    setFile(selectedFile);

    try {
      if (/\.csv$/i.test(selectedFile.name)) {
        const text = await selectedFile.text();
        setCsvDelimiter(detectDelimiter(text));
        setCsvRows(parseCsvRows(text));
      } else {
        setCsvRows([]);
      }
    } catch {
      setCsvRows([]);
      setError('File CSV tidak dapat dibaca.');
      setFile(null);
      return false;
    }

    return true;
  }

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      void validateFile(selectedFile);
    }

    event.target.value = '';
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);

    const selectedFile = event.dataTransfer.files?.[0];

    if (selectedFile) {
      void validateFile(selectedFile);
    }
  }

  function removeFile() {
    setFile(null);
    setCsvRows([]);
    setError('');
    setDetails([]);
  }

  async function handleUpload() {
    if (!file) {
      setError('Silakan pilih file terlebih dahulu.');
      return;
    }

    if (!reportDate) {
      setError('Tanggal upload wajib diisi.');
      return;
    }

    setLoading(true);
    setError('');
    setDetails([]);

    try {
      const uploadFile =
        csvRows.length > 0
          ? new File(
              [serializeCsv(csvRows, csvDelimiter)],
              file.name,
              { type: file.type || 'text/csv' },
            )
          : file;

      const result = await uploadSalesFile(
        uploadFile,
        reportDate,
      );

      onSuccess(result);

      setFile(null);
      setReportDate('');
      setCsvRows([]);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
        setDetails(
          err.details?.map((item) => item.message) ?? [],
        );
      } else {
        setError('Tidak dapat menghubungi server.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="sales-upload-card sales-upload-card--compact">
      <div className="sales-section-heading sales-upload-heading--compact">
        <div className="sales-section-icon">
          <FileUp size={20} />
        </div>

        <div>
          <h3 className="sales-section-title">
            Upload Data Penjualan
          </h3>
          <p className="sales-section-description">
            Unggah laporan penjualan untuk diproses sistem.
          </p>
        </div>
      </div>

      {/* FORM UPLOAD RINGKAS */}
      <div
        className={`sales-upload-inline ${
          dragging ? 'sales-upload-inline--active' : ''
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setDragging(false);
          }
        }}
        onDrop={handleDrop}
      >
        {/* PILIH FILE */}
        <div className="sales-upload-file-control">
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx"
            hidden
            disabled={loading}
            onChange={handleFileChange}
          />

          <button
            type="button"
            className="sales-select-button"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
          >
            <FileSpreadsheet size={17} />
            Pilih File
          </button>

          <div className="sales-upload-file-info">
            {file ? (
              <>
                <span className="sales-upload-file-name" title={file.name}>
                  {file.name}
                </span>
                <span className="sales-upload-file-size">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </span>
              </>
            ) : (
              <>
                <span className="sales-upload-file-placeholder">
                  Belum ada file dipilih
                </span>
                <span className="sales-upload-file-size">
                  CSV / XLSX · Maks. 15 MB
                </span>
              </>
            )}
          </div>

          {file && (
            <button
              type="button"
              className="sales-upload-remove"
              onClick={removeFile}
              disabled={loading}
              aria-label="Hapus file"
              title="Hapus file"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* TANGGAL UPLOAD */}
        <div className="sales-upload-date-control">
          <label htmlFor="reportDate">
            <CalendarDays size={16} />
            Tanggal Upload
          </label>

          <input
            id="reportDate"
            type="date"
            value={reportDate}
            disabled={loading}
            onChange={(event) => setReportDate(event.target.value)}
          />
        </div>

        {/* TOMBOL UPLOAD */}
        <button
          type="button"
          className="sales-upload-button"
          onClick={handleUpload}
          disabled={!file || !reportDate || loading}
        >
          {loading ? (
            <>
              <LoaderCircle size={17} className="sales-spinner" />
              Mengunggah...
            </>
          ) : (
            <>
              <Upload size={17} />
              Upload Data
            </>
          )}
        </button>
      </div>

      <p className="sales-upload-hint">
        Kamu juga bisa menarik file dan meletakkannya pada area upload.
      </p>

      {/* PREVIEW FILE */}
      {file && (
        <SalesPreview
          file={file}
          onRemove={removeFile}
        />
      )}

      {/* PREVIEW DAN KOREKSI CSV */}
      {bodyRowsWithOriginalIndex.length > 0 && (
        <div className="sales-csv-preview">
          <div className="sales-csv-preview-heading">
            <h4>Preview & Koreksi CSV</h4>
            <p>
              {hasHeaderRow
                ? 'Edit nilai pada baris yang ada. Baris tidak dapat ditambahkan atau dihapus.'
                : 'File terdeteksi tanpa header (dibaca berdasarkan urutan kolom). Edit nilai pada baris yang ada.'}
            </p>
          </div>

          <div className="sales-csv-preview-scroll">
            <table className="sales-csv-preview-table">
              <thead>
                <tr>
                  {previewHeaders.map((header, columnIndex) => (
                    <th key={`${header}-${columnIndex}`}>
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {bodyRowsWithOriginalIndex.map(
                  ({ row, originalIndex }, displayRowIndex) => (
                    <tr key={originalIndex}>
                      {previewHeaders.map((_, columnIndex) => (
                        <td key={columnIndex}>
                          <input
                            aria-label={`Baris ${displayRowIndex + 1}, kolom ${columnIndex + 1}`}
                            value={row[columnIndex] ?? ''}
                            onChange={(event) => {
                              const value = event.target.value;

                              setCsvRows((previous) =>
                                previous.map((currentRow, currentIndex) => {
                                  if (currentIndex !== originalIndex) {
                                    return currentRow;
                                  }
                                  const nextRow = [...currentRow];
                                  while (nextRow.length <= columnIndex) {
                                    nextRow.push('');
                                  }
                                  nextRow[columnIndex] = value;
                                  return nextRow;
                                }),
                              );
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ERROR */}
      {error && (
        <div className="sales-error" role="alert">
          <p>{error}</p>

          {details.map((item, index) => (
            <p key={index}>• {item}</p>
          ))}
        </div>
      )}
    </section>
  );
}