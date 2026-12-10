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

export const shoppingQuerySchema = z.object({
  date: isoDateSchema.optional(),
  status: z
    .enum(['all', 'pending', 'purchased'], {
      message: 'Status filter belanja harus all, pending, atau purchased.',
    })
    .default('all'),
});

export type ShoppingQueryInput = z.infer<typeof shoppingQuerySchema>;

export function validateShoppingQuery(data: unknown) {
  return shoppingQuerySchema.safeParse(data);
}

export const shoppingItemIdSchema = z
  .string()
  .trim()
  .uuid('ID item belanja harus berupa UUID yang valid.');

export function validateShoppingItemId(id: unknown) {
  return shoppingItemIdSchema.safeParse(id);
}

export const shoppingUpdateSchema = z.object({
  isPurchased: z.boolean({
    message: 'Field isPurchased harus berupa nilai boolean.',
  }),
});

export type ShoppingUpdateInput = z.infer<typeof shoppingUpdateSchema>;

export function validateShoppingUpdate(data: unknown) {
  return shoppingUpdateSchema.safeParse(data);
}
