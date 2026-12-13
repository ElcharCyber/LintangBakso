
import {
  apiRequest,
  apiRequestWithMeta,
} from '@/lib/api';
import type {
  ApiRequestResult,
} from '@/lib/api';
import type {
  ForecastingData,
} from '@/lib/types';

const FORECASTING_ENDPOINT = '/api/forecasting';

export async function getForecasting(
  days = 7,
): Promise<ForecastingData> {
  const query = new URLSearchParams({
    days: String(days),
  });

  return apiRequest<ForecastingData>(
    `${FORECASTING_ENDPOINT}?${query.toString()}`,
    {
      method: 'GET',
      cache: 'no-store',
    },
  );
}

export async function getOperationalForecasting(
  days = 7,
): Promise<ForecastingData> {
  const query = new URLSearchParams({
    days: String(days),
    scope: 'operations',
  });

  return apiRequest<ForecastingData>(
    `${FORECASTING_ENDPOINT}?${query.toString()}`,
    {
      method: 'GET',
      cache: 'no-store',
    },
  );
}

export async function getForecastingWithMeta(
  days = 7,
): Promise<ApiRequestResult<ForecastingData>> {
  const query = new URLSearchParams({
    days: String(days),
  });

  return apiRequestWithMeta<ForecastingData>(
    `${FORECASTING_ENDPOINT}?${query.toString()}`,
    {
      method: 'GET',
      cache: 'no-store',
    },
  );
}
