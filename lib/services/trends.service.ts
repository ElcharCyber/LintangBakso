import { apiRequestWithMeta } from '@/lib/api';
import type { ApiRequestResult } from '@/lib/api';
import type { MarketTrendsData } from '@/lib/types';

const TRENDS_ENDPOINT = '/api/trends';

/**
 * Mengambil data market trends beserta metadata response.
 * GET /api/trends
 */
export async function getMarketTrends(
  refresh?: boolean,
  forceRefresh?: boolean,
): Promise<ApiRequestResult<MarketTrendsData>> {
  const params = new URLSearchParams();

  if (refresh === true) {
    params.set('refresh', 'true');
  }

  if (forceRefresh === true) {
    params.set('force_refresh', 'true');
  }

  const query = params.toString();
  const url = query ? `${TRENDS_ENDPOINT}?${query}` : TRENDS_ENDPOINT;

  return apiRequestWithMeta<MarketTrendsData>(url, {
    method: 'GET',
    cache: 'no-store',
  });
}
