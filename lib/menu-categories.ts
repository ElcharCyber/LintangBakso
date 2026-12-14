import type { MenuCategory } from '@/lib/types';

export const MENU_CATEGORY_OPTIONS: MenuCategory[] = [
  'bakso',
  'bundle_package',
  'gorengan',
  'ice_cream_aice',
  'mie',
  'minuman',
  'tambahan',
  'uncategorized',
];

export const MENU_CATEGORY_LABELS: Record<MenuCategory, string> = {
  bakso: 'Bakso',
  bundle_package: 'Bundle Package',
  gorengan: 'Gorengan',
  ice_cream_aice: 'Ice Cream Aice',
  mie: 'Mie',
  minuman: 'Minuman',
  tambahan: 'Tambahan',
  uncategorized: 'Uncategorized',
};

export function getMenuCategoryLabel(category: MenuCategory): string {
  return MENU_CATEGORY_LABELS[category] ?? 'Uncategorized';
}

export function normalizeMenuName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

const EXACT_MENU_CATEGORY_MAP: Record<string, MenuCategory> = {
  'adonan bakso': 'bakso',
  'bakso kecil': 'bakso',
  'bakso isi keju': 'bakso',
  'bakso jamur': 'bakso',
  'bakso urat jumbo': 'bakso',
  'bakso mercon besar': 'bakso',
  'bakso urat kecil': 'bakso',
  'bakso jumbo merekah': 'bakso',
  'bakso kotak': 'bakso',
  'bakso jagung': 'bakso',
  'bakso telur asin': 'bakso',
  'halus special': 'bakso',
  'isi telor puyuh': 'bakso',
  'isi telor ayam': 'bakso',

  'bakso goreng': 'gorengan',
  'goreng isi ayam': 'gorengan',
  'goreng panjang': 'gorengan',
  'goreng kembang': 'gorengan',

  'mie kuning/putih': 'mie',
  'mie ayam': 'mie',
  'pangsit mie': 'mie',
  'mie gebres': 'mie',
  'mie barbeque': 'mie',
  'mie spicy barbeque': 'mie',

  'es teh/lemontea refill': 'minuman',
  'es teh tawar': 'minuman',
  'teh hangat': 'minuman',
  'teh hangat tawar': 'minuman',
  'teh botol': 'minuman',
  'es jeruk': 'minuman',
  'jeruk hangat': 'minuman',
  'es teler regular': 'minuman',
  'es teler large': 'minuman',
  'air mineral': 'minuman',
  'air putih': 'minuman',

  tahu: 'tambahan',
  'tahu putih': 'tambahan',
  somay: 'tambahan',
  lontong: 'tambahan',
  tetelan: 'tambahan',
  kemasan: 'tambahan',
};

export const DICTIONARY_MENU_CATEGORIES: MenuCategory[] =
  MENU_CATEGORY_OPTIONS.filter((category) =>
    Object.values(EXACT_MENU_CATEGORY_MAP).includes(category),
  );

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

  // Lapis 1: Kamus nama persis di lib/menu-categories.ts
  const exact = EXACT_MENU_CATEGORY_MAP[normalized];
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
