import type { MenuCategory } from '@/lib/types';
import categoryMappings from '../public/demo/menu_categories.json';

const CATEGORY_BY_MENU = new Map<string, MenuCategory>(
  categoryMappings.map((item) => [
    normalizeMenuName(item.menuName),
    item.category as MenuCategory,
  ]),
);

export function normalizeMenuName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

const UNCATEGORIZED_EXACT_OR_KEYWORDS = ['custom amount', 'custom item'];

const CATEGORY_KEYWORD_RULES: Array<{
  category: MenuCategory;
  keywords: string[];
}> = [
  {
    category: 'bundle_package',
    keywords: ['paket', 'bundle', 'combo', 'hemat', 'komplit'],
  },
  {
    category: 'ice_cream_aice',
    keywords: [
      'aice',
      'ice cream',
      'es krim',
      'crispy',
      'stik',
      'stick',
      'sundae',
      'miki',
      'sweet corn',
      'choco malt',
      'mochi',
      'taro',
      'semangka',
      'nanas',
      'strawbery',
      'strawberry',
    ],
  },
  {
    category: 'gorengan',
    keywords: [
      'goreng',
      'pangsit goreng',
      'kerupuk',
      'cireng',
      'risol',
      'otak-otak',
    ],
  },
  {
    category: 'minuman',
    keywords: [
      'air mineral',
      'air putih',
      'es teler',
      'es teh',
      'es jeruk',
      'es ',
      'lemontea',
      'lemon tea',
      'teh hangat',
      'teh botol',
      'teh tawar',
      'teh manis',
      'teh ',
      'jeruk',
      'refill',
      'kopi',
      'jus',
      'juice',
      'sirup',
      'soda',
      'milo',
      'susu',
      'minuman',
      'hangat',
      'dingin',
    ],
  },
  {
    category: 'mie',
    keywords: ['mie', 'bihun', 'kwetiau', 'sohun', 'soun'],
  },
  {
    category: 'tambahan',
    keywords: [
      'tahu',
      'somay',
      'siomay',
      'lontong',
      'tetelan',
      'kemasan',
      'nasi',
      'sambal',
      'kuah',
      'topping',
      'extra',
      'ekstra',
      'saos',
      'saus',
      'kecap',
    ],
  },
  {
    category: 'bakso',
    keywords: [
      'bakso',
      'pentol',
      'urat',
      'mercon',
      'halus',
      'kasar',
      'isi telor',
      'isi telur',
      'telor puyuh',
      'telur puyuh',
      'telor ayam',
      'telur ayam',
      'telur asin',
      'telor asin',
      'keju',
      'jamur',
      'jumbo',
      'merekah',
      'beranak',
      'iga',
      'rusuk',
    ],
  },
];

export function getMenuCategory(menuName: string): MenuCategory {
  const normalized = normalizeMenuName(menuName);
  if (!normalized) return 'uncategorized';

  // Lapis 1: Kamus nama persis dari master menu_categories.json
  const exact = CATEGORY_BY_MENU.get(normalized);
  if (exact) return exact;

  // Item non-menu (seperti Custom Amount) tetap Uncategorized
  if (
    UNCATEGORIZED_EXACT_OR_KEYWORDS.some((keyword) =>
      normalized.includes(keyword),
    )
  ) {
    return 'uncategorized';
  }

  // Lapis 2: Kamus kata kunci pintar berurutan berdasarkan prioritas
  for (const rule of CATEGORY_KEYWORD_RULES) {
    if (
      rule.keywords.some((keyword) =>
        keyword.endsWith(' ')
          ? normalized.startsWith(keyword) || normalized.includes(` ${keyword}`)
          : normalized.includes(keyword),
      )
    ) {
      return rule.category;
    }
  }

  return 'uncategorized';
}
