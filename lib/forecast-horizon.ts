const FORECAST_HORIZON_STORAGE_KEY = 'bl_forecast_horizon_days';
const SHOPPING_SYNCED_HORIZON_KEY = 'bl_shopping_synced_horizon_days';

export type ForecastHorizonDays = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const FORECAST_HORIZON_OPTIONS: ReadonlyArray<{
  value: ForecastHorizonDays;
  label: string;
}> = [
  { value: 1, label: 'Besok (1 Hari)' },
  { value: 2, label: '2 Hari ke Depan' },
  { value: 3, label: '3 Hari ke Depan' },
  { value: 4, label: '4 Hari ke Depan' },
  { value: 5, label: '5 Hari ke Depan' },
  { value: 6, label: '6 Hari ke Depan' },
  { value: 7, label: '7 Hari ke Depan' },
];

export function clampForecastHorizon(value: unknown, fallback: ForecastHorizonDays = 1): ForecastHorizonDays {
  const num = Number(value);
  if (Number.isInteger(num) && num >= 1 && num <= 7) {
    return num as ForecastHorizonDays;
  }
  return fallback;
}

export function readStoredForecastHorizon(
  fallback: ForecastHorizonDays = 1,
): ForecastHorizonDays {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(FORECAST_HORIZON_STORAGE_KEY);
    if (!raw) return fallback;
    return clampForecastHorizon(raw, fallback);
  } catch {
    return fallback;
  }
}

export function writeStoredForecastHorizon(days: ForecastHorizonDays): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FORECAST_HORIZON_STORAGE_KEY, String(days));
  } catch {
    // Abaikan jika localStorage dibatasi browser
  }
}

export function readSyncedShoppingHorizon(): ForecastHorizonDays | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SHOPPING_SYNCED_HORIZON_KEY);
    if (!raw) return null;
    return clampForecastHorizon(raw, 1);
  } catch {
    return null;
  }
}

export function writeSyncedShoppingHorizon(days: ForecastHorizonDays): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHOPPING_SYNCED_HORIZON_KEY, String(days));
  } catch {
    // Abaikan jika localStorage dibatasi browser
  }
}
