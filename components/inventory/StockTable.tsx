import type { InventoryItem } from '@/lib/types';
import { INGREDIENT_CATEGORIES } from '@/lib/constants';
import { formatCurrency } from '@/lib/utils';

interface StockTableProps {
  ingredients: InventoryItem[];
}

const OPERATIONAL_STATUS_LABELS = {
  aman: 'Aman',
  dipersiapkan: 'Dipersiapkan',
  darurat: 'Darurat',
} as const;

export default function StockTable({
  ingredients,
}: StockTableProps) {
  return (
    <section className="inventory-panel">
      <div className="inventory-panel-heading">
        <h2>Daftar Bahan Baku</h2>
        <p>Informasi persediaan bahan baku Bakso Lintang.</p>
      </div>

      <div className="inventory-table-wrapper">
        <table className="inventory-table">
          <thead>
            <tr>
              <th>Bahan Baku</th>
              <th>Kategori</th>
              <th>Stok Saat Ini</th>
              <th>Stok Minimum</th>
              <th>Satuan</th>
              <th>Status</th>
              <th className="text-right">Kebutuhan Demand</th>
              <th className="text-right">Jumlah Belanja</th>
              <th className="text-right">Perkiraan Biaya</th>
              <th>Status Belanja</th>
            </tr>
          </thead>

          <tbody>
            {ingredients.length > 0 ? (
              ingredients.map((ingredient) => {
                const categoryLabel =
                  INGREDIENT_CATEGORIES.find(
                    (category) =>
                      category.value === ingredient.category,
                  )?.label ?? ingredient.category;
                const purchaseQuantity = Math.max(
                  0,
                  ingredient.minimumStock - ingredient.currentStock,
                );
                const estimatedCost =
                  ingredient.costPerUnitPurchase !== null
                    ? purchaseQuantity *
                      ingredient.costPerUnitPurchase
                    : null;
                const operationalStatus =
                  ingredient.operationalStatus ??
                  (ingredient.status === 'menipis'
                    ? 'dipersiapkan'
                    : ingredient.status === 'habis'
                      ? 'darurat'
                      : 'aman');

                return (
                  <tr key={ingredient.id}>
                    <td className="inventory-table-name">
                      {ingredient.name}
                    </td>
                    <td>{categoryLabel}</td>
                    <td>
                      {ingredient.currentStock.toLocaleString('id-ID')}
                    </td>
                    <td>
                      {ingredient.minimumStock.toLocaleString('id-ID')}
                    </td>
                    <td>{ingredient.unitStock}</td>
                    <td>
                      <span
                        className={`inventory-status-badge ${
                          operationalStatus === 'aman'
                            ? 'safe'
                            : operationalStatus === 'dipersiapkan'
                              ? 'warning'
                              : 'danger'
                        }`}
                      >
                        {operationalStatus === 'aman' &&
                        (ingredient.demandRequirement ?? 0) <= 0
                          ? 'Aman: Tidak ada'
                          : OPERATIONAL_STATUS_LABELS[operationalStatus]}
                      </span>
                    </td>
                    <td className="text-right">
                      {(ingredient.demandRequirement ?? 0).toLocaleString(
                        'id-ID',
                      )}{' '}
                      {ingredient.unitStock}
                    </td>
                    <td className="text-right">
                      {purchaseQuantity.toLocaleString('id-ID')}{' '}
                      {ingredient.unitPurchase}
                    </td>
                    <td className="text-right">
                      {estimatedCost !== null
                        ? formatCurrency(estimatedCost)
                        : '-'}
                    </td>
                    <td>
                      <span
                        className={`inventory-status-badge ${
                          purchaseQuantity > 0 ? 'warning' : 'safe'
                        }`}
                      >
                        {purchaseQuantity > 0
                          ? 'Perlu Belanja'
                          : 'Cukup'}
                      </span>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={10} className="inventory-table-empty">
                  Belum ada data bahan baku.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}