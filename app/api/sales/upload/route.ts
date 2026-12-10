import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { salesUploadSchema } from '@/lib/validations/sales.schema';
import type { SalesUploadResult } from '@/lib/types';

type DbRow = Record<string, unknown>;

interface MenuRecord {
  id: string;
  code: string;
  name: string;
  price: number;
}

function detectDelimiter(headerLine: string): ',' | ';' {
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semicolonCount = (headerLine.match(/;/g) ?? []).length;
  return semicolonCount > commaCount ? ';' : ',';
}

function parseCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += ch;
  }

  cells.push(current.trim());
  return cells;
}

function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function parseNumericValue(raw: string | undefined): number {
  if (!raw) return NaN;
  const cleaned = raw
    .replace(/rp/gi, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function normalizeDate(raw: string | undefined, fallbackDate: string): string {
  if (!raw || !raw.trim()) return fallbackDate;
  const trimmed = raw.trim();

  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }

  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  return fallbackDate;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const idx = headers.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const fileEntry = formData.get('file');
    const reportDateEntry = String(formData.get('reportDate') ?? '').trim();

    const parsedInput = salesUploadSchema.safeParse({
      file: fileEntry,
      reportDate: reportDateEntry,
    });

    if (!parsedInput.success) {
      const firstIssue = parsedInput.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          message: firstIssue?.message ?? 'Data upload tidak valid.',
        },
        { status: 400 },
      );
    }

    const { file, reportDate } = parsedInput.data;
    const extension = file.name.split('.').pop()?.toLowerCase();

    if (extension !== 'csv') {
      return NextResponse.json(
        {
          success: false,
          message:
            'Saat ini parser mendukung file berformat CSV. Silakan ekspor laporan APOS ke format .csv.',
        },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');

    const supabase = await createClient();

    const { data: existingBatch } = await supabase
      .from('upload_batches')
      .select('id')
      .eq('file_hash', fileHash)
      .limit(1);

    if (existingBatch && existingBatch.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            'File laporan penjualan ini sudah pernah diunggah sebelumnya.',
        },
        { status: 409 },
      );
    }

    const rawText = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const lines = rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length < 2) {
      return NextResponse.json(
        {
          success: false,
          message:
            'File CSV tidak memiliki baris data. Pastikan terdapat header dan minimal satu baris penjualan.',
        },
        { status: 400 },
      );
    }

    const delimiter = detectDelimiter(lines[0]);
    const headers = parseCsvLine(lines[0], delimiter).map(normalizeHeader);

    const dateIdx = findColumnIndex(headers, [
      'tanggal',
      'date',
      'sale_date',
      'tgl',
      'transaction_date',
    ]);
    const menuNameIdx = findColumnIndex(headers, [
      'menu',
      'nama_menu',
      'menu_name',
      'item',
      'item_name',
      'produk',
      'product',
    ]);
    const menuCodeIdx = findColumnIndex(headers, [
      'kode_menu',
      'menu_code',
      'code',
      'kode',
    ]);
    const qtyIdx = findColumnIndex(headers, [
      'qty',
      'quantity',
      'jumlah',
      'porsi',
      'terjual',
    ]);
    const totalIdx = findColumnIndex(headers, [
      'total',
      'revenue',
      'pendapatan',
      'omzet',
      'subtotal',
      'harga_total',
    ]);
    const priceIdx = findColumnIndex(headers, [
      'harga',
      'price',
      'harga_satuan',
      'unit_price',
    ]);

    if ((menuNameIdx === -1 && menuCodeIdx === -1) || qtyIdx === -1) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Kolom CSV tidak sesuai. Pastikan terdapat kolom nama/kode menu dan kolom qty/jumlah/porsi.',
        },
        { status: 400 },
      );
    }

    const { data: menuRows, error: menusError } = await supabase
      .from('menus')
      .select('id, code, name, price');

    if (menusError) {
      throw new Error(`Gagal membaca master menus: ${menusError.message}`);
    }

    const byCode = new Map<string, MenuRecord>();
    const byName = new Map<string, MenuRecord>();

    for (const row of (menuRows as DbRow[] | null) ?? []) {
      const record: MenuRecord = {
        id: String(row.id ?? ''),
        code: String(row.code ?? '').trim().toLowerCase(),
        name: String(row.name ?? '').trim().toLowerCase(),
        price: Number(row.price ?? 0) || 0,
      };
      if (record.code) byCode.set(record.code, record);
      if (record.name) byName.set(record.name, record);
    }

    const dataLines = lines.slice(1);
    const totalRows = dataLines.length;
    let errorRows = 0;

    const validRows: Array<{
      menu_id: string;
      sale_date: string;
      quantity: number;
      revenue: number;
    }> = [];

    for (const line of dataLines) {
      const cells = parseCsvLine(line, delimiter);
      const rawCode =
        menuCodeIdx !== -1 ? (cells[menuCodeIdx] ?? '').trim().toLowerCase() : '';
      const rawName =
        menuNameIdx !== -1 ? (cells[menuNameIdx] ?? '').trim().toLowerCase() : '';

      const matchedMenu =
        (rawCode ? byCode.get(rawCode) : undefined) ??
        (rawName ? byName.get(rawName) : undefined);

      const qty = parseNumericValue(cells[qtyIdx]);
      if (!matchedMenu || !Number.isFinite(qty) || qty <= 0) {
        errorRows += 1;
        continue;
      }

      const quantity = Math.round(qty);
      const rawTotal =
        totalIdx !== -1 ? parseNumericValue(cells[totalIdx]) : NaN;
      const rawPrice =
        priceIdx !== -1 ? parseNumericValue(cells[priceIdx]) : NaN;

      const revenue = Number.isFinite(rawTotal)
        ? rawTotal
        : Number.isFinite(rawPrice)
          ? rawPrice * quantity
          : matchedMenu.price * quantity;

      const saleDate =
        dateIdx !== -1 ? normalizeDate(cells[dateIdx], reportDate) : reportDate;

      validRows.push({
        menu_id: matchedMenu.id,
        sale_date: saleDate,
        quantity,
        revenue,
      });
    }

    if (validRows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Tidak ada baris valid yang dapat disimpan. Periksa kecocokan nama/kode menu dengan master menu dan nilai qty.',
        },
        { status: 422 },
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const uploadedAt = new Date().toISOString();
    const validationStatus = errorRows === 0 ? 'valid' : 'partial';
    const validationMessage =
      errorRows === 0
        ? 'Semua baris berhasil divalidasi.'
        : `${validRows.length} baris valid, ${errorRows} baris gagal dicocokkan.`;

    const { data: batchData, error: batchError } = await supabase
      .from('upload_batches')
      .insert({
        uploaded_by: user?.id ?? null,
        file_name: file.name,
        file_hash: fileHash,
        format: 'csv',
        validation_status: validationStatus,
        validation_message: validationMessage,
        total_rows: totalRows,
        error_rows: errorRows,
        uploaded_at: uploadedAt,
      })
      .select('id, uploaded_at, uploaded_by')
      .single();

    if (batchError) {
      throw new Error(
        `Gagal menyimpan batch upload ke Supabase: ${batchError.message}`,
      );
    }

    const rowsToInsert = validRows.map((row) => ({
      ...row,
      upload_id: batchData.id,
    }));

    const { error: insertError } = await supabase
      .from('daily_sales')
      .insert(rowsToInsert);

    if (insertError) {
      throw new Error(
        `Gagal menyimpan data penjualan ke daily_sales: ${insertError.message}`,
      );
    }

    const result: SalesUploadResult = {
      batchId: String(batchData.id),
      fileName: file.name,
      format: 'csv',
      totalRows,
      errorRows,
      processedRows: totalRows - errorRows,
      uploadedAt: String(batchData.uploaded_at ?? uploadedAt),
      uploadedBy: String(batchData.uploaded_by ?? user?.id ?? 'system'),
    };

    return NextResponse.json(
      {
        success: true,
        message: 'Laporan penjualan berhasil diproses dan disimpan.',
        data: result,
        meta: {
          timestamp: uploadedAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal memproses upload laporan penjualan.',
      },
      { status: 500 },
    );
  }
}
