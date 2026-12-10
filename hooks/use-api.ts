
'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ApiRequestResult, ApiResponseMeta } from '@/lib/api';

export function useApiQuery<T>(
  fetcher: () => Promise<ApiRequestResult<T>>,
) {
  const [data, setData] = useState<T | null>(null);
  const [meta, setMeta] = useState<ApiResponseMeta | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetcher();

      setData(result.data);
      setMeta(result.meta);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, [fetcher]);

  useEffect(() => {
    let active = true;

    const loadInitialData = async () => {
      try {
        const result = await fetcher();

        if (!active) return;

        setData(result.data);
        setMeta(result.meta);
        setLastUpdated(new Date());
      } catch (e) {
        if (!active) return;

        setError(e instanceof Error ? e.message : 'Terjadi kesalahan.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadInitialData();

    return () => {
      active = false;
    };
  }, [fetcher]);

  return {
    data,
    error,
    loading,
    lastUpdated,
    isFallback: meta?.isFallback ?? false,
    fallbackReason: meta?.fallbackReason,
    isEmpty: !loading && !error && data === null,
    reload,
  };
}
