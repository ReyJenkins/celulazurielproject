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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      cell_attendance: {
        Row: {
          created_at: string
          id: string
          is_visitor: boolean
          meeting_id: string
          member_id: string | null
          present: boolean
          visitor_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_visitor?: boolean
          meeting_id: string
          member_id?: string | null
          present?: boolean
          visitor_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_visitor?: boolean
          meeting_id?: string
          member_id?: string | null
          present?: boolean
          visitor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cell_attendance_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "cell_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cell_attendance_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cell_attendance_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members_public"
            referencedColumns: ["id"]
          },
        ]
      }
      cell_meetings: {
        Row: {
          created_at: string
          date: string
          id: string
          leader_id: string | null
          location: string | null
          notes: string | null
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          leader_id?: string | null
          location?: string | null
          notes?: string | null
          topic?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          leader_id?: string | null
          location?: string | null
          notes?: string | null
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cell_meetings_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          category: string
          created_at: string
          criado_por: string | null
          description: string | null
          ends_at: string | null
          id: string
          starts_at: string
          title: string
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          category?: string
          created_at?: string
          criado_por?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          starts_at: string
          title: string
          topic?: string | null
        }
        Update: {
          address?: string | null
          category?: string
          created_at?: string
          criado_por?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          starts_at?: string
          title?: string
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_photos: {
        Row: {
          category: string
          created_at: string
          criado_por: string | null
          description: string | null
          id: string
          image_url: string
          taken_on: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          criado_por?: string | null
          description?: string | null
          id?: string
          image_url: string
          taken_on?: string | null
          title?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          criado_por?: string | null
          description?: string | null
          id?: string
          image_url?: string
          taken_on?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gallery_photos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_acessos: {
        Row: {
          data_acesso: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data_acesso?: string
          id?: string
          user_id: string
        }
        Update: {
          data_acesso?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "historico_acessos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address: string | null
          criado_por: string | null
          id: string
          kind: string
          latitude: number
          longitude: number
          name: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          criado_por?: string | null
          id?: string
          kind: string
          latitude: number
          longitude: number
          name: string
        }
        Update: {
          address?: string | null
          criado_por?: string | null
          id?: string
          kind?: string
          latitude?: number
          longitude?: number
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          address: string | null
          bio: string | null
          birth_date: string | null
          created_at: string
          criado_por: string | null
          full_name: string
          id: string
          latitude: number | null
          longitude: number | null
          phone: string | null
          photo_url: string | null
          role_title: string
          show_on_map: boolean
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          bio?: string | null
          birth_date?: string | null
          created_at?: string
          criado_por?: string | null
          full_name: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          phone?: string | null
          photo_url?: string | null
          role_title?: string
          show_on_map?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          bio?: string | null
          birth_date?: string | null
          created_at?: string
          criado_por?: string | null
          full_name?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          phone?: string | null
          photo_url?: string | null
          role_title?: string
          show_on_map?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "members_user_id_fkey"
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
          email: string | null
          id: string
          nome: string | null
          papel: Database["public"]["Enums"]["papel_usuario"]
          pin_hash: string | null
          pin_tentativas: number
          status_acesso: Database["public"]["Enums"]["status_acesso"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          nome?: string | null
          papel?: Database["public"]["Enums"]["papel_usuario"]
          pin_hash?: string | null
          pin_tentativas?: number
          status_acesso?: Database["public"]["Enums"]["status_acesso"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          nome?: string | null
          papel?: Database["public"]["Enums"]["papel_usuario"]
          pin_hash?: string | null
          pin_tentativas?: number
          status_acesso?: Database["public"]["Enums"]["status_acesso"]
          updated_at?: string
        }
        Relationships: []
      }
      solicitacoes_alteracao: {
        Row: {
          created_at: string
          dados_novos: Json | null
          id: string
          registro_id: string
          revisado_em: string | null
          revisado_por: string | null
          solicitante_id: string
          status: string
          tabela_alvo: string
          tipo_solicitacao: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dados_novos?: Json | null
          id?: string
          registro_id: string
          revisado_em?: string | null
          revisado_por?: string | null
          solicitante_id?: string
          status?: string
          tabela_alvo: string
          tipo_solicitacao: string
        }
        Update: {
          created_at?: string
          dados_novos?: Json | null
          id?: string
          registro_id?: string
          revisado_em?: string | null
          revisado_por?: string | null
          solicitante_id?: string
          status?: string
          tabela_alvo?: string
          tipo_solicitacao?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_alteracao_revisado_por_fkey"
            columns: ["revisado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_alteracao_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      members_public: {
        Row: {
          bio: string | null
          birth_date: string | null
          full_name: string | null
          id: string | null
          latitude: number | null
          longitude: number | null
          photo_url: string | null
          role_title: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          birth_date?: string | null
          full_name?: string | null
          id?: string | null
          latitude?: never
          longitude?: never
          photo_url?: string | null
          role_title?: string | null
        }
        Update: {
          bio?: string | null
          birth_date?: string | null
          full_name?: string | null
          id?: string | null
          latitude?: never
          longitude?: never
          photo_url?: string | null
          role_title?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      decidir_solicitacao: {
        Args: { _aprovar: boolean; _id: string }
        Returns: undefined
      }
      definir_pin: { Args: { _pin: string }; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_editor: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_master: { Args: Record<PropertyKey, never>; Returns: boolean }
      meu_papel: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["papel_usuario"]
      }
      registrar_acesso: { Args: Record<PropertyKey, never>; Returns: undefined }
      tem_pin: { Args: Record<PropertyKey, never>; Returns: boolean }
      transferir_titularidade_master: {
        Args: { novo_master_id: string }
        Returns: undefined
      }
      verificar_pin: { Args: { _email: string; _pin: string }; Returns: string }
    }
    Enums: {
      app_role: "leader" | "member"
      papel_usuario: "Master" | "Admin" | "Comum"
      status_acesso: "Pendente" | "Aprovado" | "Bloqueado"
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
      app_role: ["leader", "member"],
      papel_usuario: ["Master", "Admin", "Comum"],
      status_acesso: ["Pendente", "Aprovado", "Bloqueado"],
    },
  },
} as const
