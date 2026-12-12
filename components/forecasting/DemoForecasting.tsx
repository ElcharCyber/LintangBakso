'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MenuCategory, SalesData } from '@/lib/types';
import { getMenuCategory } from '@/lib/menu-categories';
import { formatCurrency } from '@/lib/utils';

interface DemoForecastRow {
  date: string;
  item_name: string;
  model_used: string;
  forecast_mean: string | number;
  estimated_revenue: string | number;
  p80_daily_share: string | number;
  p90_daily_share: string | number;
  weekly_p80_ceil: string | number;
  weekly_p90_ceil: string | number;
  is_inactive: string | boolean;
  category: MenuCategory;
}

interface DemoForecastingProps {
  data: DemoForecastRow[];
  salesData: SalesData | null;
  salesError: string;
  onRefresh: () => void;
}

interface ChartDatum {
  date: string;
  actualQuantity: number | null;
  forecastQuantity: number | null;
  actualRevenue: number | null;
  forecastRevenue: number | null;
}

interface TableDatum {
  date: string;
  menuName: string;
  category: MenuCategory;
  modelUsed: string;
  actualQuantity: number | null;
  forecastQuantity: number | null;
  actualRevenue: number | null;
  forecastRevenue: number | null;
  kitchenStockRecommendation: string;
  operationalStatus: 'darurat' | 'perlu-dipersiapkan' | 'aman';
  preparationQuantity: number;
}

type ForecastPeriod = 'all' | '7days' | '30days' | 'custom';
type OperationalStatusFilter = 'all' | TableDatum['operationalStatus'];
type DetailMetricFilter = 'all' | 'portion' | 'revenue';

function toNumber(value: string | number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isInactive(value: string | boolean) {
  return value === true || String(value).toLowerCase() === 'true';
}

function numberFormat(value: number) {
  return new Intl.NumberFormat('id-ID').format(Math.round(value));
}

function formatDate(value: string, withYear = false) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: withYear ? 'long' : undefined,
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' as const } : {}),
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`));
}

function formatPeriod(start: string, end: string) {
  if (!start || !end) return 'Periode belum tersedia';

  return `${formatDate(start)} – ${formatDate(end, true)}`;
}

function normalizeMenuName(value: string) {
  return value.trim().toLowerCase();
}

function getCategoryLabel(category: MenuCategory) {
  return {
    bakso: 'Bakso',
    bundle_package: 'Bundle Package',
    gorengan: 'Gorengan',
    ice_cream_aice: 'Ice Cream Aice',
    mie: 'Mie',
    minuman: 'Minuman',
    tambahan: 'Tambahan',
    uncategorized: 'Uncategorized',
  }[category];
}

function getOperationalStatus(
  forecastQuantity: number | null,
  averageActualQuantity: number,
): {
  operationalStatus: TableDatum['operationalStatus'];
  preparationQuantity: number;
} {
  if (!forecastQuantity || forecastQuantity <= 0) {
    return {
      operationalStatus: 'aman',
      preparationQuantity: 0,
    };
  }

  const preparationQuantity = Math.max(20, Math.ceil(forecastQuantity));

  if (averageActualQuantity > 0 && forecastQuantity > averageActualQuantity * 1.5) {
    return {
      operationalStatus: 'darurat',
      preparationQuantity,
    };
  }

  return {
    operationalStatus: 'perlu-dipersiapkan',
    preparationQuantity,
  };
}

export default function DemoForecasting({
  data,
  salesData,
  salesError,
  onRefresh,
}: DemoForecastingProps) {
  const [draftMenuSearch, setDraftMenuSearch] = useState('');
  const [draftCategory, setDraftCategory] = useState<
    MenuCategory | 'all'
  >('all');
  const [draftPeriod, setDraftPeriod] =
    useState<ForecastPeriod>('all');
  const [draftStartDate, setDraftStartDate] = useState('');
  const [draftEndDate, setDraftEndDate] = useState('');
  const [menuSearch, setMenuSearch] = useState('');
  const [category, setCategory] = useState<MenuCategory | 'all'>('all');
  const [period, setPeriod] = useState<ForecastPeriod>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [draftOperationalStatus, setDraftOperationalStatus] =
    useState<OperationalStatusFilter>('all');
  const [operationalStatus, setOperationalStatus] =
    useState<OperationalStatusFilter>('all');
  const [draftDetailMetric, setDraftDetailMetric] =
    useState<DetailMetricFilter>('all');
  const [detailMetric, setDetailMetric] =
    useState<DetailMetricFilter>('all');
  const [filterNotice, setFilterNotice] = useState(false);

  const summary = useMemo(() => {
    const forecastDailyMap = new Map<
      string,
      { date: string; quantity: number; menus: Set<string> }
    >();
    const menuMap = new Map<
      string,
      { name: string; total: number; inactive: boolean }
    >();
    const modelCounts = new Map<string, number>();

    data.forEach((row) => {
      const quantity = toNumber(row.forecast_mean);
      const inactive = isInactive(row.is_inactive);
      const day = forecastDailyMap.get(row.date) ?? {
        date: row.date,
        quantity: 0,
        menus: new Set<string>(),
      };

      if (!inactive) {
        day.quantity += quantity;
        day.menus.add(row.item_name);
      }

      forecastDailyMap.set(row.date, day);

      const menu = menuMap.get(row.item_name) ?? {
        name: row.item_name,
        total: 0,
        inactive,
      };

      menu.total += quantity;
      menuMap.set(row.item_name, menu);

      if (!inactive) {
        modelCounts.set(
          row.model_used,
          (modelCounts.get(row.model_used) ?? 0) + 1,
        );
      }
    });

    const forecastDaily = Array.from(forecastDailyMap.values())
      .map((day) => ({
        date: day.date,
        quantity: day.quantity,
        menuCount: day.menus.size,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const actualDailyMap = new Map<
      string,
      { date: string; quantity: number; revenue: number }
    >();
    const actualMenuMap = new Map<
      string,
      {
        quantity: number;
        revenue: number;
        category: MenuCategory;
        dates: Set<string>;
      }
    >();

    salesData?.sales.forEach((sale) => {
      const date = sale.date.slice(0, 10);
      const normalizedMenuName = normalizeMenuName(sale.menuName);
      const day = actualDailyMap.get(date) ?? {
        date,
        quantity: 0,
        revenue: 0,
      };

      day.quantity += sale.quantity;
      day.revenue += sale.revenue;
      actualDailyMap.set(date, day);

      const menu = actualMenuMap.get(normalizedMenuName) ?? {
        quantity: 0,
        revenue: 0,
        category: getMenuCategory(sale.menuName),
        dates: new Set<string>(),
      };

      menu.quantity += sale.quantity;
      menu.revenue += sale.revenue;
      menu.dates.add(date);
      actualMenuMap.set(normalizedMenuName, menu);
    });

    const actualDaily = Array.from(actualDailyMap.values()).sort(
      (a, b) => a.date.localeCompare(b.date),
    );
    const actualTotalQuantity = actualDaily.reduce(
      (total, day) => total + day.quantity,
      0,
    );
    const actualTotalRevenue = actualDaily.reduce(
      (total, day) => total + day.revenue,
      0,
    );
    const averageRevenuePerPortion =
      actualTotalQuantity > 0
        ? actualTotalRevenue / actualTotalQuantity
        : 0;

    const detailMap = new Map<string, TableDatum>();

    salesData?.sales.forEach((sale) => {
      const date = sale.date.slice(0, 10);
      const normalizedMenuName = normalizeMenuName(sale.menuName);
      const key = `${date}-${normalizedMenuName}`;
      const category = getMenuCategory(sale.menuName);
      const existing = detailMap.get(key);

      detailMap.set(key, {
        date,
        menuName: sale.menuName,
        category,
        modelUsed: '',
        actualQuantity:
          (existing?.actualQuantity ?? 0) + sale.quantity,
        forecastQuantity: existing?.forecastQuantity ?? null,
        actualRevenue:
          (existing?.actualRevenue ?? 0) + sale.revenue,
        forecastRevenue: existing?.forecastRevenue ?? null,
        kitchenStockRecommendation:
          existing?.kitchenStockRecommendation ?? '',
        operationalStatus:
          existing?.operationalStatus ?? 'aman',
        preparationQuantity:
          existing?.preparationQuantity ?? 0,
      });
    });

    data.forEach((row) => {
      if (isInactive(row.is_inactive)) return;

      const date = row.date.slice(0, 10);
      const normalizedMenuName = normalizeMenuName(row.item_name);
      const key = `${date}-${normalizedMenuName}`;
      const forecastQuantity = toNumber(row.forecast_mean);
      const existing = detailMap.get(key);
      const actualMenu = actualMenuMap.get(normalizedMenuName);
      const averageActualQuantity =
        actualMenu && actualMenu.dates.size > 0
          ? actualMenu.quantity / actualMenu.dates.size
          : 0;
      const forecastRevenue =
        toNumber(row.estimated_revenue) > 0
          ? toNumber(row.estimated_revenue)
          : averageRevenuePerPortion > 0
            ? forecastQuantity * averageRevenuePerPortion
            : null;
      const operationalStatus = getOperationalStatus(
        forecastQuantity,
        averageActualQuantity,
      );

      detailMap.set(key, {
        date,
        menuName: row.item_name,
        category: row.category,
        modelUsed: row.model_used,
        actualQuantity: existing?.actualQuantity ?? null,
        forecastQuantity,
        actualRevenue: existing?.actualRevenue ?? null,
        forecastRevenue,
        kitchenStockRecommendation:
          forecastQuantity <= 0 ||
          operationalStatus.operationalStatus === 'aman'
            ? 'Tidak ada'
            : `Siapkan bahan untuk ${numberFormat(
                operationalStatus.preparationQuantity,
              )} porsi`,
        operationalStatus: operationalStatus.operationalStatus,
        preparationQuantity: operationalStatus.preparationQuantity,
      });
    });

    const tableData = Array.from(detailMap.values()).sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.menuName.localeCompare(b.menuName),
    );

    const totalQuantity = forecastDaily.reduce(
      (total, day) => total + day.quantity,
      0,
    );
    const totalForecastRevenue = forecastDaily.reduce((total, day) => {
      const dayRevenue = data
        .filter(
          (row) =>
            row.date.slice(0, 10) === day.date &&
            !isInactive(row.is_inactive),
        )
        .reduce((sum, row) => {
          const directRevenue = toNumber(row.estimated_revenue);
          if (directRevenue > 0) return sum + directRevenue;

          return (
            sum +
            toNumber(row.forecast_mean) * averageRevenuePerPortion
          );
        }, 0);
      return total + dayRevenue;
    }, 0);
    const estimatedWasteLoss = totalForecastRevenue * 0.1;

    const peakDay = [...forecastDaily].sort(
      (a, b) => b.quantity - a.quantity,
    )[0];
    const dominantModel = Array.from(modelCounts.entries()).sort(
      (a, b) => b[1] - a[1],
    )[0]?.[0] ?? '-';
    const modelNames = Array.from(modelCounts.keys()).sort();
    const forecastStart = forecastDaily[0]?.date ?? '';
    const forecastEnd =
      forecastDaily[forecastDaily.length - 1]?.date ?? '';

    return {
      forecastDaily,
      menus: Array.from(menuMap.values()),
      totalQuantity,
      totalForecastRevenue,
      estimatedWasteLoss,
      averageRevenuePerPortion,
      peakDay,
      dominantModel,
      modelNames,
      forecastPeriod: formatPeriod(forecastStart, forecastEnd),
      tableData,
      menuNames: Array.from(
        new Set(tableData.map((row) => row.menuName)),
      ).sort(),
    };
  }, [data, salesData]);

  const filteredTableData = useMemo(() => {
    const normalizedSearch = normalizeMenuName(menuSearch);
    let rows = summary.tableData.filter(
      (row) =>
        (category === 'all' || row.category === category) &&
        (operationalStatus === 'all' ||
          row.operationalStatus === operationalStatus) &&
        (!normalizedSearch ||
          normalizeMenuName(row.menuName).includes(normalizedSearch)),
    );

    if (period === 'custom') {
      rows = rows.filter(
        (row) =>
          (!startDate || row.date >= startDate) &&
          (!endDate || row.date <= endDate),
      );
    } else if (period === '7days' || period === '30days') {
      const uniqueDates = Array.from(
        new Set(rows.map((row) => row.date)),
      )
        .sort()
        .reverse();
      const limit = period === '7days' ? 7 : 30;
      const selectedDates = new Set(uniqueDates.slice(0, limit));
      rows = rows.filter((row) => selectedDates.has(row.date));
    }

    return rows;
  }, [
    category,
    endDate,
    menuSearch,
    operationalStatus,
    period,
    startDate,
    summary.tableData,
  ]);

  const filteredChartData = useMemo<ChartDatum[]>(() => {
    const chartMap = new Map<
      string,
      {
        date: string;
        actualQuantity: number;
        forecastQuantity: number;
        actualRevenue: number;
        forecastRevenue: number;
        hasActualQuantity: boolean;
        hasForecastQuantity: boolean;
        hasActualRevenue: boolean;
        hasForecastRevenue: boolean;
      }
    >();

    filteredTableData.forEach((row) => {
      const actualCurrent = chartMap.get(row.date) ?? {
        date: row.date,
        actualQuantity: 0,
        forecastQuantity: 0,
        actualRevenue: 0,
        forecastRevenue: 0,
        hasActualQuantity: false,
        hasForecastQuantity: false,
        hasActualRevenue: false,
        hasForecastRevenue: false,
      };

      if (row.actualQuantity !== null) {
        actualCurrent.actualQuantity += row.actualQuantity;
        actualCurrent.hasActualQuantity = true;
      }

      if (row.forecastQuantity !== null) {
        const forecastCurrent = chartMap.get(row.date) ?? {
          date: row.date,
          actualQuantity: 0,
          forecastQuantity: 0,
          actualRevenue: 0,
          forecastRevenue: 0,
          hasActualQuantity: false,
          hasForecastQuantity: false,
          hasActualRevenue: false,
          hasForecastRevenue: false,
        };

        forecastCurrent.forecastQuantity += row.forecastQuantity;
        forecastCurrent.hasForecastQuantity = true;
        chartMap.set(row.date, forecastCurrent);
      }

      if (row.actualRevenue !== null) {
        actualCurrent.actualRevenue += row.actualRevenue;
        actualCurrent.hasActualRevenue = true;
      }

      if (row.forecastRevenue !== null) {
        const forecastCurrent = chartMap.get(row.date) ?? {
          date: row.date,
          actualQuantity: 0,
          forecastQuantity: 0,
          actualRevenue: 0,
          forecastRevenue: 0,
          hasActualQuantity: false,
          hasForecastQuantity: false,
          hasActualRevenue: false,
          hasForecastRevenue: false,
        };

        forecastCurrent.forecastRevenue += row.forecastRevenue;
        forecastCurrent.hasForecastRevenue = true;
        chartMap.set(row.date, forecastCurrent);
      }

      chartMap.set(row.date, actualCurrent);
    });

    return Array.from(chartMap.values())
      .map((row) => ({
        date: row.date,
        actualQuantity: row.hasActualQuantity
          ? row.actualQuantity
          : null,
        forecastQuantity: row.hasForecastQuantity
          ? row.forecastQuantity
          : null,
        actualRevenue: row.hasActualRevenue
          ? row.actualRevenue
          : null,
        forecastRevenue: row.hasForecastRevenue
          ? row.forecastRevenue
          : null,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredTableData]);

  const applyFilters = () => {
    setMenuSearch(draftMenuSearch);
    setCategory(draftCategory);
    setPeriod(draftPeriod);
    setStartDate(draftStartDate);
    setEndDate(draftEndDate);
    setOperationalStatus(draftOperationalStatus);
    setDetailMetric(draftDetailMetric);
    setFilterNotice(true);
  };

  const cards = [
    {
      title: 'Total Permintaan',
      value: `${numberFormat(summary.totalQuantity)} porsi`,
      description: `Prediksi 7 hari • ${summary.forecastPeriod}`,
      icon: ChartNoAxesCombined,
    },
    {
      title: 'Prediksi Kerugian Food Waste',
      value:
        summary.totalForecastRevenue > 0
          ? formatCurrency(summary.estimatedWasteLoss)
          : 'Belum tersedia',
      description:
        summary.totalForecastRevenue > 0
          ? 'Estimasi 10% dari omzet proyeksi DS'
          : 'Data omzet proyeksi belum tersedia',
      icon: TriangleAlert,
    },
    {
      title: 'Hari Puncak',
      value: summary.peakDay
        ? formatDate(summary.peakDay.date, true)
        : '-',
      description: summary.peakDay
        ? `${numberFormat(summary.peakDay.quantity)} porsi diproyeksikan`
        : 'Data belum tersedia',
      icon: CalendarDays,
    },
    {
      title: 'Perkiraan Omzet Proyeksi',
      value:
        summary.totalForecastRevenue > 0
          ? formatCurrency(summary.totalForecastRevenue)
          : 'Belum tersedia',
      description:
        summary.totalForecastRevenue > 0
          ? 'Diambil langsung dari hasil proyeksi DS'
          : 'Data omzet proyeksi belum tersedia',
      icon: CircleDollarSign,
    },
  ];

  return (
    <div className="forecast-content">
      <section className="forecast-status-row">
        <div className="forecast-status-chip">
          <span className="forecast-status-dot" />
          Data Demo Hasil Riset Data Science
        </div>
        <div className="forecast-status-chip">
          <CalendarDays size={14} />
          Periode proyeksi: {summary.forecastPeriod}
        </div>
        <div className="forecast-status-chip">
          <Activity size={14} />
          Model: {summary.modelNames.join(', ') || 'Tidak tersedia'}
        </div>
        {salesError && (
          <div className="forecast-status-chip forecast-status-chip--warning">
            <TriangleAlert size={14} />
            Data aktual tidak dapat dimuat
          </div>
        )}

        {filterNotice && (
          <div className="forecast-filter-notice" role="status">
            Berhasil menerapkan filter.
          </div>
        )}
      </section>

      {salesError && (
        <div className="forecast-inline-warning" role="alert">
          <TriangleAlert size={18} />
          <p>{salesError}</p>
        </div>
      )}

      <div className="forecast-section-toolbar">
        <p>Ringkasan proyeksi permintaan menu selama 7 hari</p>
        <button
          type="button"
          onClick={onRefresh}
          className="forecast-secondary-button"
        >
          <RefreshCw size={16} />
          Muat Ulang
        </button>
      </div>

      <section className="forecast-filter-panel forecast-filter-panel--top">
        <div className="forecast-filter-grid">
          <div className="forecast-filter-field">
            <label htmlFor="forecast-menu-search">Cari Nama Menu</label>
            <input
              id="forecast-menu-search"
              type="search"
              list="forecast-menu-options"
              value={draftMenuSearch}
              placeholder="Cari nama menu..."
              onChange={(event) =>
                setDraftMenuSearch(event.target.value)
              }
            />
            <datalist id="forecast-menu-options">
              {summary.menuNames.map((menuName) => (
                <option key={menuName} value={menuName} />
              ))}
            </datalist>
          </div>

          <div className="forecast-filter-field">
            <label htmlFor="forecast-operational-status">
              Tindakan Operasional
            </label>
            <select
              id="forecast-operational-status"
              value={draftOperationalStatus}
              onChange={(event) =>
                setDraftOperationalStatus(
                  event.target.value as OperationalStatusFilter,
                )
              }
            >
              <option value="all">Semua Status</option>
              <option value="darurat">Darurat</option>
              <option value="perlu-dipersiapkan">
                Perlu Dipersiapkan
              </option>
              <option value="aman">Aman</option>
            </select>
          </div>

          <div className="forecast-filter-field">
            <label htmlFor="forecast-detail-metric">
              Tampilan Rincian
            </label>
            <select
              id="forecast-detail-metric"
              value={draftDetailMetric}
              onChange={(event) =>
                setDraftDetailMetric(
                  event.target.value as DetailMetricFilter,
                )
              }
            >
              <option value="all">Semua Data</option>
              <option value="portion">Proyeksi Porsi</option>
              <option value="revenue">Proyeksi Omzet</option>
            </select>
          </div>

          <div className="forecast-filter-field">
            <label htmlFor="forecast-category">Kategori Menu</label>
            <select
              id="forecast-category"
              value={draftCategory}
              onChange={(event) =>
                setDraftCategory(
                  event.target.value as MenuCategory | 'all',
                )
              }
            >
              <option value="all">Semua Kategori</option>
              <option value="bakso">Bakso</option>
              <option value="bundle_package">Bundle Package</option>
              <option value="gorengan">Gorengan</option>
              <option value="ice_cream_aice">Ice Cream Aice</option>
              <option value="mie">Mie</option>
              <option value="minuman">Minuman</option>
              <option value="tambahan">Tambahan</option>
              <option value="uncategorized">Uncategorized</option>
            </select>
          </div>

          <div className="forecast-filter-field">
            <label htmlFor="forecast-period">Periode</label>
            <select
              id="forecast-period"
              value={draftPeriod}
              onChange={(event) =>
                setDraftPeriod(event.target.value as ForecastPeriod)
              }
            >
              <option value="all">Semua Periode</option>
              <option value="7days">7 Hari Terakhir</option>
              <option value="30days">30 Hari Terakhir</option>
              <option value="custom">Rentang Kustom</option>
            </select>
          </div>
        </div>

        {draftPeriod === 'custom' && (
          <div className="forecast-filter-grid forecast-filter-grid--custom">
            <div className="forecast-filter-field">
              <label htmlFor="forecast-start-date">Dari Tanggal</label>
              <input
                id="forecast-start-date"
                type="date"
                value={draftStartDate}
                max={draftEndDate || undefined}
                onChange={(event) =>
                  setDraftStartDate(event.target.value)
                }
              />
            </div>
            <div className="forecast-filter-field">
              <label htmlFor="forecast-end-date">Sampai Tanggal</label>
              <input
                id="forecast-end-date"
                type="date"
                value={draftEndDate}
                min={draftStartDate || undefined}
                onChange={(event) =>
                  setDraftEndDate(event.target.value)
                }
              />
            </div>
          </div>
        )}

        <div className="forecast-filter-actions">
          <button
            type="button"
            className="forecast-filter-button"
            onClick={applyFilters}
          >
            Terapkan Filter
          </button>
        </div>
      </section>

      <section className="forecast-summary-grid">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <article className="forecast-summary-card" key={card.title}>
              <div className="forecast-summary-icon">
                <Icon size={20} />
              </div>
              <p className="forecast-summary-title">{card.title}</p>
              <h2 className="forecast-summary-value">{card.value}</h2>
              <p className="forecast-summary-description">
                {card.description}
              </p>
            </article>
          );
        })}
      </section>

      <div className="forecast-chart-grid">
        <section className="forecast-panel">
          <div className="forecast-panel-heading forecast-demand-heading">
            <div>
              <h2>Tren Permintaan</h2>
              <p>
                Jumlah porsi aktual 30 hari terakhir dan proyeksi 7 hari
              </p>
            </div>
            <div className="forecast-chart-legend">
              <span className="forecast-chart-legend-item">
                <i className="forecast-chart-legend--actual" />
                Aktual
              </span>
              <span className="forecast-chart-legend-item">
                <i className="forecast-chart-legend--forecast" />
                Proyeksi
              </span>
            </div>
          </div>

          <div className="forecast-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={filteredChartData}
                margin={{ top: 12, right: 18, left: 2, bottom: 5 }}
              >
                <CartesianGrid
                  stroke="#edf1ed"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => formatDate(value)}
                  tick={{ fill: '#54816d', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#54816d', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  label={{
                    value: 'Porsi',
                    angle: -90,
                    position: 'insideLeft',
                  }}
                />
                <Tooltip
                  labelFormatter={(value) => formatDate(String(value), true)}
                  formatter={(value, name) => [
                    `${numberFormat(Number(value))} porsi`,
                    name === 'actualQuantity' ? 'Aktual' : 'Proyeksi',
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="actualQuantity"
                  name="actualQuantity"
                  stroke="#087b4b"
                  strokeWidth={3}
                  connectNulls
                  dot={{ r: 3, fill: '#087b4b' }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="forecastQuantity"
                  name="forecastQuantity"
                  stroke="#dc2626"
                  strokeWidth={3}
                  connectNulls
                  dot={{ r: 3, fill: '#dc2626' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="forecast-panel">
          <div className="forecast-panel-heading">
            <div>
              <h2>Tren Omzet</h2>
              <p>
                Omzet aktual 30 hari terakhir dan perkiraan omzet proyeksi
              </p>
            </div>
            <div className="forecast-chart-legend">
              <span className="forecast-chart-legend-item">
                <i className="forecast-chart-legend--actual" />
                Aktual
              </span>
              <span className="forecast-chart-legend-item">
                <i className="forecast-chart-legend--forecast" />
                Proyeksi
              </span>
            </div>
          </div>

          <div className="forecast-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={filteredChartData}
                margin={{ top: 12, right: 18, left: 2, bottom: 5 }}
              >
                <CartesianGrid
                  stroke="#edf1ed"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => formatDate(value)}
                  tick={{ fill: '#54816d', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#54816d', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value: number) =>
                    `Rp${numberFormat(value / 1000)}rb`
                  }
                />
                <Tooltip
                  labelFormatter={(value) => formatDate(String(value), true)}
                  formatter={(value, name) => [
                    formatCurrency(Number(value)),
                    name === 'actualRevenue' ? 'Aktual' : 'Proyeksi',
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="actualRevenue"
                  name="actualRevenue"
                  stroke="#087b4b"
                  strokeWidth={3}
                  connectNulls
                  dot={{ r: 3, fill: '#087b4b' }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="forecastRevenue"
                  name="forecastRevenue"
                  stroke="#dc2626"
                  strokeWidth={3}
                  connectNulls
                  dot={{ r: 3, fill: '#dc2626' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="forecast-panel">
        <div className="forecast-panel-heading">
          <div>
            <h2>Rincian Permintaan</h2>
            <p>
              Tabel detail per menu dengan data aktual 30 hari terakhir
              dan proyeksi 7 hari
            </p>
          </div>
        </div>

        <p className="forecast-filter-result">
          Menampilkan <strong>{filteredTableData.length}</strong> baris
          dari <strong>{summary.tableData.length}</strong> data rincian.
        </p>

        <div className="forecast-table-scroll">
          <table className="forecast-daily-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Nama Menu</th>
                <th>Kategori Menu</th>
                <th>Model Digunakan</th>
                <th>Data Penjualan</th>
                {detailMetric !== 'revenue' && (
                  <>
                    <th className="text-right">Proyeksi porsi</th>
                    <th className="text-right">Aktual porsi</th>
                  </>
                )}
                {detailMetric !== 'portion' && (
                  <>
                    <th className="text-right">Proyeksi omzet</th>
                    <th className="text-right">Aktual omzet</th>
                  </>
                )}
                <th>Rekomendasi Stok Dapur</th>
                <th>Tindakan Operasional</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredTableData.map((row) => (
                <tr key={`${row.date}-${row.menuName}`}>
                  <td>{formatDate(row.date, true)}</td>
                  <td className="forecast-menu-name">{row.menuName}</td>
                  <td>
                    <span
                      className={`forecast-category forecast-category--${row.category}`}
                    >
                      {getCategoryLabel(row.category)}
                    </span>
                  </td>
                  <td>{row.modelUsed || 'Tidak tersedia'}</td>
                  <td>
                    {row.actualQuantity !== null
                      ? `${numberFormat(row.actualQuantity)} porsi`
                      : 'Belum ada penjualan'}
                  </td>
                  {detailMetric !== 'revenue' && (
                    <>
                      <td className="text-right forecast-quantity">
                        {row.forecastQuantity !== null
                          ? numberFormat(row.forecastQuantity)
                          : 'Tidak tersedia'}
                      </td>
                      <td className="text-right forecast-quantity">
                        {row.actualQuantity !== null
                          ? numberFormat(row.actualQuantity)
                          : 'Tidak tersedia'}
                      </td>
                    </>
                  )}
                  {detailMetric !== 'portion' && (
                    <>
                      <td className="text-right">
                        {row.forecastRevenue !== null
                          ? formatCurrency(row.forecastRevenue)
                          : 'Tidak tersedia'}
                      </td>
                      <td className="text-right">
                        {row.actualRevenue !== null
                          ? formatCurrency(row.actualRevenue)
                          : 'Tidak tersedia'}
                      </td>
                    </>
                  )}
                  <td>{row.kitchenStockRecommendation}</td>
                  <td>
                    <span
                      className={`forecast-operational-action forecast-operational-action--${row.operationalStatus}`}
                    >
                      {row.operationalStatus === 'aman'
                        ? 'Aman'
                        : row.operationalStatus === 'darurat'
                          ? 'Darurat'
                          : `Perlu Dipersiapkan (${numberFormat(row.preparationQuantity)} porsi)`}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/forecasting/${encodeURIComponent(row.menuName)}?date=${encodeURIComponent(row.date)}`}
                      className="forecast-detail-link"
                    >
                      Lihat Rincian
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredTableData.length === 0 && (
            <p className="forecast-table-empty">
              Tidak ada data yang sesuai dengan filter.
            </p>
          )}
        </div>

        <p className="forecast-table-note">
          Perkiraan omzet proyeksi dihitung dari rata-rata omzet aktual per
          porsi. Estimasi kerugian food waste menggunakan asumsi 10% dari
          jumlah permintaan proyeksi. Data aktual akan tampil jika tersedia
          pada periode 30 hari terakhir.
        </p>
      </section>
    </div>
  );
}
