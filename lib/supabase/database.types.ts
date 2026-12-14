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
          email: string | null;
          phone: string | null;
          avatar_url: string | null;
          role: 'owner' | 'kitchen_staff';
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          role?: 'owner' | 'kitchen_staff';
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string | null;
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
          uploaded_by: string | null;
          file_name: string;
          file_hash: string;
          format: 'csv' | 'xlsx';
          validation_status: string;
          validation_message: string | null;
          total_rows: number;
          error_rows: number;
          uploaded_at: string;
        };
        Insert: {
          id?: string;
          uploaded_by: string | null;
          file_name: string;
          file_hash: string;
          format: 'csv' | 'xlsx';
          validation_status: string;
          validation_message?: string | null;
          total_rows?: number;
          error_rows?: number;
          uploaded_at?: string;
        };
        Update: {
          id?: string;
          uploaded_by?: string | null;
          file_name?: string;
          file_hash?: string;
          format?: 'csv' | 'xlsx';
          validation_status?: string;
          validation_message?: string | null;
          total_rows?: number;
          error_rows?: number;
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
          category: 'bakso' | 'pelengkap' | 'minuman' | null;
          price: number;
          is_active: boolean;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          category?: 'bakso' | 'pelengkap' | 'minuman' | null;
          price?: number;
          is_active?: boolean;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          category?: 'bakso' | 'pelengkap' | 'minuman' | null;
          price?: number;
          is_active?: boolean;
        };
        Relationships: [];
      };
      daily_sales: {
        Row: {
          id: string;
          upload_id: string;
          menu_id: string;
          sale_date: string;
          quantity: number;
          revenue: number;
          created_at: string;
          status: 'sale' | 'refund';
          refund_reason: string | null;
          payment_method: string | null;
          sales_channel: string | null;
          visit_hour: number | null;
        };
        Insert: {
          id?: string;
          upload_id: string;
          menu_id: string;
          sale_date: string;
          quantity: number;
          revenue: number;
          created_at?: string;
          status?: 'sale' | 'refund';
          refund_reason?: string | null;
          payment_method?: string | null;
          sales_channel?: string | null;
          visit_hour?: number | null;
        };
        Update: {
          id?: string;
          upload_id?: string;
          menu_id?: string;
          sale_date?: string;
          quantity?: number;
          revenue?: number;
          created_at?: string;
          status?: 'sale' | 'refund';
          refund_reason?: string | null;
          payment_method?: string | null;
          sales_channel?: string | null;
          visit_hour?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_sales_upload_id_fkey';
            columns: ['upload_id'];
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
            | 'lainnya'
            | null;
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
          grams_per_unit: number | null;
          estimated_price: number;
          min_stock_gram: number;
        };
        Insert: {
          id?: string;
          name: string;
          category?:
            | 'daging'
            | 'bumbu'
            | 'tepung'
            | 'sayuran'
            | 'kemasan'
            | 'lainnya'
            | null;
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
          conversion_factor?: number;
          grams_per_unit?: number | null;
          estimated_price?: number;
          min_stock_gram?: number;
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
            | 'lainnya'
            | null;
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
          grams_per_unit?: number | null;
          estimated_price?: number;
          min_stock_gram?: number;
        };
        Relationships: [];
      };
      daily_inventory_inputs: {
        Row: {
          id: string;
          ingredient_id: string;
          input_by: string | null;
          stock_date: string;
          physical_stock: number;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          ingredient_id: string;
          input_by: string | null;
          stock_date: string;
          physical_stock?: number;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          ingredient_id?: string;
          input_by?: string | null;
          stock_date?: string;
          physical_stock?: number;
          notes?: string | null;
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
          menu_id: string;
          ingredient_id: string;
          quantity_per_portion: number;
          unit: string;
        };
        Insert: {
          menu_id: string;
          ingredient_id: string;
          quantity_per_portion: number;
          unit: string;
        };
        Update: {
          menu_id?: string;
          ingredient_id?: string;
          quantity_per_portion?: number;
          unit?: string;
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
          history_start_date: string;
          horizon_days: number;
          model_used: string;
          status: string;
          generated_at: string;
        };
        Insert: {
          id?: string;
          history_start_date: string;
          horizon_days?: number;
          model_used: string;
          status: string;
          generated_at?: string;
        };
        Update: {
          id?: string;
          history_start_date?: string;
          horizon_days?: number;
          model_used?: string;
          status?: string;
          generated_at?: string;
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
          lower_bound: number | null;
          upper_bound: number | null;
          estimated_revenue: number;
        };
        Insert: {
          id?: string;
          run_id: string;
          menu_id: string;
          target_date: string;
          predicted_quantity: number;
          lower_bound?: number | null;
          upper_bound?: number | null;
          estimated_revenue: number;
        };
        Update: {
          id?: string;
          run_id?: string;
          menu_id?: string;
          target_date?: string;
          predicted_quantity?: number;
          lower_bound?: number | null;
          upper_bound?: number | null;
          estimated_revenue?: number;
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
          id: number;
          run_id: string | null;
          summary_date: string;
          headline: string | null;
          content: string | null;
          summary_text: string | null;
          action_items: Json;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: number;
          run_id?: string | null;
          summary_date: string;
          headline?: string | null;
          content?: string | null;
          summary_text?: string | null;
          action_items: Json;
          payload: Json;
          created_at?: string;
        };
        Update: {
          id?: number;
          run_id?: string | null;
          summary_date?: string;
          headline?: string | null;
          content?: string | null;
          summary_text?: string | null;
          action_items?: Json;
          payload?: Json;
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
          id: number;
          kind: string | null;
          type: string | null;
          item: string | null;
          name: string | null;
          trend_date: string;
          region: string;
          price: number | null;
          change_pct: number | null;
          source: string | null;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: number;
          kind?: string | null;
          type?: string | null;
          item?: string | null;
          name?: string | null;
          trend_date: string;
          region: string;
          price?: number | null;
          change_pct?: number | null;
          source?: string | null;
          payload: Json;
          created_at?: string;
        };
        Update: {
          id?: number;
          kind?: string | null;
          type?: string | null;
          item?: string | null;
          name?: string | null;
          trend_date?: string;
          region?: string;
          price?: number | null;
          change_pct?: number | null;
          source?: string | null;
          payload?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      purchase_lists: {
        Row: {
          id: string;
          run_id: string;
          purchase_date: string;
          total_cost: number;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          run_id: string;
          purchase_date: string;
          total_cost?: number;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          run_id?: string;
          purchase_date?: string;
          total_cost?: number;
          status?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_lists_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'forecast_runs';
            referencedColumns: ['id'];
          },
        ];
      };
      purchase_list_items: {
        Row: {
          id: string;
          list_id: string;
          ingredient_id: string;
          gross_requirement: number;
          remaining_stock: number;
          net_requirement: number;
          purchase_quantity: number;
          purchase_unit: string;
          estimated_subtotal: number;
          is_bought: boolean;
        };
        Insert: {
          id?: string;
          list_id: string;
          ingredient_id: string;
          gross_requirement?: number;
          remaining_stock?: number;
          net_requirement?: number;
          purchase_quantity?: number;
          purchase_unit: string;
          estimated_subtotal?: number;
          is_bought?: boolean;
        };
        Update: {
          id?: string;
          list_id?: string;
          ingredient_id?: string;
          gross_requirement?: number;
          remaining_stock?: number;
          net_requirement?: number;
          purchase_quantity?: number;
          purchase_unit?: string;
          estimated_subtotal?: number;
          is_bought?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_list_items_list_id_fkey';
            columns: ['list_id'];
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
