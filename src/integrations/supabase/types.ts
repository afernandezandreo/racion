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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ajustes_cambios: {
        Row: {
          created_at: string
          descripcion: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion: string
          id?: string
        }
        Update: {
          created_at?: string
          descripcion?: string
          id?: string
        }
        Relationships: []
      }
      ajustes_clinicos: {
        Row: {
          bajas_vigilar: number
          caida_alerta: number
          caida_vigilar: number
          corte_bajo: number
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bajas_vigilar?: number
          caida_alerta?: number
          caida_vigilar?: number
          corte_bajo?: number
          id?: number
          updated_at?: string
        }
        Update: {
          bajas_vigilar?: number
          caida_alerta?: number
          caida_vigilar?: number
          corte_bajo?: number
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      aprobaciones_familia: {
        Row: {
          aprobado_at: string
          id: string
          residente_id: string
          semana: string
        }
        ComputedFields: never
        Insert: {
          aprobado_at?: string
          id?: string
          residente_id: string
          semana: string
        }
        Update: {
          aprobado_at?: string
          id?: string
          residente_id?: string
          semana?: string
        }
        Relationships: []
      }
      bandejas_evento: {
        Row: {
          created_at: string
          foto_url: string | null
          id: string
          porcentaje_final: number
          porcentaje_ia: number | null
          porcentaje_persona: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          foto_url?: string | null
          id?: string
          porcentaje_final: number
          porcentaje_ia?: number | null
          porcentaje_persona?: number | null
        }
        Update: {
          created_at?: string
          foto_url?: string | null
          id?: string
          porcentaje_final?: number
          porcentaje_ia?: number | null
          porcentaje_persona?: number | null
        }
        Relationships: []
      }
      exportaciones: {
        Row: {
          desde: string
          fecha: string
          hasta: string
          id: string
          residente_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          desde: string
          fecha?: string
          hasta: string
          id?: string
          residente_id?: string | null
          tipo: string
        }
        Update: {
          desde?: string
          fecha?: string
          hasta?: string
          id?: string
          residente_id?: string | null
          tipo?: string
        }
        Relationships: []
      }
      llamadas_ia: {
        Row: {
          fecha: string
          id: string
          milisegundos: number | null
          modelo: string
          ok: boolean
          tipo: string
          tokens_entrada: number | null
          tokens_salida: number | null
        }
        ComputedFields: never
        Insert: {
          fecha?: string
          id?: string
          milisegundos?: number | null
          modelo: string
          ok?: boolean
          tipo?: string
          tokens_entrada?: number | null
          tokens_salida?: number | null
        }
        Update: {
          fecha?: string
          id?: string
          milisegundos?: number | null
          modelo?: string
          ok?: boolean
          tipo?: string
          tokens_entrada?: number | null
          tokens_salida?: number | null
        }
        Relationships: []
      }
      mediciones: {
        Row: {
          created_at: string
          foto_url: string | null
          id: string
          menu: string
          peso_restante: number
          peso_servido: number
          porcentaje_ia: number | null
          porcentaje_real: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          foto_url?: string | null
          id?: string
          menu?: string
          peso_restante: number
          peso_servido: number
          porcentaje_ia?: number | null
          porcentaje_real: number
          tipo: string
        }
        Update: {
          created_at?: string
          foto_url?: string | null
          id?: string
          menu?: string
          peso_restante?: number
          peso_servido?: number
          porcentaje_ia?: number | null
          porcentaje_real?: number
          tipo?: string
        }
        Relationships: []
      }
      menus: {
        Row: {
          comida: string
          fecha: string
          foto_url: string | null
          id: string
          menu: string
        }
        ComputedFields: never
        Insert: {
          comida: string
          fecha: string
          foto_url?: string | null
          id?: string
          menu?: string
        }
        Update: {
          comida?: string
          fecha?: string
          foto_url?: string | null
          id?: string
          menu?: string
        }
        Relationships: []
      }
      pesos: {
        Row: {
          fecha: string
          id: string
          kg: number
          residente_id: string
        }
        ComputedFields: never
        Insert: {
          fecha: string
          id?: string
          kg: number
          residente_id: string
        }
        Update: {
          fecha?: string
          id?: string
          kg?: number
          residente_id?: string
        }
        Relationships: []
      }
      registros: {
        Row: {
          bebida_final: number | null
          bebida_ia: number | null
          comida: string
          compartida: boolean
          created_at: string
          fecha: string
          foto_url: string | null
          id: string
          origen: string
          porcentaje_final: number
          porcentaje_ia: number | null
          residente_id: string
        }
        ComputedFields: never
        Insert: {
          bebida_final?: number | null
          bebida_ia?: number | null
          comida: string
          compartida?: boolean
          created_at?: string
          fecha: string
          foto_url?: string | null
          id?: string
          origen?: string
          porcentaje_final: number
          porcentaje_ia?: number | null
          residente_id: string
        }
        Update: {
          bebida_final?: number | null
          bebida_ia?: number | null
          comida?: string
          compartida?: boolean
          created_at?: string
          fecha?: string
          foto_url?: string | null
          id?: string
          origen?: string
          porcentaje_final?: number
          porcentaje_ia?: number | null
          residente_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "registros_residente_id_fkey"
            columns: ["residente_id"]
            isOneToOne: false
            referencedRelation: "residentes"
            referencedColumns: ["id"]
          },
        ]
      }
      residentes: {
        Row: {
          dieta: string
          habitacion: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          dieta: string
          habitacion: string
          id: string
          nombre: string
        }
        Update: {
          dieta?: string
          habitacion?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      senales: {
        Row: {
          comida: string
          created_at: string
          fecha: string
          id: string
          lista: string[]
          residente_id: string
        }
        ComputedFields: never
        Insert: {
          comida: string
          created_at?: string
          fecha: string
          id?: string
          lista?: string[]
          residente_id: string
        }
        Update: {
          comida?: string
          created_at?: string
          fecha?: string
          id?: string
          lista?: string[]
          residente_id?: string
        }
        Relationships: []
      }
      traslados: {
        Row: {
          created_at: string
          fecha: string
          id: string
          residente_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha: string
          id?: string
          residente_id: string
        }
        Update: {
          created_at?: string
          fecha?: string
          id?: string
          residente_id?: string
        }
        Relationships: []
      }
      valoraciones: {
        Row: {
          aviso_at: string
          id: string
          motivo: string | null
          nota: string | null
          residente_id: string
          tipo: string
          valorado_at: string
        }
        ComputedFields: never
        Insert: {
          aviso_at: string
          id?: string
          motivo?: string | null
          nota?: string | null
          residente_id: string
          tipo?: string
          valorado_at?: string
        }
        Update: {
          aviso_at?: string
          id?: string
          motivo?: string | null
          nota?: string | null
          residente_id?: string
          tipo?: string
          valorado_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      demo_exportar: {
        Args: { desde: string; hasta: string; residente?: string; tipo: string }
        Returns: Json
      }
      demo_guardar: { Args: { filas: Json; tipo: string }; Returns: undefined }
      reset_demo: { Args: Record<PropertyKey, never>; Returns: undefined }
      reset_demo_datos: { Args: Record<PropertyKey, never>; Returns: undefined }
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
    Enums: {},
  },
} as const
