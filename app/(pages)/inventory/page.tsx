'use client';

import { useCallback, useEffect, useState } from 'react';
import type { InventoryItem } from '@/lib/types';
import { getInventory } from '@/lib/services/inventory.service';
import { getForecasting } from '@/lib/services/forecasting.service';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import StockStatus from '@/components/inventory/StockStatus';
import StockTable from '@/components/inventory/StockTable';
import StockInputForm from '@/components/inventory/StockInputForm';

interface MenuIngredientMapping {
  menuName: string;
  ingredients: Array<{
    ingredientId: string;
    quantityPerPortion: number;
  }>;
}

export default function InventoryPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [ingredients, setIngredients] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadInventory = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');

      const [inventoryResponse, forecastResponse, mappingResponse] =
        await Promise.all([
          getInventory(),
          getForecasting(7),
          fetch('/demo/menu_ingredients.json', {
            cache: 'no-store',
          }),
        ]);

      if (!mappingResponse.ok) {
        throw new Error('Data BOM menu belum tersedia.');
      }

      const mappings =
        (await mappingResponse.json()) as MenuIngredientMapping[];
      const demandByMenu = new Map<string, number>();

      for (const day of forecastResponse.forecasts) {
        for (const item of day.items) {
          const key = item.menuName.trim().toLowerCase();
          demandByMenu.set(
            key,
            (demandByMenu.get(key) ?? 0) +
              item.predictedQuantity,
          );
        }
      }

      const demandByIngredient = new Map<string, number>();

      for (const mapping of mappings) {
        const demand =
          demandByMenu.get(mapping.menuName.trim().toLowerCase()) ?? 0;

        if (demand <= 0) continue;

        for (const ingredient of mapping.ingredients) {
          demandByIngredient.set(
            ingredient.ingredientId,
            (demandByIngredient.get(ingredient.ingredientId) ?? 0) +
              ingredient.quantityPerPortion * demand,
          );
        }
      }

      setIngredients(
        inventoryResponse.map((ingredient) => {
          const demandRequirement =
            demandByIngredient.get(ingredient.id) ?? 0;
          const operationalStatus =
            demandRequirement <= 0
              ? 'aman'
              : ingredient.currentStock <= 0 ||
                  ingredient.currentStock < ingredient.minimumStock
                ? 'darurat'
                : ingredient.currentStock < demandRequirement
                  ? 'dipersiapkan'
                  : 'aman';

          return {
            ...ingredient,
            demandRequirement,
            operationalStatus,
          };
        }),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal mengambil data inventaris.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadInventory();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadInventory]);

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
        />

        <div className="owner-dashboard-content inventory-page">
          <header className="inventory-heading">
            <div>
              <h1>Inventaris Bahan Baku</h1>
              <p>
                Pantau persediaan dan catat stok fisik bahan baku Bakso Lintang.
              </p>
            </div>
          </header>

          {isLoading ? (
            <div className="inventory-feedback">
              Memuat data inventaris...
            </div>
          ) : errorMessage ? (
            <div className="inventory-error">
              <p>{errorMessage}</p>
              <button
                type="button"
                onClick={() => void loadInventory()}
              >
                Coba Lagi
              </button>
            </div>
          ) : (
            <div className="inventory-content">
              <StockStatus ingredients={ingredients} />
              <StockTable ingredients={ingredients} />
              <StockInputForm
                ingredients={ingredients}
                onSuccess={() => void loadInventory()}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
