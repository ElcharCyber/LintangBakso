'use client';

import { useState } from 'react';
import type {
  InventoryItem,
  DailyInventoryInputPayload,
} from '@/lib/types';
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

  const [stockValues, setStockValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleStockChange = (ingredientId: string, value: string) => {
    setStockValues((previous) => ({
      ...previous,
      [ingredientId]: value,
    }));
  };

  const handleNotesChange = (ingredientId: string, value: string) => {
    setNotes((previous) => ({
      ...previous,
      [ingredientId]: value,
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage('');
    setSuccessMessage('');

    
  const filledItems = ingredients.filter(
    (ingredient) =>
      stockValues[ingredient.id]?.trim() !== undefined &&
      stockValues[ingredient.id]?.trim() !== '',
  );

   const items = filledItems.map((ingredient) => ({
      ingredientId: ingredient.id,
      physicalStock: Number(stockValues[ingredient.id]),
      ...(notes[ingredient.id]?.trim()
        ? { notes: notes[ingredient.id].trim() }
        : {}),
    }));

    if (items.length === 0) {
      setErrorMessage('Masukkan stok fisik minimal satu bahan baku.');
      return;
    }

    const hasInvalidStock = items.some(
      (item) =>
        !Number.isFinite(item.physicalStock) ||
        item.physicalStock < 0,
    );

    if (hasInvalidStock) {
      setErrorMessage(
        'Stok fisik harus berupa angka dan tidak boleh negatif.',
      );
      return;
    }

    if (hasInvalidStock) {
      setErrorMessage('Stok fisik harus berupa angka dan tidak boleh negatif.');
      return;
    }

    const payload: DailyInventoryInputPayload = {
      date: stockDate,
      items,
    };

    try {
      setIsSubmitting(true);

      const response = await submitDailyInventory(payload);

      setSuccessMessage(
        `Berhasil menyimpan stok fisik untuk ${response.totalItemsUpdated} bahan baku.`,
      );

      setStockValues({});
      setNotes({});

      onSuccess?.();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat menyimpan stok fisik.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="inventory-panel">
      <div className="inventory-panel-heading">
        <h2>Input Stok Fisik</h2>
        <p>
          Catat jumlah persediaan bahan baku berdasarkan hasil penghitungan fisik.
        </p>
      </div>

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

        <div className="inventory-table-wrapper">
          <table className="inventory-table inventory-input-table">
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th>Stok Saat Ini</th>
                <th>Stok Fisik</th>
                <th>Catatan</th>
              </tr>
            </thead>

            <tbody>
              {ingredients.map((ingredient) => (
                <tr key={ingredient.id}>
                  <td className="inventory-table-name">
                    <span>{ingredient.name}</span>
                    <small>{ingredient.category}</small>
                  </td>

                  <td className="inventory-stock-current">
                    {ingredient.currentStock} {ingredient.unitStock}
                  </td>

                  <td>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Masukkan stok"
                      value={stockValues[ingredient.id] ?? ''}
                      onChange={(event) =>
                        handleStockChange(ingredient.id, event.target.value)
                      }
                    />
                    <span className="inventory-input-unit">
                      {ingredient.unitStock}
                    </span>
                  </td>

                  <td>
                    <input
                      type="text"
                      placeholder="Opsional"
                      value={notes[ingredient.id] ?? ''}
                      onChange={(event) =>
                        handleNotesChange(ingredient.id, event.target.value)
                      }
                    />
                  </td>
                </tr>
              ))}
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
            {isSubmitting ? 'Menyimpan...' : 'Simpan Stok Fisik'}
          </button>
        </div>
      </form>
    </section>
  );
}