import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import type { SupabaseServerClient } from '@/lib/api-helpers';
import type { Database } from '@/lib/supabase/database.types';
import type { SalesUploadResult } from '@/lib/types';
import { getMenuCategory } from '@/lib/menu-categories';

export type UploadDetail = {
  field?: string;
  message: string;
};

export class UploadServiceError extends Error {
  code: 'CONFLICT' | 'VALIDATION_ERROR' | 'INTERNAL_ERROR';
  status: 409 | 422 | 500;
  details?: UploadDetail[];

  constructor(
    code: 'CONFLICT' | 'VALIDATION_ERROR' | 'INTERNAL_ERROR',
    message: string,
    status: 409 | 422 | 500,
    details?: UploadDetail[],
  ) {
    super(message);
    this.name = 'UploadServiceError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

class FileParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FileParseError';
  }
}

type MenuRecord = {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
};

type ValidatedSaleRow = {
  menu_id: string;
  sale_date: string;
  quantity: number;
  revenue: number;
  status: 'sale' | 'refund';
  refund_reason: string | null;
};

const MENU_NAME_HEADERS = [
  'nama_menu',
  'menu_name',
  'menuname',
  'menu',
  'nama_item',
  'item_name',
  'items',
  'item',
  'produk',
  'nama_produk',
] as const;

const MENU_CODE_HEADERS = [
  'kode_menu',
  'menu_code',
  'menucode',
  'code',
  'kode',
  'sku',
] as const;

const QUANTITY_HEADERS = [
  'quantity',
  'qty',
  'jumlah',
  'jumlah_porsi',
  'porsi',
  'terjual',
] as const;

const REVENUE_HEADERS = [
  'revenue',
  'pendapatan',
  'omzet',
  'net_sales',
  'total_sales',
  'total_penjualan',
  'total_harga',
  'gross_sales',
  'total',
  'subtotal',
  'amount',
] as const;

const DATE_HEADERS = [
  'sale_date',
  'transaction_date',
  'date',
  'datetime',
  'tanggal_transaksi',
  'tanggal',
  'tgl',
] as const;

const IS_REFUND_HEADERS = ['is_refund', 'isrefund'] as const;

const EVENT_TYPE_HEADERS = [
  'event_type',
  'eventtype',
  'transaction_type',
  'tipe_transaksi',
] as const;

const REFUND_REASON_HEADERS = [
  'reason_of_refund',
  'reason_raw',
  'refund_reason',
  'reason',
  'alasan_refund',
  'alasan',
] as const;

function findHeaderIndex(
  headerRow: string[],
  candidates: readonly string[],
): number {
  for (const candidate of candidates) {
    const idx = headerRow.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s.-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

function normalizeMenuText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isIgnorableCell(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized === '' ||
    normalized === '-' ||
    normalized === 'nan' ||
    normalized === 'null' ||
    normalized === 'undefined'
  );
}

function parseRefundMenuValue(rawName: string): {
  menuName: string;
  refundReason: string | null;
  isRefund: boolean;
} {
  const match =
    /^(full|partial)\s+refund\s+for:\s*(.+?)\s+-\s*(.+)$/i.exec(
      rawName.trim(),
    );

  if (!match) {
    return {
      menuName: rawName.trim(),
      refundReason: null,
      isRefund: false,
    };
  }

  const refundType =
    match[1].toLowerCase() === 'full'
      ? 'Full Refund'
      : 'Partial Refund';

  return {
    menuName: match[3].trim(),
    refundReason: `${refundType} for: ${match[2].trim()}`,
    isRefund: true,
  };
}

function mapCategoryForDatabase(
  menuName: string,
): 'bakso' | 'pelengkap' | 'minuman' | null {
  const category = getMenuCategory(menuName);

  if (category === 'bakso') return 'bakso';
  if (category === 'minuman') return 'minuman';
  if (category === 'uncategorized') return null;
  return 'pelengkap';
}

function createMenuCode(menuName: string): string {
  const hash = createHash('sha256')
    .update(normalizeMenuText(menuName))
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();

  return `AUTO-${hash}`;
}

async function ensureMenuRecord(
  supabase: SupabaseServerClient,
  menuName: string,
  menuByCode: Map<string, MenuRecord>,
  menuByName: Map<string, MenuRecord>,
): Promise<MenuRecord | null> {
  const normalizedName = normalizeMenuText(menuName);
  const existing = menuByName.get(normalizedName);
  if (existing) return existing;

  const code = createMenuCode(menuName);
  const category = mapCategoryForDatabase(menuName);
  const { data: inserted, error: insertError } = await supabase
    .from('menus')
    .insert({
      code,
      name: menuName,
      category,
      price: 0,
      is_active: true,
    })
    .select('id, code, name, is_active')
    .single();

  if (!insertError && inserted) {
    const record = inserted as MenuRecord;
    menuByCode.set(normalizeMenuText(record.code), record);
    menuByName.set(normalizeMenuText(record.name), record);
    return record;
  }

  const { data: existingByCode } = await supabase
    .from('menus')
    .select('id, code, name, is_active')
    .eq('code', code)
    .maybeSingle();

  if (existingByCode) {
    const record = existingByCode as MenuRecord;
    menuByCode.set(normalizeMenuText(record.code), record);
    menuByName.set(normalizeMenuText(record.name), record);
    return record;
  }

  console.warn(
    '[processSalesUpload] Failed to create missing menu:',
    menuName,
    insertError,
  );
  return null;
}

function detectCsvDelimiter(firstLine: string): ',' | ';' {
  let commaCount = 0;
  let semicolonCount = 0;
  let inQuotes = false;

  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      if (inQuotes && firstLine[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === ',') commaCount += 1;
      else if (ch === ';') semicolonCount += 1;
    }
  }

  return semicolonCount > commaCount ? ';' : ',';
}

// Hapus spasi dan tanda ; di akhir nilai (sisa export APOS).
function cleanCsvCell(value: string): string {
  return value.trim().replace(/;+$/, '').trim();
}

function parseCsvRows(buffer: Buffer): string[][] {
  const text = buffer
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const firstNonEmptyLine =
    text.split('\n').find((line) => line.trim().length > 0) ?? '';

  if (!firstNonEmptyLine) {
    return [];
  }

  const delimiter = detectCsvDelimiter(firstNonEmptyLine);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(cleanCsvCell(currentField));
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(cleanCsvCell(currentField));
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (inQuotes) {
    throw new FileParseError('Format CSV tidak valid (tanda kutip tidak tertutup).');
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(cleanCsvCell(currentField));
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    );
}

function extractZipEntries(buffer: Buffer): Map<string, Buffer> {
  // Cari End of Central Directory (0x06054b50) dari bagian akhir file ZIP.
  const minOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;

  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new FileParseError('File XLSX rusak atau bukan arsip ZIP yang valid.');
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (centralDirOffset >= buffer.length) {
    throw new FileParseError('Struktur direktori file XLSX tidak valid.');
  }

  const entries = new Map<string, Buffer>();
  let cursor = centralDirOffset;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new FileParseError('Header direktori file XLSX rusak.');
    }

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const fileName = buffer
      .subarray(cursor + 46, cursor + 46 + fileNameLen)
      .toString('utf8');

    cursor += 46 + fileNameLen + extraLen + commentLen;

    if (
      localHeaderOffset + 30 > buffer.length ||
      buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50
    ) {
      throw new FileParseError('Header file lokal XLSX tidak valid.');
    }

    const localFileNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localFileNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > buffer.length) {
      throw new FileParseError('Data terkompresi pada file XLSX terpotong.');
    }

    const rawData = buffer.subarray(dataStart, dataEnd);

    if (compressionMethod === 0) {
      entries.set(fileName, rawData);
    } else if (compressionMethod === 8) {
      try {
        entries.set(fileName, inflateRawSync(rawData));
      } catch {
        throw new FileParseError('Gagal mendekompresi isi file XLSX.');
      }
    }
  }

  return entries;
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;

  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRegex.exec(xml)) !== null) {
    const siBody = siMatch[1];
    let combined = '';
    let tMatch: RegExpExecArray | null;
    tRegex.lastIndex = 0;

    while ((tMatch = tRegex.exec(siBody)) !== null) {
      combined += decodeXmlEntities(tMatch[1]);
    }

    strings.push(combined.trim());
  }

  return strings;
}

function columnLettersToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Za-z]/g, '').toUpperCase();
  let index = 0;
  for (let i = 0; i < letters.length; i += 1) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, index - 1);
}

function resolveFirstWorksheetPath(entries: Map<string, Buffer>): string | null {
  const workbookBuf = entries.get('xl/workbook.xml');
  const relsBuf = entries.get('xl/_rels/workbook.xml.rels');

  if (workbookBuf && relsBuf) {
    const workbookXml = workbookBuf.toString('utf8');
    const relsXml = relsBuf.toString('utf8');

    const sheetMatch = /<sheet\b[^>]*r:id="([^"]+)"/i.exec(workbookXml);
    if (sheetMatch) {
      const relId = sheetMatch[1];
      const relRegex = new RegExp(
        `<Relationship\\b[^>]*Id="${relId}"[^>]*Target="([^"]+)"`,
        'i',
      );
      const relMatch = relRegex.exec(relsXml);
      if (relMatch) {
        const target = relMatch[1].replace(/^\/+/, '');
        const resolved = target.startsWith('xl/') ? target : `xl/${target}`;
        if (entries.has(resolved)) {
          return resolved;
        }
      }
    }
  }

  if (entries.has('xl/worksheets/sheet1.xml')) {
    return 'xl/worksheets/sheet1.xml';
  }

  for (const key of entries.keys()) {
    if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(key)) {
      return key;
    }
  }

  return null;
}

function parseXlsxRows(buffer: Buffer): string[][] {
  const entries = extractZipEntries(buffer);
  const sheetPath = resolveFirstWorksheetPath(entries);

  if (!sheetPath) {
    throw new FileParseError('Worksheet tidak ditemukan di dalam file XLSX.');
  }

  const sheetXml = entries.get(sheetPath)?.toString('utf8') ?? '';
  if (!sheetXml) {
    throw new FileParseError('Isi worksheet XLSX kosong atau rusak.');
  }

  const sharedStringsBuf = entries.get('xl/sharedStrings.xml');
  const sharedStrings = sharedStringsBuf
    ? parseSharedStrings(sharedStringsBuf.toString('utf8'))
    : [];

  const rows: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;

  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowBody = rowMatch[1];
    const rowValues: string[] = [];
    let fallbackColIndex = 0;

    let cellMatch: RegExpExecArray | null;
    cellRegex.lastIndex = 0;

    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1];
      const cellBody = cellMatch[2];

      const refMatch = /\br="([^"]+)"/.exec(attrs);
      const colIndex = refMatch
        ? columnLettersToIndex(refMatch[1])
        : fallbackColIndex;
      fallbackColIndex = colIndex + 1;

      const typeMatch = /\bt="([^"]+)"/.exec(attrs);
      const cellType = typeMatch ? typeMatch[1] : '';

      let cellValue = '';

      if (cellType === 'inlineStr') {
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tMatch: RegExpExecArray | null;
        while ((tMatch = tRegex.exec(cellBody)) !== null) {
          cellValue += decodeXmlEntities(tMatch[1]);
        }
      } else {
        const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(cellBody);
        const rawVal = vMatch ? decodeXmlEntities(vMatch[1]).trim() : '';

        if (cellType === 's') {
          const strIndex = Number.parseInt(rawVal, 10);
          cellValue = Number.isNaN(strIndex) ? '' : (sharedStrings[strIndex] ?? '');
        } else if (cellType === 'e') {
          cellValue = '';
        } else {
          cellValue = rawVal;
        }
      }

      rowValues[colIndex] = cellValue.trim();
    }

    for (let i = 0; i < rowValues.length; i += 1) {
      if (rowValues[i] === undefined) rowValues[i] = '';
    }

    if (rowValues.some((cell) => cell.length > 0)) {
      rows.push(rowValues);
    }
  }

  return rows;
}

function parseNumericValue(raw: string): number {
  let cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return Number.NaN;

  let sign = 1;
  if (cleaned.startsWith('-')) {
    sign = -1;
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }

  cleaned = cleaned.replace(/^(rp|idr)/i, '');

  if (cleaned.startsWith('-')) {
    sign *= -1;
    cleaned = cleaned.slice(1);
  }

  if (!cleaned) return Number.NaN;

  // Format angka ribuan Indonesia (mis. 1.300.000) atau US (mis. 1,300,000)
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '');
  } else if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (/^\d+,\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? sign * parsed : Number.NaN;
}

function isTruthyRefundFlag(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  return normalized === 'true' || normalized === '1';
}

function parseRefundReason(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'tidak ada') {
    return null;
  }
  return trimmed;
}

function extractIsoDate(rawValue: string): string {
  const trimmed = rawValue.trim();

  // YYYY-MM-DD (boleh diikuti jam)
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$/.exec(trimmed);
  if (iso) return iso[1];

  // DD-MM-YYYY atau DD/MM/YYYY (boleh diikuti jam), dikonversi ke YYYY-MM-DD
  const dmy = /^(\d{1,2})([-/])(\d{1,2})\2(\d{4})(?:[T\s].*)?$/.exec(trimmed);
  if (dmy) {
    const [, day, , month, year] = dmy;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  return trimmed;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export interface ProcessSalesUploadInput {
  supabase: SupabaseServerClient;
  userId: string;
  file: File;
  reportDate: string;
}

export async function processSalesUpload({
  supabase,
  userId,
  file,
  reportDate,
}: ProcessSalesUploadInput): Promise<SalesUploadResult> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const format: 'csv' | 'xlsx' = extension === 'xlsx' ? 'xlsx' : 'csv';

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const fileHash = createHash('sha256').update(buffer).digest('hex');

  // 1. Cek duplikat file_hash pada upload_batches (hanya tolak jika batch sebelumnya sukses/completed)
  const { data: existingBatches, error: duplicateCheckError } = await supabase
    .from('upload_batches')
    .select('id, validation_status')
    .eq('file_hash', fileHash);

  if (duplicateCheckError) {
    console.error('[processSalesUpload] Duplicate check error:', duplicateCheckError);
    throw new UploadServiceError(
      'INTERNAL_ERROR',
      'Gagal memeriksa riwayat file unggahan.',
      500,
    );
  }

  const hasSuccessfulBatch = (existingBatches ?? []).some(
    (batch) => (batch.validation_status ?? '').toLowerCase() !== 'failed',
  );

  if (hasSuccessfulBatch) {
    throw new UploadServiceError(
      'CONFLICT',
      'File laporan APOS ini sudah pernah diunggah sebelumnya (duplikat file_hash).',
      409,
    );
  }

  const failedBatchIds = (existingBatches ?? [])
    .filter((batch) => (batch.validation_status ?? '').toLowerCase() === 'failed')
    .map((batch) => batch.id);

  // 2. Parse file CSV / XLSX terlebih dahulu sebelum membuat record di upload_batches
  let rawRows: string[][];
  try {
    rawRows = format === 'xlsx' ? parseXlsxRows(buffer) : parseCsvRows(buffer);
  } catch (error) {
    const parseMessage =
      error instanceof FileParseError
        ? error.message
        : 'Format file CSV/XLSX rusak atau tidak dapat dibaca.';

    throw new UploadServiceError('VALIDATION_ERROR', parseMessage, 422, [
      { field: 'file', message: parseMessage },
    ]);
  }

  if (rawRows.length < 2) {
    const emptyMsg =
      'File laporan tidak memiliki baris data penjualan untuk diproses.';

    throw new UploadServiceError('VALIDATION_ERROR', emptyMsg, 422, [
      { field: 'file', message: emptyMsg },
    ]);
  }

  // 3. Validasi struktur header kolom wajib sebelum insert ke upload_batches
  const headerRow = rawRows[0].map(normalizeHeader);
  const dataRows = rawRows.slice(1);
  const totalRows = dataRows.length;

  const menuNameIdx = findHeaderIndex(headerRow, MENU_NAME_HEADERS);
  const menuCodeIdx = findHeaderIndex(headerRow, MENU_CODE_HEADERS);
  const quantityIdx = findHeaderIndex(headerRow, QUANTITY_HEADERS);
  const revenueIdx = findHeaderIndex(headerRow, REVENUE_HEADERS);
  const dateIdx = findHeaderIndex(headerRow, DATE_HEADERS);
  const isRefundIdx = findHeaderIndex(headerRow, IS_REFUND_HEADERS);
  const eventTypeIdx = findHeaderIndex(headerRow, EVENT_TYPE_HEADERS);
  const refundReasonIdx = findHeaderIndex(headerRow, REFUND_REASON_HEADERS);

  const missingColumns: UploadDetail[] = [];

  if (menuNameIdx === -1 && menuCodeIdx === -1) {
    missingColumns.push({
      field: 'header',
      message: 'Kolom nama menu atau kode menu tidak ditemukan.',
    });
  }
  if (quantityIdx === -1) {
    missingColumns.push({
      field: 'header',
      message: 'Kolom jumlah/quantity tidak ditemukan.',
    });
  }
  if (revenueIdx === -1) {
    missingColumns.push({
      field: 'header',
      message: 'Kolom pendapatan/revenue tidak ditemukan.',
    });
  }

  if (missingColumns.length > 0) {
    throw new UploadServiceError(
      'VALIDATION_ERROR',
      'Struktur kolom file CSV/XLSX tidak sesuai format laporan APOS.',
      422,
      missingColumns,
    );
  }

  // 4. Ambil master menus untuk pencocokan nama atau kode menu
  const { data: menuRecords, error: menusError } = await supabase
    .from('menus')
    .select('id, code, name, is_active');

  if (menusError || !menuRecords) {
    console.error('[processSalesUpload] Menus fetch error:', menusError);
    throw new UploadServiceError(
      'INTERNAL_ERROR',
      'Gagal memuat master menu untuk validasi data penjualan.',
      500,
    );
  }

  const menuByCode = new Map<string, MenuRecord>();
  const menuByName = new Map<string, MenuRecord>();

  for (const menu of menuRecords) {
    if (menu.code) {
      menuByCode.set(normalizeMenuText(menu.code), menu);
    }
    if (menu.name) {
      menuByName.set(normalizeMenuText(menu.name), menu);
    }
  }

  // 5. Validasi tiap baris dan agregasi per (sale_date, menu_id)
  const rowErrors: UploadDetail[] = [];
  const aggregatedSales = new Map<string, ValidatedSaleRow>();
  let invalidRowCount = 0;

  for (let i = 0; i < dataRows.length; i += 1) {
    const row = dataRows[i];
    const rowNumber = i + 2; // Baris 1 adalah header
    const rowField = `row_${rowNumber}`;

    const rawCode = menuCodeIdx !== -1 ? (row[menuCodeIdx] ?? '').trim() : '';
    const rawName = menuNameIdx !== -1 ? (row[menuNameIdx] ?? '').trim() : '';
    const rawQty = (row[quantityIdx] ?? '').trim();
    const rawRevenue = (row[revenueIdx] ?? '').trim();
    const rawDate = dateIdx !== -1 ? (row[dateIdx] ?? '').trim() : '';
    const rawIsRefund = isRefundIdx !== -1 ? (row[isRefundIdx] ?? '').trim() : '';
    const rawEventType =
      eventTypeIdx !== -1 ? (row[eventTypeIdx] ?? '').trim().toLowerCase() : '';
    const rawRefundReason =
      refundReasonIdx !== -1 ? (row[refundReasonIdx] ?? '') : '';

    if (
      isIgnorableCell(rawName) &&
      isIgnorableCell(rawCode)
    ) {
      continue;
    }

    if (
      isIgnorableCell(rawQty) ||
      isIgnorableCell(rawRevenue)
    ) {
      continue;
    }

    const parsedRefundMenu = parseRefundMenuValue(rawName);
    const menuNameForMatch = parsedRefundMenu.menuName;

    let matchedMenu: MenuRecord | undefined;
    if (rawCode) {
      matchedMenu = menuByCode.get(normalizeMenuText(rawCode));
    }
    if (!matchedMenu && menuNameForMatch) {
      matchedMenu = menuByName.get(
        normalizeMenuText(menuNameForMatch),
      );
    }

    if (!matchedMenu && menuNameForMatch) {
      matchedMenu =
        (await ensureMenuRecord(
          supabase,
          menuNameForMatch,
          menuByCode,
          menuByName,
        )) ?? undefined;
    }

    if (!matchedMenu) {
      invalidRowCount += 1;
      rowErrors.push({
        field: rowField,
        message: `Baris ${rowNumber}: Menu "${menuNameForMatch || rawCode || '-'}" tidak ditemukan di master menu.`,
      });
      continue;
    }

    const parsedQuantity = parseNumericValue(rawQty);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity === 0) {
      invalidRowCount += 1;
      rowErrors.push({
        field: rowField,
        message: `Baris ${rowNumber}: Jumlah porsi (${rawQty || '-'}) harus bilangan bulat bukan nol.`,
      });
      continue;
    }

    const isRefund =
      parsedRefundMenu.isRefund ||
      parsedQuantity < 0 ||
      isTruthyRefundFlag(rawIsRefund) ||
      rawEventType === 'refund';

    const parsedRevenue = parseNumericValue(rawRevenue);
    if (!Number.isFinite(parsedRevenue) || (!isRefund && parsedRevenue < 0)) {
      invalidRowCount += 1;
      rowErrors.push({
        field: rowField,
        message: `Baris ${rowNumber}: Pendapatan (${rawRevenue || '-'}) tidak valid.`,
      });
      continue;
    }

    const saleDate = rawDate ? extractIsoDate(rawDate) : reportDate;
    if (!isValidIsoDate(saleDate)) {
      invalidRowCount += 1;
      rowErrors.push({
        field: rowField,
        message: `Baris ${rowNumber}: Format tanggal (${rawDate || saleDate}) tidak valid (gunakan YYYY-MM-DD, DD-MM-YYYY, atau DD/MM/YYYY).`,
      });
      continue;
    }

    const status: 'sale' | 'refund' = isRefund ? 'refund' : 'sale';
    const quantity = Math.abs(parsedQuantity);
    const revenue = Math.abs(parsedRevenue);
    const refundReason = isRefund
      ? parsedRefundMenu.refundReason ??
        parseRefundReason(rawRefundReason)
      : null;

    const key = `${saleDate}::${matchedMenu.id}::${status}`;
    const existing = aggregatedSales.get(key);

    if (existing) {
      existing.quantity += quantity;
      existing.revenue += revenue;
      if (status === 'refund' && refundReason) {
        if (!existing.refund_reason) {
          existing.refund_reason = refundReason;
        } else if (!existing.refund_reason.split('; ').includes(refundReason)) {
          existing.refund_reason = `${existing.refund_reason}; ${refundReason}`;
        }
      }
    } else {
      aggregatedSales.set(key, {
        menu_id: matchedMenu.id,
        sale_date: saleDate,
        quantity,
        revenue,
        status,
        refund_reason: refundReason,
      });
    }
  }

  const validRows = Array.from(aggregatedSales.values());

  // 6. Jangan membuat batch jika tidak ada baris valid.
  if (validRows.length === 0) {
    throw new UploadServiceError(
      'VALIDATION_ERROR',
      'Seluruh baris pada file laporan APOS gagal divalidasi.',
      422,
      rowErrors.slice(0, 50),
    );
  }

  // 7. Bersihkan record upload_batches lama yang berstatus failed (jika ada) agar upload ulang tidak bentrok constraint file_hash
  if (failedBatchIds.length > 0) {
    const { error: cleanupError } = await supabase
      .from('upload_batches')
      .delete()
      .in('id', failedBatchIds);

    if (cleanupError) {
      console.warn('[processSalesUpload] Failed batch cleanup warning:', cleanupError);
    }
  }

  // 8. Simpan batch valid ke upload_batches & baris valid ke daily_sales
  const { data: createdBatch, error: batchInsertError } = await supabase
    .from('upload_batches')
    .insert({
      uploaded_by: userId,
      file_name: file.name,
      format,
      file_hash: fileHash,
      total_rows: totalRows,
      error_rows: invalidRowCount,
      validation_status: invalidRowCount > 0 ? 'partial' : 'valid',
    })
    .select(
      'id, file_name, format, total_rows, error_rows, uploaded_at, uploaded_by',
    )
    .single();

  if (batchInsertError || !createdBatch) {
    console.error('[processSalesUpload] Batch insert error:', batchInsertError);
    throw new UploadServiceError(
      'INTERNAL_ERROR',
      'Gagal menyimpan metadata batch upload ke database.',
      500,
    );
  }

  const salesPayload: Database['public']['Tables']['daily_sales']['Insert'][] =
    validRows.map((row) => ({
      upload_id: createdBatch.id,
      menu_id: row.menu_id,
      sale_date: row.sale_date,
      quantity: row.quantity,
      revenue: row.revenue,
      status: row.status,
      refund_reason: row.refund_reason,
    }));

  const { error: salesInsertError } = await supabase
    .from('daily_sales')
    .upsert(salesPayload, { onConflict: 'sale_date,menu_id,status' });

  if (salesInsertError) {
    console.error('[processSalesUpload] Sales insert error:', salesInsertError);
    // Rollback batch jika gagal menyimpan daily_sales agar file_hash tidak terkunci
    const { error: rollbackError } = await supabase
      .from('upload_batches')
      .delete()
      .eq('id', createdBatch.id);

    if (rollbackError) {
      console.error('[processSalesUpload] Batch rollback error:', rollbackError);
    }

    if (salesInsertError.code === '23505') {
      throw new UploadServiceError(
        'CONFLICT',
        'Data penjualan untuk tanggal dan menu tersebut sudah tercatat di database.',
        409,
      );
    }

    throw new UploadServiceError(
      'INTERNAL_ERROR',
      `Gagal menyimpan baris penjualan ke database: ${salesInsertError.message}`,
      500,
    );
  }

  return {
    batchId: createdBatch.id,
    fileName: createdBatch.file_name,
    format: createdBatch.format,
    totalRows: createdBatch.total_rows,
    errorRows: createdBatch.error_rows,
    processedRows: createdBatch.total_rows - createdBatch.error_rows,
    uploadedAt: createdBatch.uploaded_at,
    uploadedBy: createdBatch.uploaded_by,
  };
}
