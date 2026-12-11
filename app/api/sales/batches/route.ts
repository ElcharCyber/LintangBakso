import { apiError, apiSuccess, requireRole } from '@/lib/api-helpers';
import type { SalesUploadResult } from '@/lib/types';

type UploadBatchRow = {
  id: string;
  uploaded_by: string;
  file_name: string;
  format: 'csv' | 'xlsx';
  total_rows: number;
  error_rows: number;
  uploaded_at: string;
};

export async function GET() {
  const auth = await requireRole(['owner']);

  if (auth.error) {
    return auth.error;
  }

  try {
    const { data, error } = await auth.supabase
      .from('upload_batches')
      .select(
        'id, uploaded_by, file_name, format, total_rows, error_rows, uploaded_at',
      )
      .order('uploaded_at', { ascending: false });

    if (error) {
      console.error('[GET /api/sales/batches] Query error:', error);
      return apiError(
        'INTERNAL_ERROR',
        'Gagal mengambil riwayat upload penjualan.',
        500,
      );
    }

    const history = ((data ?? []) as unknown as UploadBatchRow[]).map(
      (row): SalesUploadResult => ({
        batchId: row.id,
        fileName: row.file_name,
        format: row.format,
        totalRows: row.total_rows,
        errorRows: row.error_rows,
        processedRows: row.total_rows - row.error_rows,
        uploadedAt: row.uploaded_at,
        uploadedBy: row.uploaded_by,
      }),
    );

    return apiSuccess(
      history,
      'Riwayat upload penjualan berhasil diambil',
      200,
    );
  } catch (error) {
    console.error(
      '[GET /api/sales/batches] Unexpected error:',
      error,
    );
    return apiError(
      'INTERNAL_ERROR',
      'Terjadi kesalahan server saat mengambil riwayat upload.',
      500,
    );
  }
}
