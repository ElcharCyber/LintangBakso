'use client';

import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  InventoryItem,
  DailyInventoryInputPayload,
} from '@/lib/types';
import {
  INGREDIENT_CATEGORIES,
  PURCHASE_UNITS,
  STOCK_UNITS,
} from '@/lib/constants';
import { submitDailyInventory } from '@/lib/services/inventory.service';

interface StockInputFormProps {
  ingredients: InventoryItem[];
  onSuccess?: () => void;
}

export default function StockInputForm({
  ingredients,
  onSuccess,
}: StockInputFormProps) {
  const [stockDate, setStockDate] = useState(
    new Date().toLocaleDateString('en-CA'),
  );

  // Nilai yang diinput adalah perubahan (+/-): angka positif menambah stok,
  // angka negatif (mis. -50) otomatis mengurangi stok saat ini.
  const [stockDeltas, setStockDeltas] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Konfirmasi hapus bahan baku
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Form tambah bahan baku (ingredient) baru
  const [showAddIngredient, setShowAddIngredient] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('lainnya');
  const [newBaseUnit, setNewBaseUnit] = useState('gram');
  const [newPurchaseUnit, setNewPurchaseUnit] = useState('kg');
  const [newMinStock, setNewMinStock] = useState('');
  const [newInitialStock, setNewInitialStock] = useState('');
  const [isAddingIngredient, setIsAddingIngredient] = useState(false);
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');

  const handleDeltaChange = (ingredientId: string, value: string) => {
    setStockDeltas((previous) => ({
      ...previous,
      [ingredientId]: value,
    }));
  };

  const handleConfirmDeleteIngredient = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      const response = await fetch(
        `/api/inventory/ingredients/${encodeURIComponent(deleteTarget.id)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || 'Gagal menghapus bahan baku.');
      }

      setSuccessMessage(`Bahan baku "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
      onSuccess?.();
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : 'Gagal menghapus bahan baku.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddIngredient = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setAddError('');
    setAddSuccess('');

    if (!newName.trim()) {
      setAddError('Nama bahan baku wajib diisi.');
      return;
    }

    try {
      setIsAddingIngredient(true);
      const response = await fetch('/api/inventory/ingredients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: newName.trim(),
          category: newCategory,
          baseUnit: newBaseUnit,
          purchaseUnit: newPurchaseUnit,
          minimumStock: Number(newMinStock) || 0,
          initialStock: Number(newInitialStock) || 0,
        }),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message || 'Gagal menambahkan bahan baku baru.',
        );
      }

      setAddSuccess(`Bahan baku "${newName.trim()}" berhasil ditambahkan.`);
      setNewName('');
      setNewMinStock('');
      setNewInitialStock('');
      onSuccess?.();
    } catch (error) {
      setAddError(
        error instanceof Error
          ? error.message
          : 'Gagal menambahkan bahan baku baru.',
      );
    } finally {
      setIsAddingIngredient(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage('');
    setSuccessMessage('');

    const filledItems = ingredients.filter(
      (ingredient) =>
        stockDeltas[ingredient.id]?.trim() !== undefined &&
        stockDeltas[ingredient.id]?.trim() !== '',
    );

    if (filledItems.length === 0) {
      setErrorMessage('Masukkan perubahan stok minimal satu bahan baku.');
      return;
    }

    const parsedDeltas = filledItems.map((ingredient) => ({
      ingredient,
      delta: Number(stockDeltas[ingredient.id]),
    }));

    const hasInvalidNumber = parsedDeltas.some(
      ({ delta }) => !Number.isFinite(delta) || delta === 0,
    );

    if (hasInvalidNumber) {
      setErrorMessage(
        'Masukkan angka positif untuk menambah stok atau angka negatif (mis. -50) untuk mengurangi stok.',
      );
      return;
    }

    // Hitung stok akhir: stok saat ini + delta (minimal 0)
    const items = parsedDeltas.map(({ ingredient, delta }) => ({
      ingredientId: ingredient.id,
      physicalStock: Math.max(
        0,
        Math.round((ingredient.currentStock + delta) * 1000) / 1000,
      ),
    }));

    const payload: DailyInventoryInputPayload = {
      date: stockDate,
      items,
    };

    try {
      setIsSubmitting(true);

      const response = await submitDailyInventory(payload);

      setSuccessMessage(
        `Berhasil memperbarui stok untuk ${response.totalItemsUpdated} bahan baku.`,
      );

      setStockDeltas({});

      onSuccess?.();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat menyimpan perubahan stok.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="inventory-panel">
      <div className="inventory-panel-heading inventory-panel-heading--row">
        <div>
          <h2>Input Stok Fisik</h2>
          <p>
            Masukkan angka positif (mis. <strong>100</strong>) untuk menambah
            stok, atau negatif (mis. <strong>-50</strong>) untuk mengurangi stok
            saat ini.
          </p>
        </div>

        <button
          type="button"
          className="sales-history-button"
          onClick={() => {
            setShowAddIngredient((prev) => !prev);
            setAddError('');
            setAddSuccess('');
          }}
        >
          {showAddIngredient ? <X size={16} /> : <Plus size={16} />}
          {showAddIngredient ? 'Tutup Form Tambah' : 'Tambah Bahan Baku'}
        </button>
      </div>

      {showAddIngredient && (
        <form onSubmit={handleAddIngredient} className="inventory-add-card">
          <div className="inventory-add-grid">
            <div className="inventory-add-field">
              <label htmlFor="new-ing-name">Nama Bahan Baku</label>
              <input
                id="new-ing-name"
                type="text"
                placeholder="Contoh: Bawang Putih"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </div>

            <div className="inventory-add-field">
              <label htmlFor="new-ing-cat">Kategori</label>
              <select
                id="new-ing-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              >
                {INGREDIENT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="inventory-add-field">
              <label htmlFor="new-ing-unit">Satuan Stok</label>
              <select
                id="new-ing-unit"
                value={newBaseUnit}
                onChange={(e) => setNewBaseUnit(e.target.value)}
              >
                {STOCK_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
                <option value="butir">Butir</option>
              </select>
            </div>

            <div className="inventory-add-field">
              <label htmlFor="new-ing-purchase-unit">Satuan Beli</label>
              <select
                id="new-ing-purchase-unit"
                value={newPurchaseUnit}
                onChange={(e) => setNewPurchaseUnit(e.target.value)}
              >
                {PURCHASE_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
                <option value="sachet">Sachet</option>
                <option value="plastik">Plastik</option>
              </select>
            </div>

            <div className="inventory-add-field">
              <label htmlFor="new-ing-min">Stok Minimum</label>
              <input
                id="new-ing-min"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={newMinStock}
                onChange={(e) => setNewMinStock(e.target.value)}
              />
            </div>

            <div className="inventory-add-field">
              <label htmlFor="new-ing-init">Stok Awal</label>
              <input
                id="new-ing-init"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={newInitialStock}
                onChange={(e) => setNewInitialStock(e.target.value)}
              />
            </div>
          </div>

          {addError && <p className="inventory-message error">{addError}</p>}
          {addSuccess && (
            <p className="inventory-message success">{addSuccess}</p>
          )}

          <div className="inventory-form-actions">
            <button type="submit" disabled={isAddingIngredient}>
              {isAddingIngredient ? 'Menambahkan...' : 'Simpan Bahan Baru'}
            </button>
          </div>
        </form>
      )}

      <form onSubmit={handleSubmit} className="inventory-form">
        <div className="inventory-date-field">
          <label htmlFor="stockDate">Tanggal pencatatan</label>
          <input
            id="stockDate"
            type="date"
            value={stockDate}
            onChange={(event) => setStockDate(event.target.value)}
            required
          />
        </div>

        <div className="inventory-table-wrapper inventory-table-wrapper--scroll15">
          <table className="inventory-table inventory-input-table">
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th>Stok Saat Ini</th>
                <th>Tambah / Kurang Stok (+/-)</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {ingredients.map((ingredient) => {
                const rawDelta = stockDeltas[ingredient.id] ?? '';
                const parsedDelta =
                  rawDelta.trim() !== '' ? Number(rawDelta) : NaN;
                const hasPreview =
                  Number.isFinite(parsedDelta) && parsedDelta !== 0;
                const projectedStock = hasPreview
                  ? Math.max(
                      0,
                      Math.round((ingredient.currentStock + parsedDelta) * 1000) /
                        1000,
                    )
                  : ingredient.currentStock;

                return (
                  <tr key={ingredient.id}>
                    <td className="inventory-table-name">
                      <span>{ingredient.name}</span>
                      <small>{ingredient.category}</small>
                    </td>

                    <td className="inventory-stock-current">
                      {ingredient.currentStock.toLocaleString('id-ID')}{' '}
                      {ingredient.unitStock}
                    </td>

                    <td>
                      <div className="inventory-delta-cell">
                        <input
                          type="number"
                          step="any"
                          placeholder="+100 / -50"
                          value={rawDelta}
                          onChange={(event) =>
                            handleDeltaChange(ingredient.id, event.target.value)
                          }
                        />
                        <span className="inventory-input-unit">
                          {ingredient.unitStock}
                        </span>
                        {hasPreview && (
                          <span
                            className={`inventory-delta-preview ${
                              parsedDelta < 0
                                ? 'inventory-delta-preview--minus'
                                : 'inventory-delta-preview--plus'
                            }`}
                          >
                            → {projectedStock.toLocaleString('id-ID')}{' '}
                            {ingredient.unitStock}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="text-right">
                      <button
                        type="button"
                        className="danger-icon-button danger-icon-button--compact"
                        aria-label={`Hapus ${ingredient.name}`}
                        title="Hapus bahan baku"
                        onClick={() => {
                          setDeleteError('');
                          setDeleteTarget(ingredient);
                        }}
                      >
                        <Trash2 size={15} />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {ingredients.length === 0 && (
          <p className="inventory-table-empty">
            Belum ada data bahan baku yang tersedia.
          </p>
        )}

        {errorMessage && (
          <p className="inventory-message error">{errorMessage}</p>
        )}

        {successMessage && (
          <p className="inventory-message success">{successMessage}</p>
        )}

        <div className="inventory-form-actions">
          <button
            type="submit"
            disabled={isSubmitting || ingredients.length === 0}
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan Stok'}
          </button>
        </div>
      </form>

      {deleteTarget && (
        <div
          className="profile-dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-ingredient-title"
          onClick={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
        >
          <div
            className="profile-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-ingredient-title">Konfirmasi Hapus Bahan Baku</h3>
            <p>
              Apakah Anda yakin ingin menghapus bahan baku{' '}
              <strong>{deleteTarget.name}</strong>? Data ini akan dihapus secara
              permanen.
            </p>
            {deleteError && (
              <p className="inventory-message error">{deleteError}</p>
            )}
            <div className="confirm-dialog-actions">
              <button
                type="button"
                className="forecast-secondary-button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="danger-solid-button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDeleteIngredient()}
              >
                <Trash2 size={15} />
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
