'use client';

import { useCallback, useEffect, useState } from 'react';
import type { InventoryItem, UserRole } from '@/lib/types';
import { getInventory } from '@/lib/services/inventory.service';
import { getOperationalForecasting } from '@/lib/services/forecasting.service';
import { getCurrentSessionUser } from '@/lib/services/session.service';
import { createClient } from '@/lib/supabase/client';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { useSidebar } from '@/hooks/use-sidebar';
import StockStatus from '@/components/inventory/StockStatus';
import StockManager from '@/components/inventory/StockManager';
import BomManager, {
  type BomRecipeRow,
} from '@/components/inventory/BomManager';

type InventoryTab = 'stock' | 'bom';

export default function InventoryPage() {
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useSidebar();
  const [activeTab, setActiveTab] = useState<InventoryTab>('stock');
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [ingredients, setIngredients] = useState<InventoryItem[]>([]);
  const [menuOptions, setMenuOptions] = useState<{ id: string; name: string }[]>([]);
  const [recipeRows, setRecipeRows] = useState<BomRecipeRow[]>([]);
  const [menuNamesByIngredient, setMenuNamesByIngredient] = useState<Record<string, string[]>>({});
  const [menuIdsByIngredient, setMenuIdsByIngredient] = useState<Record<string, string[]>>({});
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
      const rawMenuTitleById = new Map<string, string>();
      const sortedMenus = [...(menusResult.data ?? [])].sort((a, b) =>
        a.name.localeCompare(b.name, 'id'),
      );
      for (const menu of sortedMenus) {
        menuNameById.set(menu.id, menu.name.trim().toLowerCase());
        rawMenuTitleById.set(menu.id, menu.name.trim());
      }
      setMenuOptions(
        sortedMenus.map((menu) => ({ id: menu.id, name: menu.name.trim() })),
      );
      setRecipeRows(
        (recipeResult.data ?? []).map((row) => ({
          menuId: row.menu_id,
          ingredientId: row.ingredient_id,
          quantityPerPortion: Number(row.quantity_per_portion) || 0,
        })),
      );

      const namesMap: Record<string, Set<string>> = {};
      const idsMap: Record<string, Set<string>> = {};
      for (const recipe of recipeResult.data ?? []) {
        const menuTitle = rawMenuTitleById.get(recipe.menu_id);
        if (!menuTitle) continue;
        if (!namesMap[recipe.ingredient_id]) {
          namesMap[recipe.ingredient_id] = new Set<string>();
        }
        if (!idsMap[recipe.ingredient_id]) {
          idsMap[recipe.ingredient_id] = new Set<string>();
        }
        namesMap[recipe.ingredient_id].add(menuTitle);
        idsMap[recipe.ingredient_id].add(recipe.menu_id);
      }

      const normalizedNames: Record<string, string[]> = {};
      const normalizedIds: Record<string, string[]> = {};
      for (const [ingId, nameSet] of Object.entries(namesMap)) {
        normalizedNames[ingId] = Array.from(nameSet).sort((a, b) =>
          a.localeCompare(b, 'id'),
        );
      }
      for (const [ingId, idSet] of Object.entries(idsMap)) {
        normalizedIds[ingId] = Array.from(idSet);
      }
      setMenuNamesByIngredient(normalizedNames);
      setMenuIdsByIngredient(normalizedIds);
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
          const demandRequirement = Math.max(
            0,
            Number(demandByIngredient.get(ingredient.id) ?? 0) || 0,
          );
          const currentStock = Math.max(
            0,
            Number(ingredient.currentStock) || 0,
          );
          const minimumStock = Math.max(
            0,
            Number(ingredient.minimumStock) || 0,
          );

          const isBelowMinimum =
            currentStock <= 0 || currentStock < minimumStock;
          const isBelowDemandTarget =
            !isBelowMinimum &&
            demandRequirement > 0 &&
            currentStock < demandRequirement;

          const operationalStatus: "aman" | "dipersiapkan" | "darurat" =
            isBelowMinimum
              ? "darurat"
              : isBelowDemandTarget
                ? "dipersiapkan"
                : "aman";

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
    let active = true;
    void getCurrentSessionUser()
      .then((user) => {
        if (active) setUserRole(user.role);
      })
      .catch(() => {
        // Abaikan jika gagal memuat role
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadInventory();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadInventory]);

  const canManageBom = userRole === 'owner';
  const effectiveTab: InventoryTab = canManageBom ? activeTab : 'stock';
  const bomMenuCount = new Set(
    recipeRows
      .filter((row) => row.quantityPerPortion > 0)
      .map((row) => row.menuId),
  ).size;

  return (
    <div className="owner-dashboard">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="owner-dashboard-main">
        <Header
          title={effectiveTab === 'bom' ? 'Resep Menu (BOM)' : 'Stok Bahan Baku'}
          description={
            effectiveTab === 'bom'
              ? 'Kelola rumus takaran bahan baku per porsi untuk setiap menu Bakso Lintang'
              : 'Pantau persediaan dan catat stok fisik bahan baku Bakso Lintang'
          }
          onMenuClick={toggleSidebar}
        />

        <div className="owner-dashboard-content inventory-page">
          {canManageBom && (
            <div className="inventory-page-tabs-row">
              <div
                className="shopping-tabs"
                role="tablist"
                aria-label="Navigasi Stok dan Resep BOM"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'stock'}
                  className={`shopping-tab ${
                    effectiveTab === 'stock' ? 'shopping-tab--active' : ''
                  }`}
                  onClick={() => setActiveTab('stock')}
                >
                  Stok Bahan Baku ({ingredients.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === 'bom'}
                  className={`shopping-tab ${
                    effectiveTab === 'bom' ? 'shopping-tab--active' : ''
                  }`}
                  onClick={() => setActiveTab('bom')}
                >
                  Resep Menu / BOM ({bomMenuCount})
                </button>
              </div>
            </div>
          )}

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
          ) : effectiveTab === 'bom' ? (
            <BomManager
              ingredients={ingredients}
              menus={menuOptions}
              recipeRows={recipeRows}
              onSuccess={() => void loadInventory()}
            />
          ) : (
            <div className="inventory-content">
              <StockStatus ingredients={ingredients} />
              <StockManager
                ingredients={ingredients}
                menuOptions={menuOptions}
                menuNamesByIngredient={menuNamesByIngredient}
                menuIdsByIngredient={menuIdsByIngredient}
                onSuccess={() => void loadInventory()}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
