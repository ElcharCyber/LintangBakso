import { z } from 'zod';

const refreshSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') {
      return false;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true') return true;
      if (normalized === 'false') return false;
      return value;
    }

    return value;
  },
  z.boolean({
    message: 'Parameter refresh harus bernilai true atau false.',
  }),
);

export const trendsQuerySchema = z.object({
  refresh: refreshSchema,
});

export type TrendsQueryInput = z.infer<typeof trendsQuerySchema>;

export function validateTrendsQuery(data: unknown) {
  return trendsQuerySchema.safeParse(data);
}
