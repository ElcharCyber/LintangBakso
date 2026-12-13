'use client';

import { useCallback, useEffect, useState } from 'react';
import type { InventoryItem } from '@/lib/types';
import { getInventory } from '@/lib/services/inventory.service';
import { getOperationalForecasting } from '@/lib/services/forecasting.service';
import { createClient } from '@/lib/supabase/client';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import StockStatus from '@/components/inventory/StockStatus';
import StockTable from '@/components/inventory/StockTable';
import StockInputForm from '@/components/inventory/StockInputForm';

export default function InventoryPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [ingredients, setIngredients] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadInventory = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');

      const supabase = createClient();

      const [inventoryResponse, forecastResponse, menusResult, recipeResult] =
        await Promise.all([
          getInventory(),
          getOperationalForecasting(7),
          supabase.from('menus').select('id, name'),
          supabase
            .from('recipe_items')
            .select('menu_id, ingredient_id, quantity_per_portion'),
        ]);

      if (menusResult.error) {
        throw new Error('Gagal mengambil daftar menu dari database.');
      }

      if (recipeResult.error) {
        throw new Error('Gagal mengambil data resep (BOM) dari database.');
      }

      const menuNameById = new Map<string, string>();
      for (const menu of menusResult.data ?? []) {
        menuNameById.set(menu.id, menu.name.trim().toLowerCase());
      }

      const demandByMenu = new Map<string, number>();
      for (const day of forecastResponse.forecasts) {
        for (const item of day.items) {
          const key = item.menuName.trim().toLowerCase();
          demandByMenu.set(
            key,
            (demandByMenu.get(key) ?? 0) + item.predictedQuantity,
          );
        }
      }

      const demandByIngredient = new Map<string, number>();
      for (const recipe of recipeResult.data ?? []) {
        const menuKey = menuNameById.get(recipe.menu_id);
        if (!menuKey) continue;

        const demand = demandByMenu.get(menuKey) ?? 0;
        if (demand <= 0) continue;

        const qtyPerPortion = Number(recipe.quantity_per_portion) || 0;
        if (qtyPerPortion <= 0) continue;

        demandByIngredient.set(
          recipe.ingredient_id,
          (demandByIngredient.get(recipe.ingredient_id) ?? 0) +
            qtyPerPortion * demand,
        );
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
