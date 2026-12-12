export interface BomDemandItem {
  menu_id: string;
  menu_name: string;
  ingredient_id: string;
  ingredient_name: string;
  base_unit: string;
  qty_per_portion: number;
  projected_portions: number;
  kebutuhan_kotor: number;
  purchase_unit: string;
  conversion_factor: number;
  jumlah_pembelian: number;
  market_trend_price: number | null;
  price_source: 'radar_tren_pasar';
  estimasi_biaya: number;
}

export interface BomDemandData {
  status: 'ready';
  ssot_version: string;
  parameters: {
    demand_factor_input: number;
    demand_factor_applied: number;
    source: string;
    stock_source: 'none';
    air_mineral_excluded: true;
  };
  summary: {
    total_menu_ingredients: number;
    total_projected_portions: number;
    total_estimasi_biaya: number;
  };
  items: BomDemandItem[];
}

export interface DailyShoppingRecommendation {
  status: 'ready';
  ssot_version: string;
  parameters: {
    demand_factor_input: number;
    demand_factor_applied: number;
    stock_source: 'none';
    air_mineral_excluded: true;
  };
  summary: {
    total_ingredients: number;
    items_to_buy: number;
    total_estimasi_biaya: number;
  };
  items: Array<{
    ingredient_id: string;
    name: string;
    base_unit: string;
    kebutuhan_kotor: number;
    purchase_unit: string;
    conversion_factor: number;
    jumlah_pembelian: number;
    market_trend_price: number | null;
    price_source: 'radar_tren_pasar';
    estimasi_biaya: number;
    menu_sources: Array<{
      menu_name: string;
      qty_per_portion: number;
      projected_portions: number;
      kebutuhan_kotor: number;
    }>;
  }>;
}

export async function getBomDemandData(): Promise<BomDemandData> {
  const response = await fetch(
    '/demo/bom_target_kebutuhan_demand.json',
    {
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    throw new Error('Data BOM target kebutuhan demand belum tersedia.');
  }

  return (await response.json()) as BomDemandData;
}

export function getBomItemsForMenu(
  data: BomDemandData,
  menuName: string,
) {
  const normalizedMenuName = menuName.trim().toLowerCase();

  return data.items.filter(
    (item) =>
      item.menu_name.trim().toLowerCase() === normalizedMenuName,
  );
}

export async function getDailyShoppingRecommendation(): Promise<DailyShoppingRecommendation> {
  const response = await fetch(
    '/demo/daily_shopping_recommendation.json',
    {
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    throw new Error('Rekomendasi belanja demand belum tersedia.');
  }

  return (await response.json()) as DailyShoppingRecommendation;
}
