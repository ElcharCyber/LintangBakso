import { apiRequest } from '@/lib/api';

export interface MenuIngredient {
  ingredientId: string;
  ingredientName: string;
  quantityPerPortion: number;
  unit: string;
  baseUnit: string;
  purchaseUnit: string;
}

export interface MenuIngredientsData {
  menuId: string;
  menuName: string;
  ingredients: MenuIngredient[];
}

export async function getMenuIngredients(
  menuName: string,
): Promise<MenuIngredientsData> {
  const normalizedName = menuName.trim();

  if (!normalizedName) {
    throw new Error('Nama menu wajib diisi.');
  }

  return apiRequest<MenuIngredientsData>(
    `/api/menu-ingredients/${encodeURIComponent(normalizedName)}`,
    {
      method: 'GET',
    },
  );
}

export interface MenuIngredientInput {
  ingredientId: string;
  quantityPerPortion: number;
}

export async function saveMenuIngredients(
  menuName: string,
  items: MenuIngredientInput[],
): Promise<MenuIngredientsData> {
  const normalizedName = menuName.trim();

  if (!normalizedName) {
    throw new Error('Nama menu wajib diisi.');
  }

  return apiRequest<MenuIngredientsData>(
    `/api/menu-ingredients/${encodeURIComponent(normalizedName)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ items }),
    },
  );
}
