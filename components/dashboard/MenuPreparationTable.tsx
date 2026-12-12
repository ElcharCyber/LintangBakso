
import Link from 'next/link';
import {
  ClipboardList,
  ArrowRight,
  Package,
  AlertCircle,
} from 'lucide-react';

import type { ForecastingData } from '@/lib/types';
import { MENU_CATEGORIES } from '@/lib/constants';
import { getMenuCategory } from '@/lib/menu-categories';

interface MenuPreparationTableProps {
  data: ForecastingData | null;
  loading: boolean;
  error: string | null;
}

export default function MenuPreparationTable({
  data,
  loading,
  error,
}: MenuPreparationTableProps) {
  const preparationItems = data?.forecasts[0]?.items ?? [];

  const visibleItems = preparationItems.slice(0, 15);
  const remainingItems = Math.max(0, preparationItems.length - 15);

  const preparationDate = data?.forecasts[0]?.date;
  const hasData = preparationItems.length > 0;

  const formattedDate = preparationDate
    ? new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      }).format(
        new Date(`${preparationDate.slice(0, 10)}T00:00:00+07:00`),
      )
    : null;

  const statusLabel = loading
    ? hasData
      ? 'Memperbarui...'
      : 'Memuat Data'
    : error
      ? hasData
        ? 'Data Sebelumnya'
        : 'Tidak Tersedia'
      : hasData
        ? 'Data Proyeksi'
        : 'Belum Tersedia';

  return (
    <section className="menu-preparation-card">
      <div className="menu-preparation-header">
        <div className="menu-preparation-heading">
          <div className="menu-preparation-icon">
            <ClipboardList size={20} />
          </div>

          <div>
            <h2 className="menu-preparation-title">
              Proyeksi Hari Ini
            </h2>

            <p className="menu-preparation-description">
              Kebutuhan menu berdasarkan proyeksi
              {formattedDate ? ` — ${formattedDate}` : ''}
            </p>
          </div>
        </div>

        <span className="menu-preparation-status">
          {statusLabel}
        </span>
      </div>

      {loading && (
        <div className="dashboard-empty" role="status">
          {hasData
            ? 'Memperbarui data. Tabel sebelumnya tetap ditampilkan.'
            : 'Memuat data proyeksi...'}
        </div>
      )}

      {error && (
        <div className="dashboard-empty" role="alert">
          <div className="flex items-center gap-2">
            <AlertCircle size={17} />
            <span>
              {hasData
                ? 'Pembaruan gagal. Data sebelumnya tetap ditampilkan.'
                : 'Data proyeksi gagal dimuat.'}
            </span>
          </div>
        </div>
      )}

      <div className="menu-preparation-table-wrapper">
        <table className="menu-preparation-table">
          <thead>
            <tr>
              <th>Nama Menu</th>
              <th>Kategori</th>
              <th>Jumlah Disiapkan</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {hasData ? (
              visibleItems.map((item) => (
                <tr key={item.menuId}>
                  <td>
                    <div className="menu-preparation-name">
                      <Package
                        size={16}
                        className="menu-preparation-package-icon"
                      />

                      <span className="menu-preparation-item-name">
                        {item.menuName}
                      </span>
                    </div>
                  </td>

                  <td className="menu-preparation-category">
                    {MENU_CATEGORIES.find(
                      (category) =>
                        category.value ===
                        getMenuCategory(item.menuName),
                    )?.label ?? 'Uncategorized'}
                  </td>

                  <td className="menu-preparation-quantity">
                    {new Intl.NumberFormat('id-ID').format(
                      item.predictedQuantity,
                    )} porsi
                  </td>

                  <td>
                    <span className="menu-preparation-row-status">
                      {item.predictedQuantity > 0
                        ? 'Perlu disiapkan'
                        : 'Aman: Tidak ada'}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4}>
                  {loading
                    ? 'Menunggu data proyeksi...'
                    : error
                      ? 'Data proyeksi belum dapat ditampilkan.'
                      : 'Belum ada data proyeksi untuk ditampilkan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {remainingItems > 0 && (
        <p className="menu-preparation-description">
          Menampilkan 15 dari {preparationItems.length} menu.
          Masih ada {remainingItems} menu lainnya.
        </p>
      )}

      <div className="menu-preparation-footer">
        <div>
          <h3 className="menu-preparation-footer-title">
            Persiapan Operasional
          </h3>

          <p className="menu-preparation-footer-description">
            Periksa kebutuhan menu dan bahan sebelum operasional.
          </p>
        </div>

        <Link
          href="/forecasting"
          className="menu-preparation-button"
        >
          Lihat Selengkapnya <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}