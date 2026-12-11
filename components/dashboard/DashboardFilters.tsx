
'use client';

import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';

export type DashboardPeriod =
  | 'all'
  | '7days'
  | '30days'
  | 'previous-month'
  | 'q1'
  | 'q2'
  | 'q3'
  | 'custom';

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
}

const periods: { label: string; value: DashboardPeriod }[] = [
  { label: 'Semua Periode', value: 'all' },
  { label: '7 Hari Terakhir', value: '7days' },
  { label: '30 Hari Terakhir', value: '30days' },
  { label: '2 Bulan Sebelumnya', value: 'previous-month' },
  { label: 'Kuartal 1 (Jan–Mar)', value: 'q1' },
  { label: 'Kuartal 2 (Apr–Jun)', value: 'q2' },
  { label: 'Kuartal 3 (Jul–Sep)', value: 'q3' },
  { label: 'Rentang Kustom', value: 'custom' },
];

const controlStyle = {
  width: '100%',
  minWidth: 0,
  minHeight: '44px',
  padding: '10px 12px',
  border: '1px solid #b7cbb9',
  borderRadius: '9px',
  background: '#ffffff',
  color: '#171717',
  fontFamily: 'inherit',
  fontSize: '14px',
  outline: 'none',
  transition: 'border-color 150ms ease, box-shadow 150ms ease',
};

const labelStyle = {
  display: 'block',
  marginBottom: '7px',
  fontWeight: 700,
  fontSize: '13px',
  color: '#171717',
};

const disabledStyle = {
  ...controlStyle,
  background: '#f5f5f5',
  color: '#737373',
  cursor: 'not-allowed',
  opacity: 0.8,
};

export default function DashboardFilters({
  menuSearch,
  onMenuSearchChange,
  menuNames,
  selectedPeriod,
  onPeriodChange,
  customStartDate,
  customEndDate,
  onCustomStartDateChange,
  onCustomEndDateChange,
}: DashboardFiltersProps) {
  const [draftMenuSearch, setDraftMenuSearch] =
    useState(menuSearch);
  const [draftPeriod, setDraftPeriod] =
    useState(selectedPeriod);
  const [draftStartDate, setDraftStartDate] =
    useState(customStartDate);
  const [draftEndDate, setDraftEndDate] =
    useState(customEndDate);

  useEffect(() => {
    setDraftMenuSearch(menuSearch);
  }, [menuSearch]);

  useEffect(() => {
    setDraftPeriod(selectedPeriod);
  }, [selectedPeriod]);

  useEffect(() => {
    setDraftStartDate(customStartDate);
    setDraftEndDate(customEndDate);
  }, [customStartDate, customEndDate]);

  const handlePeriodChange = (
    event: ChangeEvent<HTMLSelectElement>,
  ) => {
    setDraftPeriod(event.target.value as DashboardPeriod);
  };

  const handleApply = () => {
    onMenuSearchChange(draftMenuSearch);
    onPeriodChange(draftPeriod);
    onCustomStartDateChange(draftStartDate);
    onCustomEndDateChange(draftEndDate);
  };

  const handleControlFocus = (
    event: React.FocusEvent<
      HTMLInputElement | HTMLSelectElement
    >,
  ) => {
    event.currentTarget.style.borderColor = '#DC2626';
    event.currentTarget.style.boxShadow =
      '0 0 0 3px rgba(220, 38, 38, 0.10)';
  };

  const handleControlBlur = (
    event: React.FocusEvent<
      HTMLInputElement | HTMLSelectElement
    >,
  ) => {
    event.currentTarget.style.borderColor = '#b7cbb9';
    event.currentTarget.style.boxShadow = 'none';
  };

  return (
    <section className="dashboard-filters">
      {/* Pencarian menu */}
      <div style={{ marginBottom: '18px' }}>
        <label
          htmlFor="dashboard-menu-search"
          style={labelStyle}
        >
          Cari Nama Menu
        </label>

        <input
          id="dashboard-menu-search"
          type="search"
          list="dashboard-menu-options"
          placeholder="Cari nama menu..."
          value={draftMenuSearch}
          onChange={(event) =>
            setDraftMenuSearch(event.target.value)
          }
          onFocus={handleControlFocus}
          onBlur={handleControlBlur}
          style={controlStyle}
        />

        <datalist id="dashboard-menu-options">
          {menuNames.map((menuName) => (
            <option key={menuName} value={menuName} />
          ))}
        </datalist>
      </div>

      {/* Filter periode */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
          gap: '14px',
        }}
      >
        <div>
          <label
            htmlFor="dashboard-period"
            style={labelStyle}
          >
            Periode
          </label>

          <select
            id="dashboard-period"
            value={draftPeriod}
            onChange={handlePeriodChange}
            onFocus={handleControlFocus}
            onBlur={handleControlBlur}
            style={controlStyle}
          >
            {periods.map((period) => (
              <option
                key={period.value}
                value={period.value}
              >
                {period.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="dashboard-channel"
            style={labelStyle}
          >
            Channel Penjualan
          </label>

          <select
            id="dashboard-channel"
            disabled
            style={disabledStyle}
          >
            <option value="">Belum tersedia di data</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="dashboard-payment"
            style={labelStyle}
          >
            Metode Pembayaran
          </label>

          <select
            id="dashboard-payment"
            disabled
            style={disabledStyle}
          >
            <option value="">Belum tersedia di data</option>
          </select>
        </div>
      </div>

      {/* Rentang tanggal kustom */}
      {draftPeriod === 'custom' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
            gap: '14px',
            marginTop: '18px',
            paddingTop: '16px',
            borderTop: '1px solid #e5e7eb',
          }}
        >
          <div>
            <label
              htmlFor="dashboard-start-date"
              style={labelStyle}
            >
              Dari Tanggal
            </label>

            <input
              id="dashboard-start-date"
              type="date"
              value={draftStartDate}
              max={draftEndDate || undefined}
              onChange={(event) =>
                setDraftStartDate(event.target.value)
              }
              onFocus={handleControlFocus}
              onBlur={handleControlBlur}
              style={controlStyle}
            />
          </div>

          <div>
            <label
              htmlFor="dashboard-end-date"
              style={labelStyle}
            >
              Sampai Tanggal
            </label>

            <input
              id="dashboard-end-date"
              type="date"
              value={draftEndDate}
              min={draftStartDate || undefined}
              onChange={(event) =>
                setDraftEndDate(event.target.value)
              }
              onFocus={handleControlFocus}
              onBlur={handleControlBlur}
              style={controlStyle}
            />
          </div>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginTop: '18px',
        }}
      >
        <button
          type="button"
          className="dashboard-filter-button dashboard-filter-button--active"
          onClick={handleApply}
        >
          Terapkan Filter
        </button>
      </div>
    </section>
  );
}
