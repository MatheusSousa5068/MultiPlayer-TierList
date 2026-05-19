export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      items: {
        Row: {
          id: string
          image_url: string | null
          label: string | null
          position: number
          tier_list_id: string
        }
        Insert: {
          id?: string
          image_url?: string | null
          label?: string | null
          position: number
          tier_list_id: string
        }
        Update: {
          id?: string
          image_url?: string | null
          label?: string | null
          position?: number
          tier_list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_tier_list_id_fkey"
            columns: ["tier_list_id"]
            isOneToOne: false
            referencedRelation: "tier_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      participants: {
        Row: {
          created_at: string
          display_name: string
          id: string
          kicked: boolean
          session_token: string
          tier_list_id: string
        }
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          kicked?: boolean
          session_token: string
          tier_list_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          kicked?: boolean
          session_token?: string
          tier_list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "participants_tier_list_id_fkey"
            columns: ["tier_list_id"]
            isOneToOne: false
            referencedRelation: "tier_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      rankings: {
        Row: {
          item_id: string
          participant_id: string
          tier_id: string
          updated_at: string
        }
        Insert: {
          item_id: string
          participant_id: string
          tier_id: string
          updated_at?: string
        }
        Update: {
          item_id?: string
          participant_id?: string
          tier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rankings_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rankings_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rankings_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      tier_lists: {
        Row: {
          aggregation_method: string
          closed_at: string | null
          closes_at: string
          created_at: string
          description: string | null
          id: string
          owner_id: string
          participant_visibility: string
          slug: string
          title: string
        }
        Insert: {
          aggregation_method: string
          closed_at?: string | null
          closes_at: string
          created_at?: string
          description?: string | null
          id?: string
          owner_id: string
          participant_visibility: string
          slug: string
          title: string
        }
        Update: {
          aggregation_method?: string
          closed_at?: string | null
          closes_at?: string
          created_at?: string
          description?: string | null
          id?: string
          owner_id?: string
          participant_visibility?: string
          slug?: string
          title?: string
        }
        Relationships: []
      }
      tiers: {
        Row: {
          color: string | null
          id: string
          label: string
          position: number
          tier_list_id: string
        }
        Insert: {
          color?: string | null
          id?: string
          label: string
          position: number
          tier_list_id: string
        }
        Update: {
          color?: string | null
          id?: string
          label?: string
          position?: number
          tier_list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tiers_tier_list_id_fkey"
            columns: ["tier_list_id"]
            isOneToOne: false
            referencedRelation: "tier_lists"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      close_tier_list_now: { Args: { p_tier_list_id: string }; Returns: string }
      delete_ranking: {
        Args: { p_item_id: string; p_session_token: string }
        Returns: undefined
      }
      get_my_participant: {
        Args: { p_session_token: string }
        Returns: {
          closed: boolean
          display_name: string
          kicked: boolean
          participant_id: string
          tier_list_id: string
          tier_list_slug: string
        }[]
      }
      join_tier_list: {
        Args: { p_display_name: string; p_slug: string }
        Returns: string
      }
      kick_participant: {
        Args: { p_participant_id: string }
        Returns: undefined
      }
      upsert_ranking: {
        Args: { p_item_id: string; p_session_token: string; p_tier_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
