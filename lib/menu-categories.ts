import type { MenuCategory } from '@/lib/types';
import categoryMappings from '../public/demo/menu_categories.json';

const CATEGORY_BY_MENU = new Map<string, MenuCategory>(
  categoryMappings.map((item) => [
    normalizeMenuName(item.menuName),
    item.category as MenuCategory,
  ]),
);

export function normalizeMenuName(value: string) {
  return value.trim().toLowerCase();
}

export function getMenuCategory(menuName: string): MenuCategory {
  return (
    CATEGORY_BY_MENU.get(normalizeMenuName(menuName)) ??
    'uncategorized'
  );
}
