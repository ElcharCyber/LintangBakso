
import { apiRequest, apiRequestWithMeta } from '@/lib/api';
import type { ApiRequestResult } from '@/lib/api';
import type {
  MenuCategory,
  SalesData,
  SalesUploadDetail,
  SalesUploadDetailRow,
  SalesUploadResult,
  SalesUploadRowUpdate,
} from '@/lib/types';

const SALES_ENDPOINT = '/api/sales';
const SALES_UPLOAD_ENDPOINT = '/api/sales/upload';
const SALES_BATCHES_ENDPOINT = '/api/sales/batches';

export interface SalesQueryParams {
  startDate?: string;
  endDate?: string;
  category?: MenuCategory;
  page?: number;
  limit?: number;
}

// Membuat URL penjualan berdasarkan parameter filter.
function buildSalesUrl(params: SalesQueryParams = {}): string {
  const query = new URLSearchParams();

  if (params.startDate) query.set('startDate', params.startDate);
  if (params.endDate) query.set('endDate', params.endDate);
  if (params.category) query.set('category', params.category);

  if (params.page !== undefined) {
    query.set('page', String(params.page));
  }

  if (params.limit !== undefined) {
    query.set('limit', String(params.limit));
  }

  const queryString = query.toString();

  return queryString
    ? `${SALES_ENDPOINT}?${queryString}`
    : SALES_ENDPOINT;
}

// Mengambil data penjualan berdasarkan filter.
export async function getSales(
  params: SalesQueryParams = {},
): Promise<SalesData> {
  return apiRequest<SalesData>(buildSalesUrl(params), {
    method: 'GET',
    cache: 'no-store',
  });
}

// Mengambil data penjualan beserta metadata response API.
export async function getSalesWithMeta(
  params: SalesQueryParams = {},
): Promise<ApiRequestResult<SalesData>> {
  return apiRequestWithMeta<SalesData>(buildSalesUrl(params), {
    method: 'GET',
    cache: 'no-store',
  });
}

// Upload laporan penjualan APOS.
export async function uploadSalesFile(
  file: File,
  reportDate: string,
): Promise<SalesUploadResult> {
  if (file.size === 0) {
    throw new Error('File yang dipilih kosong.');
  }

  const maxFileSize = 15 * 1024 * 1024;

  if (file.size > maxFileSize) {
    throw new Error('Ukuran file maksimal 15 MB.');
  }

  const fileExtension = file.name.split('.').pop()?.toLowerCase();

  if (fileExtension !== 'csv' && fileExtension !== 'xlsx') {
    throw new Error('Format file harus CSV atau XLSX.');
  }

  if (!reportDate || !/^\d{4}-\d{2}-\d{2}$/.test(reportDate)) {
    throw new Error(
      'Tanggal laporan harus diisi dengan format YYYY-MM-DD.',
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('reportDate', reportDate);

  return apiRequest<SalesUploadResult>(SALES_UPLOAD_ENDPOINT, {
    method: 'POST',
    body: formData,
  });
}

export async function getSalesUploadHistory(): Promise<
  SalesUploadResult[]
> {
  return apiRequest<SalesUploadResult[]>(SALES_BATCHES_ENDPOINT, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function getSalesUploadDetail(
  batchId: string,
): Promise<SalesUploadDetail> {
  return apiRequest<SalesUploadDetail>(
    `${SALES_BATCHES_ENDPOINT}/${encodeURIComponent(batchId)}`,
    {
      method: 'GET',
      cache: 'no-store',
    },
  );
}

export async function updateSalesUploadRow(
  batchId: string,
  rowId: string,
  payload: SalesUploadRowUpdate,
): Promise<SalesUploadDetailRow> {
  return apiRequest<SalesUploadDetailRow>(
    `${SALES_BATCHES_ENDPOINT}/${encodeURIComponent(batchId)}/${encodeURIComponent(rowId)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
}
