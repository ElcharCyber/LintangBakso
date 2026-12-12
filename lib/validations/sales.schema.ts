import { z } from 'zod';

// ==========================================
// VALIDASI TANGGAL (YYYY-MM-DD)
// ==========================================

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return (
      !Number.isNaN(date.getTime()) &&
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, 'Tanggal tidak valid.');

// ==========================================
// VALIDASI QUERY GET /api/sales
// ==========================================

const positiveIntQuerySchema = (label: string, max?: number) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === null || value === '') {
        return undefined;
      }

      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!/^\d+$/.test(trimmed)) {
          return Number.NaN;
        }
        return Number(trimmed);
      }

      return value;
    },
    max !== undefined
      ? z
          .number({ message: `${label} harus berupa bilangan bulat.` })
          .int(`${label} harus berupa bilangan bulat.`)
          .min(1, `${label} minimal 1.`)
          .max(max, `${label} maksimal ${max}.`)
          .optional()
      : z
          .number({ message: `${label} harus berupa bilangan bulat.` })
          .int(`${label} harus berupa bilangan bulat.`)
          .min(1, `${label} minimal 1.`)
          .optional(),
  );

export const salesQuerySchema = z
  .object({
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
    category: z
      .enum(['bakso', 'pelengkap', 'minuman'], {
        message: 'Kategori menu harus bakso, pelengkap, atau minuman.',
      })
      .optional(),
    page: positiveIntQuerySchema('Halaman (page)'),
    limit: positiveIntQuerySchema('Batas data (limit)', 500),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate <= data.endDate;
      }
      return true;
    },
    {
      message: 'startDate tidak boleh lebih besar dari endDate.',
      path: ['startDate'],
    },
  );

export type SalesQueryInput = z.infer<typeof salesQuerySchema>;

export function validateSalesQuery(data: unknown) {
  return salesQuerySchema.safeParse(data);
}

// ==========================================
// VALIDASI FILE UPLOAD APOS
// ==========================================

const salesFileSchema = z
  .instanceof(File, {
    message: 'File laporan penjualan wajib diunggah.',
  })
  .refine(
    (file) => file.size > 0,
    'File yang diunggah tidak boleh kosong.',
  )
  .refine(
    (file) => file.size <= 15 * 1024 * 1024,
    'Ukuran file maksimal 15 MB.',
  )
  .refine(
    (file) => {
      const extension = file.name.split('.').pop()?.toLowerCase();

      return extension === 'csv' || extension === 'xlsx';
    },
    'Format file harus CSV atau XLSX.',
  );

// ==========================================
// SKEMA UPLOAD PENJUALAN
// ==========================================

export const salesUploadSchema = z.object({
  file: salesFileSchema,
  reportDate: isoDateSchema,
});

export function validateSalesUpload(data: unknown) {
  return salesUploadSchema.safeParse(data);
}

// ==========================================
// TYPE DATA UPLOAD
// ==========================================

export type SalesUploadFormValues = z.infer<typeof salesUploadSchema>;
