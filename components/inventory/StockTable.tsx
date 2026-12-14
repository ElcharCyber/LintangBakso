import type { InventoryItem } from '@/lib/types';
import { INGREDIENT_CATEGORIES } from '@/lib/constants';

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
      <div className="inventory-panel-heading inventory-panel-heading--row">
        <div>
          <h2>Daftar Bahan Baku</h2>
          <p>Informasi persediaan bahan baku Bakso Lintang.</p>
        </div>

        <span className="dashboard-badge">
          {ingredients.length > 15
            ? `Preview 15 dari ${ingredients.length} bahan · Scroll untuk lainnya`
            : `${ingredients.length} bahan baku`}
        </span>
      </div>

      <div className="inventory-table-wrapper inventory-table-wrapper--scroll15">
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
                <td colSpan={9} className="inventory-table-empty">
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