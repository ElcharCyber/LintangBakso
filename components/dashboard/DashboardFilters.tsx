'use client';

import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { Filter, Search } from 'lucide-react';
import {
  DICTIONARY_MENU_CATEGORIES,
  getMenuCategoryLabel,
} from '@/lib/menu-categories';
import type { MenuCategory } from '@/lib/types';

export type DashboardPeriod =
  | 'all'
  | '1day'
  | '7days'
  | '30days'
  | 'single_day'
  | 'custom';

export type SalesChannelFilter = '' | 'dine_in' | 'take_away';

interface DashboardFiltersProps {
  menuSearch: string;
  onMenuSearchChange: (value: string) => void;
  menuNames: string[];
  selectedPeriod: DashboardPeriod;
  onPeriodChange: (value: DashboardPeriod) => void;
  customStartDate: string;
  customEndDate: string;
  onCustomStartDateChange: (value: string) => void;
  onCustomEndDateChange: (value: string) => void;
  defaultSingleDate?: string;
  selectedCategory?: MenuCategory | '';
  onCategoryChange?: (value: MenuCategory | '') => void;
  categoryOptions?: MenuCategory[];
  selectedChannel?: SalesChannelFilter;
  onChannelChange?: (value: SalesChannelFilter) => void;
  selectedPayment?: string;
  onPaymentChange?: (value: string) => void;
  paymentMethods?: string[];
}

const periods: { label: string; value: DashboardPeriod }[] = [
  { label: '1 Hari Terakhir', value: '1day' },
  { label: '7 Hari Terakhir', value: '7days' },
  { label: '1 Bulan Terakhir', value: '30days' },
  { label: 'Semua Periode', value: 'all' },
  { label: 'Pilih Tanggal (Per Hari)', value: 'single_day' },
  { label: 'Rentang Tanggal', value: 'custom' },
];

function DashboardFiltersForm({
  menuSearch,
  onMenuSearchChange,
  menuNames,
  selectedPeriod,
  onPeriodChange,
  customStartDate,
  customEndDate,
  onCustomStartDateChange,
  onCustomEndDateChange,
  defaultSingleDate = '',
  selectedCategory = '',
  onCategoryChange,
  categoryOptions = DICTIONARY_MENU_CATEGORIES,
  selectedChannel = '',
  onChannelChange,
  selectedPayment = '',
  onPaymentChange,
  paymentMethods = [],
}: DashboardFiltersProps) {
  const [draftMenuSearch, setDraftMenuSearch] = useState(menuSearch);
  const [draftPeriod, setDraftPeriod] = useState(selectedPeriod);
  const [draftStartDate, setDraftStartDate] = useState(customStartDate);
  const [draftEndDate, setDraftEndDate] = useState(customEndDate);
  const [draftCategory, setDraftCategory] = useState<MenuCategory | ''>(
    selectedCategory,
  );
  const [draftChannel, setDraftChannel] =
    useState<SalesChannelFilter>(selectedChannel);
  const [draftPayment, setDraftPayment] = useState(selectedPayment);

  const handlePeriodChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextPeriod = event.target.value as DashboardPeriod;
    setDraftPeriod(nextPeriod);
    if (nextPeriod === 'single_day' && !draftStartDate && defaultSingleDate) {
      setDraftStartDate(defaultSingleDate);
      setDraftEndDate(defaultSingleDate);
    }
  };

  const handleApply = () => {
    const effectiveSingleDate = draftStartDate || defaultSingleDate;
    onMenuSearchChange(draftMenuSearch);
    onPeriodChange(draftPeriod);
    if (draftPeriod === 'single_day') {
      onCustomStartDateChange(effectiveSingleDate);
      onCustomEndDateChange(effectiveSingleDate);
    } else {
      onCustomStartDateChange(draftStartDate);
      onCustomEndDateChange(draftEndDate);
    }
    onCategoryChange?.(draftCategory);
    onChannelChange?.(draftChannel);
    onPaymentChange?.(draftPayment);
  };

  const paymentOptions =
    paymentMethods.length > 0
      ? paymentMethods
      : ['Cash', 'Gopay', 'QRIS', 'BCA'];

  return (
    <section className="dashboard-filters" aria-label="Filter data">
      <div
        className={`dashboard-filters-grid ${
          onCategoryChange ? 'dashboard-filters-grid--with-category' : ''
        }`}
      >
        <div className="dashboard-filter-search-wrap">
          <Search
            size={15}
            className="dashboard-filter-search-icon"
            aria-hidden="true"
          />
          <input
            id="dashboard-menu-search"
            type="search"
            list="dashboard-menu-options"
            placeholder="Cari nama menu..."
            aria-label="Cari nama menu"
            value={draftMenuSearch}
            onChange={(event) => setDraftMenuSearch(event.target.value)}
            className="dashboard-filter-control"
          />
          <datalist id="dashboard-menu-options">
            {menuNames.map((menuName) => (
              <option key={menuName} value={menuName} />
            ))}
          </datalist>
        </div>

        <select
          id="dashboard-period"
          aria-label="Periode"
          value={draftPeriod}
          onChange={handlePeriodChange}
          className="dashboard-filter-control"
        >
          {periods.map((period) => (
            <option key={period.value} value={period.value}>
              {period.label}
            </option>
          ))}
        </select>

        {onCategoryChange && (
          <select
            id="dashboard-category"
            aria-label="Kategori Menu"
            value={draftCategory}
            onChange={(event) =>
              setDraftCategory(event.target.value as MenuCategory | '')
            }
            className="dashboard-filter-control"
          >
            <option value="">Semua Kategori</option>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>
                {getMenuCategoryLabel(category)}
              </option>
            ))}
          </select>
        )}

        <select
          id="dashboard-channel"
          aria-label="Saluran Penjualan"
          value={draftChannel}
          onChange={(event) =>
            setDraftChannel(event.target.value as SalesChannelFilter)
          }
          className="dashboard-filter-control"
        >
          <option value="">Semua Saluran Penjualan</option>
          <option value="dine_in">Dine In</option>
          <option value="take_away">Take Away</option>
        </select>

        <select
          id="dashboard-payment"
          aria-label="Metode Pembayaran"
          value={draftPayment}
          onChange={(event) => setDraftPayment(event.target.value)}
          className="dashboard-filter-control"
        >
          <option value="">Semua Metode Pembayaran</option>
          {paymentOptions.map((method) => (
            <option key={method} value={method}>
              {method}
            </option>
          ))}
        </select>

        <div className="dashboard-filter-actions">
          <button
            type="button"
            className="dashboard-filter-apply-outline"
            onClick={handleApply}
          >
            <Filter size={15} />
            Terapkan Filter
          </button>
        </div>
      </div>

      {draftPeriod === 'single_day' && (
        <div className="dashboard-filters-custom-row">
          <div className="dashboard-filter-field">
            <label
              htmlFor="dashboard-single-date"
              className="dashboard-filter-label"
            >
              Pilih Tanggal (1 Hari)
            </label>
            <input
              id="dashboard-single-date"
              type="date"
              value={draftStartDate || defaultSingleDate}
              onChange={(event) => {
                setDraftStartDate(event.target.value);
                setDraftEndDate(event.target.value);
              }}
              className="dashboard-filter-control"
            />
          </div>
        </div>
      )}

      {draftPeriod === 'custom' && (
        <div className="dashboard-filters-custom-row">
          <div className="dashboard-filter-field">
            <label
              htmlFor="dashboard-start-date"
              className="dashboard-filter-label"
            >
              Dari Tanggal
            </label>
            <input
              id="dashboard-start-date"
              type="date"
              value={draftStartDate}
              max={draftEndDate || undefined}
              onChange={(event) => setDraftStartDate(event.target.value)}
              className="dashboard-filter-control"
            />
          </div>

          <div className="dashboard-filter-field">
            <label
              htmlFor="dashboard-end-date"
              className="dashboard-filter-label"
            >
              Sampai Tanggal
            </label>
            <input
              id="dashboard-end-date"
              type="date"
              value={draftEndDate}
              min={draftStartDate || undefined}
              onChange={(event) => setDraftEndDate(event.target.value)}
              className="dashboard-filter-control"
            />
          </div>
        </div>
      )}
    </section>
  );
}

export default function DashboardFilters(props: DashboardFiltersProps) {
  const syncKey = [
    props.menuSearch,
    props.selectedPeriod,
    props.customStartDate,
    props.customEndDate,
    props.selectedCategory ?? '',
    props.selectedChannel ?? '',
    props.selectedPayment ?? '',
  ].join('|');

  return <DashboardFiltersForm key={syncKey} {...props} />;
}
