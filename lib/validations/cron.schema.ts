import { z } from 'zod';

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format targetDate harus YYYY-MM-DD.')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return (
      !Number.isNaN(date.getTime()) &&
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, 'targetDate tidak valid.');

export const cronDailyProcessingSchema = z.object({
  targetDate: isoDateSchema.optional(),
  forceRerun: z
    .boolean({
      message: 'forceRerun harus berupa nilai boolean.',
    })
    .optional()
    .default(false),
});

export type CronDailyProcessingInput = z.infer<
  typeof cronDailyProcessingSchema
>;

export function validateCronDailyProcessing(data: unknown) {
  return cronDailyProcessingSchema.safeParse(data);
}
