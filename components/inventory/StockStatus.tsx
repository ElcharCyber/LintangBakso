import type { InventoryItem } from '@/lib/types';

interface StockStatusProps {
  ingredients: InventoryItem[];
}

const STATUS_STYLES: Record<
  'aman' | 'dipersiapkan' | 'darurat',
  { color: string; indicator: string }
> = {
  aman: {
    color: 'safe',
    indicator: 'safe',
  },
  dipersiapkan: {
    color: 'warning',
    indicator: 'warning',
  },
  darurat: {
    color: 'danger',
    indicator: 'danger',
  },
};

export default function StockStatus({
  ingredients,
}: StockStatusProps) {
  const statusCounts = ingredients.reduce(
    (counts, ingredient) => {
      const status =
        ingredient.operationalStatus ??
        (ingredient.status === 'menipis'
          ? 'dipersiapkan'
          : ingredient.status === 'habis'
            ? 'darurat'
            : 'aman');
      counts[status] += 1;
      return counts;
    },
    {
      aman: 0,
      dipersiapkan: 0,
      darurat: 0,
    },
  );

  return (
    <section className="inventory-status-grid">
      {[
        { value: 'aman', label: 'Aman' },
        { value: 'dipersiapkan', label: 'Dipersiapkan' },
        { value: 'darurat', label: 'Darurat' },
      ].map((status) => {
        const styles =
          STATUS_STYLES[status.value as keyof typeof STATUS_STYLES];

        return (
          <article
            key={status.value}
            className="inventory-status-card"
          >
            <div className="inventory-status-top">
              <p>Stok {status.label}</p>
              <span className={`inventory-status-indicator ${styles.indicator}`} />
            </div>

            <p className={`inventory-status-number ${styles.color}`}>
              {
                statusCounts[
                  status.value as keyof typeof statusCounts
                ]
              }
            </p>

            <p className="inventory-status-caption">
              Bahan baku
            </p>
          </article>
        );
      })}
    </section>
  );
}