
'use client';

import { useRef, useState } from 'react';
import {
  CalendarDays,
  FileUp,
  LoaderCircle,
  Upload,
} from 'lucide-react';

import SalesPreview from './SalesPreview';
import { uploadSalesFile } from '@/lib/services/sales.service';
import { ApiRequestError } from '@/lib/api';
import type { SalesUploadResult } from '@/lib/types';

type SalesUploadProps = {
  onSuccess: (result: SalesUploadResult) => void;
};

const MAX_FILE_SIZE = 15 * 1024 * 1024;

function detectDelimiter(text: string): ',' | ';' {
  const firstLine =
    text.split(/\r?\n/).find((line) => line.trim()) ?? '';
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semicolonCount = (firstLine.match(/;/g) ?? []).length;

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

function serializeCsv(rows: string[][], delimiter: ',' | ';') {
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
    useState<',' | ';'>(',');

  async function validateFile(selectedFile: File): Promise<boolean> {
    setError('');
    setDetails([]);

    const validExtension = /\.(csv|xlsx)$/i.test(
      selectedFile.name,
    );

    if (!validExtension) {
      setFile(null);
      setError('Format file harus CSV atau XLSX.');
      return false;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setFile(null);
      setError('Ukuran file maksimal 15 MB.');
      return false;
    }

    if (selectedFile.size === 0) {
      setFile(null);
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

  async function handleUpload() {
    if (!file) {
      setError('Silakan pilih file terlebih dahulu.');
      return;
    }

    if (!reportDate) {
      setError('Tanggal laporan wajib diisi.');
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
    <section className="sales-upload-card">
      <div className="sales-section-heading">
        <div className="sales-section-icon">
          <FileUp size={22} />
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

      <div
        className={`sales-dropzone ${
          dragging ? 'sales-dropzone--active' : ''
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <div className="sales-dropzone-icon">
          <Upload size={30} />
        </div>

        <p className="sales-dropzone-title">
          Tarik dan letakkan file di sini
        </p>

        <p className="sales-dropzone-description">
          atau pilih file dari perangkat kamu
        </p>

        <button
          type="button"
          className="sales-select-button"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
        >
          Pilih File
        </button>

        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx"
          hidden
          disabled={loading}
          onChange={handleFileChange}
        />

        <p className="sales-file-requirement">
          Format CSV atau XLSX · Maksimal 15 MB
        </p>
      </div>

      {file && (
        <SalesPreview
          file={file}
          onRemove={() => {
            setFile(null);
            setCsvRows([]);
          }}
        />
      )}

      {csvRows.length > 1 && (
        <div className="sales-csv-preview">
          <div className="sales-csv-preview-heading">
            <h4>Preview & Koreksi CSV</h4>
            <p>
              Edit nilai pada baris yang ada. Baris tidak dapat
              ditambahkan atau dihapus.
            </p>
          </div>

          <div className="sales-csv-preview-scroll">
            <table className="sales-csv-preview-table">
              <thead>
                <tr>
                  {csvRows[0].map((header, columnIndex) => (
                    <th key={`${header}-${columnIndex}`}>
                      {header || `Kolom ${columnIndex + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {csvRows.slice(1).map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, columnIndex) => (
                      <td key={columnIndex}>
                        <input
                          aria-label={`Baris ${rowIndex + 1}, kolom ${columnIndex + 1}`}
                          value={cell}
                          onChange={(event) => {
                            const value = event.target.value;

                            setCsvRows((previous) =>
                              previous.map((currentRow, currentIndex) =>
                                currentIndex === rowIndex + 1
                                  ? currentRow.map(
                                      (currentCell, currentColumn) =>
                                        currentColumn === columnIndex
                                          ? value
                                          : currentCell,
                                    )
                                  : currentRow,
                              ),
                            );
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="sales-date-field">
        <label htmlFor="reportDate">
          <CalendarDays size={17} />
          Tanggal Laporan
        </label>

        <input
          id="reportDate"
          type="date"
          value={reportDate}
          disabled={loading}
          onChange={(event) => setReportDate(event.target.value)}
        />
      </div>

      {error && (
        <div className="sales-error" role="alert">
          <p>{error}</p>

          {details.map((item, index) => (
            <p key={index}>• {item}</p>
          ))}
        </div>
      )}

      <button
        type="button"
        className="sales-upload-button"
        onClick={handleUpload}
        disabled={!file || !reportDate || loading}
      >
        {loading ? (
          <>
            <LoaderCircle size={18} className="sales-spinner" />
            Mengunggah...
          </>
        ) : (
          <>
            <Upload size={18} />
            Upload Data Penjualan
          </>
        )}
      </button>
    </section>
  );
}
