export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          phone: string | null;
          avatar_url: string | null;
          role: 'owner' | 'kitchen_staff';
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          phone?: string | null;
          avatar_url?: string | null;
          role: 'owner' | 'kitchen_staff';
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          phone?: string | null;
          avatar_url?: string | null;
          role?: 'owner' | 'kitchen_staff';
          created_at?: string;
        };
        Relationships: [];
      };
      upload_batches: {
        Row: {
          id: string;
          uploaded_by: string;
          file_name: string;
          format: 'csv' | 'xlsx';
          file_hash: string;
          total_rows: number;
          error_rows: number;
          validation_status: string | null;
          uploaded_at: string;
        };
        Insert: {
          id?: string;
          uploaded_by: string;
          file_name: string;
          format: 'csv' | 'xlsx';
          file_hash: string;
          total_rows: number;
          error_rows?: number;
          validation_status?: string | null;
          uploaded_at?: string;
        };
        Update: {
          id?: string;
          uploaded_by?: string;
          file_name?: string;
          format?: 'csv' | 'xlsx';
          file_hash?: string;
          total_rows?: number;
          error_rows?: number;
          validation_status?: string | null;
          uploaded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'upload_batches_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      menus: {
        Row: {
          id: string;
          code: string;
          name: string;
          category: 'bakso' | 'pelengkap' | 'minuman';
          price: number;
          description: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          category: 'bakso' | 'pelengkap' | 'minuman';
          price: number;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          category?: 'bakso' | 'pelengkap' | 'minuman';
          price?: number;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      daily_sales: {
        Row: {
          id: string;
          batch_id: string | null;
          menu_id: string;
          sale_date: string;
          quantity: number;
          revenue: number;
          status: 'sale' | 'refund';
          refund_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          batch_id?: string | null;
          menu_id: string;
          sale_date: string;
          quantity: number;
          revenue: number;
          status?: 'sale' | 'refund';
          refund_reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          batch_id?: string | null;
          menu_id?: string;
          sale_date?: string;
          quantity?: number;
          revenue?: number;
          status?: 'sale' | 'refund';
          refund_reason?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_sales_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'upload_batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_sales_menu_id_fkey';
            columns: ['menu_id'];
            isOneToOne: false;
            referencedRelation: 'menus';
            referencedColumns: ['id'];
          },
        ];
      };
      ingredients: {
        Row: {
          id: string;
          name: string;
          category:
            | 'daging'
            | 'bumbu'
            | 'tepung'
            | 'sayuran'
            | 'kemasan'
            | 'lainnya';
          min_stock_gram: number;
          base_unit: 'gram' | 'ml' | 'pcs' | 'butir';
          purchase_unit:
            | 'gram'
            | 'kg'
            | 'liter'
            | 'pack'
            | 'ikat'
            | 'pcs'
            | 'kotak'
            | 'biji'
            | 'sachet'
            | 'plastik';
          conversion_factor: number;
          package_size: number;
          estimated_price: number | null;
          shelf_life_days: number;
          waste_pct: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          category:
            | 'daging'
            | 'bumbu'
            | 'tepung'
            | 'sayuran'
            | 'kemasan'
            | 'lainnya';
          min_stock_gram: number;
          base_unit: 'gram' | 'ml' | 'pcs' | 'butir';
          purchase_unit:
            | 'gram'
            | 'kg'
            | 'liter'
            | 'pack'
            | 'ikat'
            | 'pcs'
            | 'kotak'
            | 'biji'
            | 'sachet'
            | 'plastik';
          conversion_factor: number;
          package_size?: number;
          estimated_price?: number | null;
          shelf_life_days?: number;
          waste_pct?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          category?:
            | 'daging'
            | 'bumbu'
            | 'tepung'
            | 'sayuran'
            | 'kemasan'
            | 'lainnya';
          min_stock_gram?: number;
          base_unit?: 'gram' | 'ml' | 'pcs' | 'butir';
          purchase_unit?:
            | 'gram'
            | 'kg'
            | 'liter'
            | 'pack'
            | 'ikat'
            | 'pcs'
            | 'kotak'
            | 'biji'
            | 'sachet'
            | 'plastik';
          conversion_factor?: number;
          package_size?: number;
          estimated_price?: number | null;
          shelf_life_days?: number;
          waste_pct?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      daily_inventory_inputs: {
        Row: {
          id: string;
          ingredient_id: string;
          physical_stock: number;
          notes: string | null;
          stock_date: string;
          input_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          ingredient_id: string;
          physical_stock: number;
          notes?: string | null;
          stock_date: string;
          input_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          ingredient_id?: string;
          physical_stock?: number;
          notes?: string | null;
          stock_date?: string;
          input_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_inventory_inputs_ingredient_id_fkey';
            columns: ['ingredient_id'];
            isOneToOne: false;
            referencedRelation: 'ingredients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_inventory_inputs_input_by_fkey';
            columns: ['input_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      recipe_items: {
        Row: {
          id: string;
          menu_id: string;
          ingredient_id: string;
          quantity_per_portion: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          menu_id: string;
          ingredient_id: string;
          quantity_per_portion: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          menu_id?: string;
          ingredient_id?: string;
          quantity_per_portion?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recipe_items_menu_id_fkey';
            columns: ['menu_id'];
            isOneToOne: false;
            referencedRelation: 'menus';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recipe_items_ingredient_id_fkey';
            columns: ['ingredient_id'];
            isOneToOne: false;
            referencedRelation: 'ingredients';
            referencedColumns: ['id'];
          },
        ];
      };
      forecast_runs: {
        Row: {
          id: string;
          generated_at: string;
          model_used: string;
          horizon_days: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          generated_at?: string;
          model_used: string;
          horizon_days: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          generated_at?: string;
          model_used?: string;
          horizon_days?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      menu_forecasts: {
        Row: {
          id: string;
          run_id: string;
          menu_id: string;
          target_date: string;
          predicted_quantity: number;
          lower_bound: number;
          upper_bound: number;
          estimated_revenue: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          run_id: string;
          menu_id: string;
          target_date: string;
          predicted_quantity: number;
          lower_bound: number;
          upper_bound: number;
          estimated_revenue: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          run_id?: string;
          menu_id?: string;
          target_date?: string;
          predicted_quantity?: number;
          lower_bound?: number;
          upper_bound?: number;
          estimated_revenue?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'menu_forecasts_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'forecast_runs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'menu_forecasts_menu_id_fkey';
            columns: ['menu_id'];
            isOneToOne: false;
            referencedRelation: 'menus';
            referencedColumns: ['id'];
          },
        ];
      };
      executive_summaries: {
        Row: {
          id: string;
          run_id: string | null;
          headline: string;
          content: string;
          action_items: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          run_id?: string | null;
          headline: string;
          content: string;
          action_items: string[];
          created_at?: string;
        };
        Update: {
          id?: string;
          run_id?: string | null;
          headline?: string;
          content?: string;
          action_items?: string[];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'executive_summaries_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: true;
            referencedRelation: 'forecast_runs';
            referencedColumns: ['id'];
          },
        ];
      };
      market_trends: {
        Row: {
          id: string;
          name: string;
          type: 'commodity' | 'food_trend';
          kind?: string | null;
          trend_date: string;
          region: string | null;
          price: number | null;
          change_pct: number | null;
          source: string | null;
          payload: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          type: 'commodity' | 'food_trend';
          kind?: string | null;
          trend_date: string;
          region?: string | null;
          price?: number | null;
          change_pct?: number | null;
          source?: string | null;
          payload?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          type?: 'commodity' | 'food_trend';
          kind?: string | null;
          trend_date?: string;
          region?: string | null;
          price?: number | null;
          change_pct?: number | null;
          source?: string | null;
          payload?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      purchase_lists: {
        Row: {
          id: string;
          run_id: string | null;
          purchase_date: string;
          total_cost: number;
          status: string | null;
          is_stock_fallback_zero: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          run_id?: string | null;
          purchase_date: string;
          total_cost: number;
          status?: string | null;
          is_stock_fallback_zero?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          run_id?: string | null;
          purchase_date?: string;
          total_cost?: number;
          status?: string | null;
          is_stock_fallback_zero?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      purchase_list_items: {
        Row: {
          id: string;
          purchase_list_id: string;
          ingredient_id: string;
          gross_requirement: number;
          remaining_stock: number;
          net_requirement: number;
          purchase_quantity: number;
          purchase_unit: string;
          estimated_subtotal: number;
          is_bought: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          purchase_list_id: string;
          ingredient_id: string;
          gross_requirement: number;
          remaining_stock: number;
          net_requirement: number;
          purchase_quantity: number;
          purchase_unit: string;
          estimated_subtotal: number;
          is_bought?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          purchase_list_id?: string;
          ingredient_id?: string;
          gross_requirement?: number;
          remaining_stock?: number;
          net_requirement?: number;
          purchase_quantity?: number;
          purchase_unit?: string;
          estimated_subtotal?: number;
          is_bought?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_list_items_purchase_list_id_fkey';
            columns: ['purchase_list_id'];
            isOneToOne: false;
            referencedRelation: 'purchase_lists';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchase_list_items_ingredient_id_fkey';
            columns: ['ingredient_id'];
            isOneToOne: false;
            referencedRelation: 'ingredients';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      user_role: 'owner' | 'kitchen_staff';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
