'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';

import Header from '@/components/layout/header';
import Sidebar from '@/components/layout/sidebar';
import { useSidebar } from '@/hooks/use-sidebar';

import { getForecasting } from '@/lib/services/forecasting.service';
import { getSales } from '@/lib/services/sales.service';
import { getInventory } from '@/lib/services/inventory.service';
import { recalculateShoppingList } from '@/lib/services/shopping.service';
import {
  readStoredForecastHorizon,
  writeSyncedShoppingHorizon,
} from '@/lib/forecast-horizon';

import {
  getMenuIngredients,
  saveMenuIngredients,
  type MenuIngredient,
} from '@/lib/services/menu-ingredients.service';

import type {
  ForecastingData,
  InventoryItem,
  SalesData,
} from '@/lib/types';

import { formatCurrency } from '@/lib/utils';

function normalizeMenuName(value: string) {
  return value.trim().toLowerCase();
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`));
}

function getLocalDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

type DraftBomIngredient = MenuIngredient & {
  quantityInput: string;
};

function ForecastMenuDetailPageContent() {
  const params = useParams<{ menuName: string }>();
  const router = useRouter();

  const menuName = decodeURIComponent(params.menuName ?? '');
  const normalizedMenuName = normalizeMenuName(menuName);

  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();
  const [forecastData, setForecastData] =
    useState<ForecastingData | null>(null);
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [ingredients, setIngredients] = useState<MenuIngredient[]>([]);
  const [allMasterIngredients, setAllMasterIngredients] = useState<
    InventoryItem[]
  >([]);

  const [isEditingBom, setIsEditingBom] = useState(false);
  const [draftBom, setDraftBom] = useState<DraftBomIngredient[]>([]);
  const [newIngredientId, setNewIngredientId] = useState('');
  const [newIngredientQty, setNewIngredientQty] = useState('');
  const [savingBom, setSavingBom] = useState(false);
  const [bomStatusMessage, setBomStatusMessage] = useState('');
  const [bomSaveError, setBomSaveError] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [salesError, setSalesError] = useState('');
  const [ingredientError, setIngredientError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setIsLoading(true);
      setErrorMessage('');
      setSalesError('');
      setIngredientError('');

      const today = new Date();
      const startDate = new Date(today);
      startDate.setDate(startDate.getDate() - 29);

      const startDateString = getLocalDateString(startDate);
      const endDateString = getLocalDateString(today);

      const [forecastResult, salesResult, ingredientResult, inventoryResult] =
        await Promise.allSettled([
          getForecasting(7),
          getSales({
            startDate: startDateString,
            endDate: endDateString,
          }),
          getMenuIngredients(menuName),
          getInventory(),
        ]);

      if (cancelled) return;

      if (forecastResult.status === 'fulfilled') {
        setForecastData(forecastResult.value);
      } else {
        setForecastData(null);
        setErrorMessage(
          forecastResult.reason instanceof Error
            ? forecastResult.reason.message
            : 'Gagal mengambil data forecasting.',
        );
      }

      if (salesResult.status === 'fulfilled') {
        setSalesData(salesResult.value);
      } else {
        setSalesData(null);
        setSalesError(
          salesResult.reason instanceof Error
            ? salesResult.reason.message
            : 'Gagal mengambil data penjualan aktual.',
        );
      }

      if (ingredientResult.status === 'fulfilled') {
        setIngredients(ingredientResult.value.ingredients);
      } else {
        setIngredients([]);
        setIngredientError(
          ingredientResult.reason instanceof Error
            ? ingredientResult.reason.message
            : 'Gagal mengambil rincian bahan menu.',
        );
      }

      if (inventoryResult.status === 'fulfilled') {
        setAllMasterIngredients(inventoryResult.value);
      }

      setIsLoading(false);
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, [menuName]);

  const forecastItems = useMemo(
    () =>
      forecastData?.forecasts.flatMap((day) =>
        day.items
          .filter(
            (item) =>
              normalizeMenuName(item.menuName) === normalizedMenuName,
          )
          .map((item) => ({
            ...item,
            date: day.date,
          })),
      ) ?? [],
    [forecastData, normalizedMenuName],
  );

  const actualSales = useMemo(
    () =>
      salesData?.sales.filter(
        (sale) =>
          normalizeMenuName(sale.menuName) === normalizedMenuName,
      ) ?? [],
    [salesData, normalizedMenuName],
  );

  const actualQuantity = actualSales.reduce(
    (total, sale) => total + sale.quantity,
    0,
  );

  const actualRevenue = actualSales.reduce(
    (total, sale) => total + sale.revenue,
    0,
  );

  const forecastQuantity = forecastItems.reduce(
    (total, item) => total + item.predictedQuantity,
    0,
  );

  const forecastRevenue = forecastItems.reduce(
    (total, item) => total + item.estimatedRevenue,
    0,
  );

  const activeIngredients = isEditingBom ? draftBom : ingredients;

  const grossRequirementByIngredient = useMemo(
    () =>
      activeIngredients.map((ingredient) => ({
        ...ingredient,
        grossRequirement:
          ingredient.quantityPerPortion * forecastQuantity,
      })),
    [forecastQuantity, activeIngredients],
  );

  const availableIngredientsToAdd = useMemo(() => {
    const usedIds = new Set(draftBom.map((item) => item.ingredientId));
    return allMasterIngredients
      .filter((ing) => !usedIds.has(ing.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'id-ID'));
  }, [allMasterIngredients, draftBom]);

  const selectedMasterToAdd = useMemo(
    () =>
      allMasterIngredients.find((ing) => ing.id === newIngredientId) ?? null,
    [allMasterIngredients, newIngredientId],
  );

  const handleStartEditBom = () => {
    setDraftBom(
      ingredients.map((item) => ({
        ...item,
        quantityInput: String(item.quantityPerPortion),
      })),
    );
    setNewIngredientId('');
    setNewIngredientQty('');
    setBomSaveError('');
    setBomStatusMessage('');
    setIsEditingBom(true);
  };

  const handleCancelEditBom = () => {
    setIsEditingBom(false);
    setBomSaveError('');
  };

  const handleDraftQtyChange = (ingredientId: string, rawValue: string) => {
    const parsed = Number(rawValue.replace(',', '.'));
    setDraftBom((prev) =>
      prev.map((item) =>
        item.ingredientId === ingredientId
          ? {
              ...item,
              quantityInput: rawValue,
              quantityPerPortion:
                rawValue.trim() !== '' && Number.isFinite(parsed) && parsed >= 0
                  ? parsed
                  : 0,
            }
          : item,
      ),
    );
  };

  const handleRemoveDraftIngredient = (ingredientId: string) => {
    setDraftBom((prev) =>
      prev.filter((item) => item.ingredientId !== ingredientId),
    );
  };

  const handleAddDraftIngredient = () => {
    setBomSaveError('');
    if (!newIngredientId) {
      setBomSaveError('Pilih bahan baku terlebih dahulu.');
      return;
    }

    const parsedQty = Number(newIngredientQty);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setBomSaveError('Takaran per porsi harus lebih dari 0.');
      return;
    }

    const master = allMasterIngredients.find(
      (ing) => ing.id === newIngredientId,
    );
    if (!master) return;

    setDraftBom((prev) => [
      ...prev,
      {
        ingredientId: master.id,
        ingredientName: master.name,
        quantityPerPortion: parsedQty,
        quantityInput: String(parsedQty),
        unit: master.unitStock,
        baseUnit: master.unitStock,
        purchaseUnit: master.unitPurchase,
      },
    ]);
    setNewIngredientId('');
    setNewIngredientQty('');
  };

  const handleSaveBom = async () => {
    setBomSaveError('');
    setBomStatusMessage('');

    const invalidRow = draftBom.find(
      (item) =>
        !Number.isFinite(item.quantityPerPortion) ||
        item.quantityPerPortion <= 0,
    );
    if (invalidRow) {
      setBomSaveError(
        `Takaran untuk "${invalidRow.ingredientName}" harus lebih dari 0.`,
      );
      return;
    }

    setSavingBom(true);
    try {
      const saved = await saveMenuIngredients(
        menuName,
        draftBom.map((item) => ({
          ingredientId: item.ingredientId,
          quantityPerPortion: item.quantityPerPortion,
        })),
      );
      setIngredients(saved.ingredients);
      setIngredientError('');
      setIsEditingBom(false);

      // Otomatis hitung ulang Smart Belanja sesuai horizon aktif agar resep BOM baru langsung dipakai.
      const horizon = readStoredForecastHorizon(1);
      try {
        await recalculateShoppingList(horizon);
        writeSyncedShoppingHorizon(horizon);
        setBomStatusMessage(
          'Resep BOM berhasil disimpan & kebutuhan Smart Belanja otomatis diperbarui.',
        );
      } catch {
        setBomStatusMessage('Resep BOM berhasil disimpan ke database.');
      }
    } catch (error) {
      setBomSaveError(
        error instanceof Error
          ? error.message
          : 'Gagal menyimpan resep BOM menu.',
      );
    } finally {
      setSavingBom(false);
    }
  };

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title="Rincian Menu"
          description="Detail proyeksi permintaan dan omzet menu."
          onBack={() => router.push('/forecasting')}
          onMenuClick={toggleSidebar}
        />

        <div className="owner-dashboard-content forecast-page-content">
          <section className="forecast-panel forecast-detail-menu-panel">
            <div className="forecast-panel-heading forecast-detail-menu-header">
              <div>
                <h2>{menuName || 'Menu'}</h2>
                <p>
                  Ringkasan proyeksi 7 hari dan penjualan aktual
                  30 hari terakhir.
                </p>
              </div>
            </div>

            {isLoading ? (
              <div className="forecast-state-card">
                <div className="forecast-loading-spinner" />
                <p>Sedang mengambil rincian menu...</p>
              </div>
            ) : errorMessage ? (
              <div className="forecast-state-card forecast-error">
                <h2>Rincian forecasting belum tersedia</h2>
                <p>{errorMessage}</p>
                <button
                  type="button"
                  className="forecast-primary-button"
                  onClick={() => router.refresh()}
                >
                  Muat Ulang Halaman
                </button>
              </div>
            ) : (
              <>
                <div className="forecast-detail-summary">
                  <article>
                    <span>Proyeksi porsi 7 hari</span>
                    <strong>
                      {forecastQuantity.toLocaleString('id-ID')} porsi
                    </strong>
                  </article>

                  <article>
                    <span>Aktual porsi 30 hari</span>
                    <strong>
                      {actualQuantity.toLocaleString('id-ID')} porsi
                    </strong>
                  </article>

                  <article>
                    <span>Proyeksi omzet</span>
                    <strong>
                      {formatCurrency(forecastRevenue)}
                    </strong>
                  </article>

                  <article>
                    <span>Omzet aktual</span>
                    <strong>
                      {formatCurrency(actualRevenue)}
                    </strong>
                  </article>
                </div>

                {salesError && (
                  <p className="forecast-table-empty">
                    Data penjualan aktual tidak berhasil dimuat: {salesError}
                  </p>
                )}

                <div className="forecast-table-scroll forecast-detail-table-scroll">
                  <table className="forecast-daily-table">
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th className="text-right">Proyeksi porsi</th>
                        <th className="text-right">Proyeksi omzet</th>
                      </tr>
                    </thead>

                    <tbody>
                      {forecastItems.length > 0 ? (
                        forecastItems.map((item) => (
                          <tr key={`${item.menuId}-${item.date}`}>
                            <td>{formatDate(item.date)}</td>
                            <td className="text-right">
                              {item.predictedQuantity.toLocaleString('id-ID')}
                            </td>
                            <td className="text-right">
                              {formatCurrency(item.estimatedRevenue)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3}>
                            <p className="forecast-table-empty">
                              Belum ada hasil proyeksi untuk menu ini.
                            </p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="forecast-detail-ingredients">
                  <div className="forecast-detail-section-heading bom-editor-heading">
                    <div>
                      <h3>Bahan / Resep (BOM)</h3>
                      <p>
                        Kebutuhan bahan per porsi berdasarkan resep BOM dan
                        total proyeksi permintaan menu.
                      </p>
                    </div>

                    {!isEditingBom ? (
                      <button
                        type="button"
                        className="forecast-filter-button"
                        onClick={handleStartEditBom}
                      >
                        <Pencil size={15} />
                        Kelola Resep (BOM)
                      </button>
                    ) : (
                      <div className="bom-editor-actions">
                        <button
                          type="button"
                          className="forecast-secondary-button"
                          disabled={savingBom}
                          onClick={handleCancelEditBom}
                        >
                          <X size={15} />
                          Batal
                        </button>
                        <button
                          type="button"
                          className="forecast-filter-button"
                          disabled={savingBom}
                          onClick={() => void handleSaveBom()}
                        >
                          <Check size={15} />
                          {savingBom ? 'Menyimpan...' : 'Simpan Resep BOM'}
                        </button>
                      </div>
                    )}
                  </div>

                  {bomStatusMessage && (
                    <div className="forecast-filter-notice" role="status">
                      {bomStatusMessage}
                    </div>
                  )}

                  {bomSaveError && (
                    <p className="inventory-message error" role="alert">
                      {bomSaveError}
                    </p>
                  )}

                  <div className="forecast-table-scroll forecast-detail-table-scroll">
                    <table className="forecast-daily-table">
                      <thead>
                        <tr>
                          <th>Nama Bahan</th>
                          <th className="text-right">
                            Kebutuhan per Porsi
                          </th>
                          <th className="text-right">
                            Proyeksi Kebutuhan Kotor
                          </th>
                          <th>Satuan</th>
                          {isEditingBom && <th className="text-right">Aksi</th>}
                        </tr>
                      </thead>

                      <tbody>
                        {grossRequirementByIngredient.length > 0 ? (
                          grossRequirementByIngredient.map((ingredient) => (
                            <tr
                              key={`${ingredient.ingredientId}-${ingredient.baseUnit}`}
                            >
                              <td>{ingredient.ingredientName}</td>

                              <td className="text-right">
                                {isEditingBom ? (
                                  <div className="bom-qty-input-wrap">
                                    <input
                                      type="number"
                                      min="0.01"
                                      step="any"
                                      aria-label={`Takaran ${ingredient.ingredientName}`}
                                      className="bom-qty-input"
                                      value={
                                        'quantityInput' in ingredient
                                          ? String(ingredient.quantityInput)
                                          : String(ingredient.quantityPerPortion)
                                      }
                                      onChange={(event) =>
                                        handleDraftQtyChange(
                                          ingredient.ingredientId,
                                          event.target.value,
                                        )
                                      }
                                    />
                                    <span>{ingredient.unit}</span>
                                  </div>
                                ) : (
                                  <>
                                    {ingredient.quantityPerPortion.toLocaleString(
                                      'id-ID',
                                    )}{' '}
                                    {ingredient.unit}
                                  </>
                                )}
                              </td>

                              <td className="text-right">
                                {ingredient.grossRequirement.toLocaleString(
                                  'id-ID',
                                  { maximumFractionDigits: 2 },
                                )}
                              </td>

                              <td>{ingredient.baseUnit}</td>

                              {isEditingBom && (
                                <td className="text-right">
                                  <button
                                    type="button"
                                    className="danger-icon-button"
                                    aria-label={`Hapus ${ingredient.ingredientName}`}
                                    onClick={() =>
                                      handleRemoveDraftIngredient(
                                        ingredient.ingredientId,
                                      )
                                    }
                                  >
                                    <Trash2 size={14} />
                                    <span>Hapus</span>
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={isEditingBom ? 5 : 4}>
                              <p className="forecast-table-empty">
                                {isEditingBom
                                  ? 'Belum ada bahan baku di resep ini. Tambahkan bahan di form bawah.'
                                  : ingredientError ||
                                    'Belum ada rincian bahan (BOM) untuk menu ini. Klik "Kelola Resep (BOM)" untuk menambahkan.'}
                              </p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {isEditingBom && (
                    <div className="bom-add-bar">
                      <select
                        aria-label="Pilih bahan baku untuk ditambahkan ke resep"
                        className="bom-add-select"
                        value={newIngredientId}
                        onChange={(event) =>
                          setNewIngredientId(event.target.value)
                        }
                      >
                        <option value="">
                          {availableIngredientsToAdd.length > 0
                            ? 'Pilih bahan baku...'
                            : 'Semua bahan baku sudah masuk resep'}
                        </option>
                        {availableIngredientsToAdd.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.name} ({ing.unitStock})
                          </option>
                        ))}
                      </select>

                      <div className="bom-add-qty-group">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          placeholder="Takaran per porsi"
                          aria-label="Takaran per porsi"
                          className="bom-add-qty-input"
                          value={newIngredientQty}
                          onChange={(event) =>
                            setNewIngredientQty(event.target.value)
                          }
                        />
                        {selectedMasterToAdd && (
                          <span className="bom-add-unit">
                            {selectedMasterToAdd.unitStock}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="forecast-secondary-button"
                        onClick={handleAddDraftIngredient}
                      >
                        <Plus size={15} />
                        Tambah Bahan
                      </button>
                    </div>
                  )}

                  <p className="forecast-table-empty">
                    Kebutuhan di atas merupakan kebutuhan kotor sebelum
                    dikurangi stok tersedia. Perhitungan kebutuhan belanja
                    bersih mengikuti fitur Smart Belanja.
                  </p>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function ForecastMenuDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="owner-dashboard">
          <main className="owner-dashboard-main">
            <div className="owner-dashboard-content forecast-page-content">
              <section className="forecast-state-card">
                <div className="forecast-loading-spinner" />
                <p>Sedang mengambil rincian menu...</p>
              </section>
            </div>
          </main>
        </div>
      }
    >
      <ForecastMenuDetailPageContent />
    </Suspense>
  );
}
