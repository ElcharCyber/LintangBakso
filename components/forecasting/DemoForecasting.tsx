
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

  if (
    averageActualQuantity > 0 &&
    forecastQuantity > averageActualQuantity * 1.5
  ) {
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

  const [menuSearch, setMenuSearch] = useState('');
  const [category, setCategory] = useState<MenuCategory | 'all'>('all');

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

        modelCounts.set(
          row.model_used,
          (modelCounts.get(row.model_used) ?? 0) + 1,
        );
      }

      forecastDailyMap.set(row.date, day);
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

    // Tabel hanya dibentuk dari data forecasting yang aktif.
    // Data aktual hanya dipasangkan jika tanggal dan menu cocok.
    const tableData: TableDatum[] = data
      .filter((row) => !isInactive(row.is_inactive))
      .map((row) => {
        const date = row.date.slice(0, 10);
        const normalizedMenuName = normalizeMenuName(row.item_name);
        const forecastQuantity = toNumber(row.forecast_mean);

        const actualMenu = actualMenuMap.get(normalizedMenuName);

        const matchingSales = salesData?.sales.filter(
          (sale) =>
            sale.date.slice(0, 10) === date &&
            normalizeMenuName(sale.menuName) === normalizedMenuName,
        ) ?? [];

        const actualQuantity =
          matchingSales.length > 0
            ? matchingSales.reduce(
                (total, sale) => total + sale.quantity,
                0,
              )
            : null;

        const actualRevenue =
          matchingSales.length > 0
            ? matchingSales.reduce(
                (total, sale) => total + sale.revenue,
                0,
              )
            : null;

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

        const status = getOperationalStatus(
          forecastQuantity,
          averageActualQuantity,
        );

        return {
          date,
          menuName: row.item_name,
          category: row.category,
          modelUsed: row.model_used,
          actualQuantity,
          forecastQuantity,
          actualRevenue,
          forecastRevenue,
          kitchenStockRecommendation:
            forecastQuantity <= 0 ||
            status.operationalStatus === 'aman'
              ? 'Tidak ada'
              : `Siapkan bahan untuk ${numberFormat(
                  status.preparationQuantity,
                )} porsi`,
          operationalStatus: status.operationalStatus,
          preparationQuantity: status.preparationQuantity,
        };
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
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

    const modelNames = Array.from(modelCounts.keys()).sort();

    const forecastStart = forecastDaily[0]?.date ?? '';
    const forecastEnd =
      forecastDaily[forecastDaily.length - 1]?.date ?? '';

    return {
      forecastDaily,
      actualDaily,
      totalQuantity,
      totalForecastRevenue,
      estimatedWasteLoss,
      peakDay,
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

    return summary.tableData.filter(
      (row) =>
        (category === 'all' || row.category === category) &&
        (operationalStatus === 'all' ||
          row.operationalStatus === operationalStatus) &&
        (!normalizedSearch ||
          normalizeMenuName(row.menuName).includes(normalizedSearch)),
    );
  }, [
    category,
    menuSearch,
    operationalStatus,
    summary.tableData,
  ]);

  // Grafik tetap menggabungkan data aktual dan proyeksi.
  // Aktual diambil dari riwayat penjualan, bukan dari tabel proyeksi.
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

    const normalizedSearch = normalizeMenuName(menuSearch);

    salesData?.sales.forEach((sale) => {
      const saleCategory = getMenuCategory(sale.menuName);

      if (
        category !== 'all' &&
        saleCategory !== category
      ) {
        return;
      }

      if (
        normalizedSearch &&
        !normalizeMenuName(sale.menuName).includes(normalizedSearch)
      ) {
        return;
      }

      const date = sale.date.slice(0, 10);

      const current = chartMap.get(date) ?? {
        date,
        actualQuantity: 0,
        forecastQuantity: 0,
        actualRevenue: 0,
        forecastRevenue: 0,
        hasActualQuantity: false,
        hasForecastQuantity: false,
        hasActualRevenue: false,
        hasForecastRevenue: false,
      };

      current.actualQuantity += sale.quantity;
      current.actualRevenue += sale.revenue;
      current.hasActualQuantity = true;
      current.hasActualRevenue = true;

      chartMap.set(date, current);
    });

    filteredTableData.forEach((row) => {
      const current = chartMap.get(row.date) ?? {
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

      if (row.forecastQuantity !== null) {
        current.forecastQuantity += row.forecastQuantity;
        current.hasForecastQuantity = true;
      }

      if (row.forecastRevenue !== null) {
        current.forecastRevenue += row.forecastRevenue;
        current.hasForecastRevenue = true;
      }

      chartMap.set(row.date, current);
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
  }, [category, filteredTableData, menuSearch, salesData]);

  const applyFilters = () => {
    setMenuSearch(draftMenuSearch);
    setCategory(draftCategory);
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
          <CalendarDays size={14} />
          Periode proyeksi: {summary.forecastPeriod}
        </div>

        <div className="forecast-status-chip">
          <Activity size={14} />
          Model: {summary.modelNames.join(', ') || 'Tidak tersedia'}
        </div>
      </section>

      {filterNotice && (
        <div className="forecast-filter-notice" role="status">
          Berhasil menerapkan filter.
        </div>
      )}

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
            <label htmlFor="forecast-menu-search">
              Cari Nama Menu
            </label>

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
            <label htmlFor="forecast-category">
              Kategori Menu
            </label>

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
        </div>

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
            <article
              className="forecast-summary-card"
              key={card.title}
            >
              <div className="forecast-summary-icon">
                <Icon size={20} />
              </div>

              <p className="forecast-summary-title">
                {card.title}
              </p>

              <h2 className="forecast-summary-value">
                {card.value}
              </h2>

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
                Jumlah porsi aktual dan proyeksi 7 hari ke depan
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
                  labelFormatter={(value) =>
                    formatDate(String(value), true)
                  }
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
                Omzet aktual dan perkiraan omzet proyeksi 7 hari ke depan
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
                  labelFormatter={(value) =>
                    formatDate(String(value), true)
                  }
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
            <h2>Rincian Permintaan 7 Hari</h2>
            <p>
              Rincian menu berdasarkan hasil proyeksi 7 hari ke depan.
              Data aktual ditampilkan jika tersedia pada tanggal yang sama.
            </p>
          </div>
        </div>

        <p className="forecast-filter-result">
          Menampilkan <strong>{filteredTableData.length}</strong> baris
          dari <strong>{summary.tableData.length}</strong> data proyeksi.
        </p>

        <div className="forecast-table-scroll">
          <table className="forecast-daily-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Nama Menu</th>
                <th>Kategori Menu</th>
                <th>Model Digunakan</th>

                {detailMetric !== 'revenue' && (
                  <>
                    <th className="text-right">Proyeksi Porsi</th>
                    <th className="text-right">Aktual Porsi</th>
                  </>
                )}

                {detailMetric !== 'portion' && (
                  <>
                    <th className="text-right">Proyeksi Omzet</th>
                    <th className="text-right">Aktual Omzet</th>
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

                  <td className="forecast-menu-name">
                    {row.menuName}
                  </td>

                  <td>
                    <span
                      className={`forecast-category forecast-category--${row.category}`}
                    >
                      {getCategoryLabel(row.category)}
                    </span>
                  </td>

                  <td>{row.modelUsed || 'Tidak tersedia'}</td>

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
                          : 'Belum tersedia'}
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
                          : 'Belum tersedia'}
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
                          : `Perlu Dipersiapkan (${numberFormat(
                              row.preparationQuantity,
                            )} porsi)`}
                    </span>
                  </td>

                  <td>
                    <Link
                      href={`/forecasting/${encodeURIComponent(
                        row.menuName,
                      )}?date=${encodeURIComponent(row.date)}`}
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
              Tidak ada data proyeksi yang sesuai dengan filter.
            </p>
          )}
        </div>

        <p className="forecast-table-note">
          Tabel ini hanya menampilkan data proyeksi untuk periode 7 hari
          ke depan. Data aktual merupakan pembanding dari penjualan pada
          tanggal dan menu yang sama. Estimasi kerugian food waste
          menggunakan asumsi 10% dari omzet proyeksi.
        </p>
      </section>
    </div>
  );
}
