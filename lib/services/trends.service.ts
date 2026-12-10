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
): Promise<ApiRequestResult<MarketTrendsData>> {
  const url = refresh === true ? `${TRENDS_ENDPOINT}?refresh=true` : TRENDS_ENDPOINT;

  return apiRequestWithMeta<MarketTrendsData>(url, {
    method: 'GET',
    cache: 'no-store',
  });
}
