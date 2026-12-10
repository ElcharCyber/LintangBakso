import { z } from 'zod';

const daysSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') {
      return 7;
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
  z
    .number({ message: 'Parameter days harus berupa bilangan bulat positif.' })
    .int('Parameter days harus berupa bilangan bulat.')
    .min(1, 'Parameter days minimal 1 hari.')
    .max(90, 'Parameter days maksimal 90 hari.'),
);

export const forecastingQuerySchema = z.object({
  days: daysSchema,
});

export type ForecastingQueryInput = z.infer<typeof forecastingQuerySchema>;

export function validateForecastingQuery(data: unknown) {
  return forecastingQuerySchema.safeParse(data);
}
