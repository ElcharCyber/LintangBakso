import { z } from 'zod';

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

/**
 * Validasi query parameter GET /api/inventory.
 */
export const inventoryQuerySchema = z.object({
  category: z
    .enum(['daging', 'bumbu', 'tepung', 'sayuran', 'kemasan', 'lainnya'], {
      message: 'Kategori bahan baku tidak valid.',
    })
    .optional(),
  status: z
    .enum(['aman', 'menipis', 'habis'], {
      message: 'Status stok harus aman, menipis, atau habis.',
    })
    .optional(),
});

export type InventoryQueryInput = z.infer<typeof inventoryQuerySchema>;

export function validateInventoryQuery(data: unknown) {
  return inventoryQuerySchema.safeParse(data);
}

/**
 * Validasi satu bahan baku yang dicatat dalam stok opname harian.
 */
export const dailyInventoryItemSchema = z.object({
  ingredientId: z
    .string()
    .trim()
    .min(1, 'ID bahan baku wajib diisi')
    .uuid('ID bahan baku harus berupa UUID yang valid'),

  physicalStock: z
    .number()
    .finite('Stok harus berupa angka yang valid')
    .nonnegative('Stok fisik tidak boleh negatif'),

  notes: z
    .string()
    .trim()
    .max(500, 'Catatan maksimal 500 karakter')
    .optional(),
});

/**
 * Validasi seluruh input stok fisik harian.
 */
export const dailyInventorySchema = z.object({
  date: isoDateSchema,

  items: z
    .array(dailyInventoryItemSchema)
    .min(1, 'Minimal satu bahan baku harus dicatat'),
});

/**
 * Tipe data input stok fisik.
 */
export type DailyInventoryItemInput = z.infer<
  typeof dailyInventoryItemSchema
>;

export type DailyInventoryInput = z.infer<typeof dailyInventorySchema>;

/**
 * Fungsi untuk memvalidasi input stok fisik.
 */
export function validateDailyInventory(data: unknown) {
  return dailyInventorySchema.safeParse(data);
}
