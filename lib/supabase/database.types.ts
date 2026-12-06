// File ini DIBUAT OTOMATIS dari skema Supabase (MCP generate_typescript_types).
// Jangan diedit manual. Generate ulang setiap ada migration baru.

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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          payload: NonNullable<Json>
          type: Database["public"]["Enums"]["activity_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          payload?: NonNullable<Json>
          type: Database["public"]["Enums"]["activity_type"]
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          payload?: NonNullable<Json>
          type?: Database["public"]["Enums"]["activity_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_lead_id_user_id_fkey"
            columns: ["lead_id", "user_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      category_rules: {
        Row: {
          aktif: boolean
          config: NonNullable<Json>
          created_at: string
          id: string
          nama: string
          priority: number
          rule_type: Database["public"]["Enums"]["rule_type"]
          target_kategori: Database["public"]["Enums"]["lead_kategori"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          nama: string
          priority?: number
          rule_type: Database["public"]["Enums"]["rule_type"]
          target_kategori: Database["public"]["Enums"]["lead_kategori"]
          user_id?: string
        }
        Update: {
          aktif?: boolean
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          nama?: string
          priority?: number
          rule_type?: Database["public"]["Enums"]["rule_type"]
          target_kategori?: Database["public"]["Enums"]["lead_kategori"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_rules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      faq_templates: {
        Row: {
          aktif: boolean
          created_at: string
          id: string
          jawaban: string
          judul: string
          keywords: string[]
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          id?: string
          jawaban: string
          judul: string
          keywords?: string[]
          usage_count?: number
          user_id?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          id?: string
          jawaban?: string
          judul?: string
          keywords?: string[]
          usage_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "faq_templates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          completed_at: string | null
          created_at: string
          due_at: string
          id: string
          kind: Database["public"]["Enums"]["followup_kind"]
          lead_id: string
          note: string | null
          sequence_day: number | null
          status: Database["public"]["Enums"]["followup_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          due_at: string
          id?: string
          kind: Database["public"]["Enums"]["followup_kind"]
          lead_id: string
          note?: string | null
          sequence_day?: number | null
          status?: Database["public"]["Enums"]["followup_status"]
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          due_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["followup_kind"]
          lead_id?: string
          note?: string | null
          sequence_day?: number | null
          status?: Database["public"]["Enums"]["followup_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_lead_id_user_id_fkey"
            columns: ["lead_id", "user_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      leads: {
        Row: {
          created_at: string
          daerah: string | null
          field_sources: NonNullable<Json>
          id: string
          is_simulated: boolean
          jumlah_pax: number | null
          kategori: Database["public"]["Enums"]["lead_kategori"]
          kategori_override: boolean
          kategori_reason: string | null
          kategori_saran: Database["public"]["Enums"]["lead_kategori"] | null
          kategori_saran_alasan: string | null
          kategori_saran_dismissed: boolean
          keterangan: string | null
          last_inbound_at: string | null
          last_message_at: string | null
          nama: string | null
          no_telp: string
          package_id: string | null
          prioritas: string[]
          request_khusus: string | null
          sumber: Database["public"]["Enums"]["lead_sumber"] | null
          tahap: Database["public"]["Enums"]["lead_tahap"]
          tanggal_masuk: string
          unread_count: number
          updated_at: string
          user_id: string
          wa_account_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daerah?: string | null
          field_sources?: NonNullable<Json>
          id?: string
          is_simulated?: boolean
          jumlah_pax?: number | null
          kategori?: Database["public"]["Enums"]["lead_kategori"]
          kategori_override?: boolean
          kategori_reason?: string | null
          kategori_saran?: Database["public"]["Enums"]["lead_kategori"] | null
          kategori_saran_alasan?: string | null
          kategori_saran_dismissed?: boolean
          keterangan?: string | null
          last_inbound_at?: string | null
          last_message_at?: string | null
          nama?: string | null
          no_telp: string
          package_id?: string | null
          prioritas?: string[]
          request_khusus?: string | null
          sumber?: Database["public"]["Enums"]["lead_sumber"] | null
          tahap?: Database["public"]["Enums"]["lead_tahap"]
          tanggal_masuk?: string
          unread_count?: number
          updated_at?: string
          user_id?: string
          wa_account_id?: string | null
        }
        Update: {
          created_at?: string
          daerah?: string | null
          field_sources?: NonNullable<Json>
          id?: string
          is_simulated?: boolean
          jumlah_pax?: number | null
          kategori?: Database["public"]["Enums"]["lead_kategori"]
          kategori_override?: boolean
          kategori_reason?: string | null
          kategori_saran?: Database["public"]["Enums"]["lead_kategori"] | null
          kategori_saran_alasan?: string | null
          kategori_saran_dismissed?: boolean
          keterangan?: string | null
          last_inbound_at?: string | null
          last_message_at?: string | null
          nama?: string | null
          no_telp?: string
          package_id?: string | null
          prioritas?: string[]
          request_khusus?: string | null
          sumber?: Database["public"]["Enums"]["lead_sumber"] | null
          tahap?: Database["public"]["Enums"]["lead_tahap"]
          tanggal_masuk?: string
          unread_count?: number
          updated_at?: string
          user_id?: string
          wa_account_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_wa_account_id_fkey"
            columns: ["wa_account_id"]
            isOneToOne: false
            referencedRelation: "wa_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string | null
          created_at: string
          direction: Database["public"]["Enums"]["message_direction"]
          id: string
          is_simulated: boolean
          lead_id: string
          raw: Json | null
          status: Database["public"]["Enums"]["message_status"]
          template_id: string | null
          user_id: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          direction: Database["public"]["Enums"]["message_direction"]
          id?: string
          is_simulated?: boolean
          lead_id: string
          raw?: Json | null
          status: Database["public"]["Enums"]["message_status"]
          template_id?: string | null
          user_id?: string
          wa_message_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          direction?: Database["public"]["Enums"]["message_direction"]
          id?: string
          is_simulated?: boolean
          lead_id?: string
          raw?: Json | null
          status?: Database["public"]["Enums"]["message_status"]
          template_id?: string | null
          user_id?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_lead_id_user_id_fkey"
            columns: ["lead_id", "user_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "messages_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "faq_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          aktif: boolean
          created_at: string
          id: string
          keywords: string[]
          nama: string
          urutan: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aktif?: boolean
          created_at?: string
          id?: string
          keywords?: string[]
          nama: string
          urutan?: number
          user_id?: string
        }
        Update: {
          aktif?: boolean
          created_at?: string
          id?: string
          keywords?: string[]
          nama?: string
          urutan?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          followup_days: number[]
          followup_time: string
          id: string
          is_demo: boolean
          nama_agen: string | null
          nama_travel: string | null
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followup_days?: number[]
          followup_time?: string
          id: string
          is_demo?: boolean
          nama_agen?: string | null
          nama_travel?: string | null
          timezone?: string
        }
        Update: {
          created_at?: string
          followup_days?: number[]
          followup_time?: string
          id?: string
          is_demo?: boolean
          nama_agen?: string | null
          nama_travel?: string | null
          timezone?: string
        }
        Relationships: []
      }
      wa_accounts: {
        Row: {
          created_at: string
          display_phone: string | null
          id: string
          is_sandbox: boolean
          phone_number_id: string
          user_id: string
          waba_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_phone?: string | null
          id?: string
          is_sandbox?: boolean
          phone_number_id: string
          user_id?: string
          waba_id?: string | null
        }
        Update: {
          created_at?: string
          display_phone?: string | null
          id?: string
          is_sandbox?: boolean
          phone_number_id?: string
          user_id?: string
          waba_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wa_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      reset_demo_data: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      activity_type:
        | "lead_created"
        | "message_in"
        | "message_out"
        | "category_changed"
        | "stage_changed"
        | "field_updated"
        | "followup_done"
      followup_kind: "auto" | "manual"
      followup_status: "pending" | "done" | "skipped" | "cancelled"
      lead_kategori: "COLD" | "WARM" | "HOT"
      lead_sumber: "Referral" | "Meta Ads" | "Repeat Order"
      lead_tahap:
        | "Baru"
        | "Dihubungi"
        | "Negosiasi"
        | "DP"
        | "Closing"
        | "Batal"
      message_direction: "in" | "out"
      message_status: "received" | "sent" | "delivered" | "read" | "failed"
      rule_type: "completeness" | "keyword"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      activity_type: [
        "lead_created",
        "message_in",
        "message_out",
        "category_changed",
        "stage_changed",
        "field_updated",
        "followup_done",
      ],
      followup_kind: ["auto", "manual"],
      followup_status: ["pending", "done", "skipped", "cancelled"],
      lead_kategori: ["COLD", "WARM", "HOT"],
      lead_sumber: ["Referral", "Meta Ads", "Repeat Order"],
      lead_tahap: ["Baru", "Dihubungi", "Negosiasi", "DP", "Closing", "Batal"],
      message_direction: ["in", "out"],
      message_status: ["received", "sent", "delivered", "read", "failed"],
      rule_type: ["completeness", "keyword"],
    },
  },
} as const
