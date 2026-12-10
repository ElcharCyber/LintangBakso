'use client';

import { useCallback } from 'react';
import { useApiQuery } from '@/hooks/use-api';
import { getForecastingWithMeta } from '@/lib/services/forecasting.service';

export function useForecasting(days = 7) {
  const fetcher = useCallback(() => getForecastingWithMeta(days), [days]);
  return useApiQuery(fetcher);
}