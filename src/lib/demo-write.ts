import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

/** Public demo mutations have a fixed, validated SQL allowlist; never generic privileged CRUD. */
export function guardarDemo(tipo: 'registros' | 'residentes' | 'menus' | 'senales' | 'pesos' | 'aprobaciones_familia' | 'ajustes_clinicos', filas: Record<string, unknown> | Record<string, unknown>[]) {
  return supabase.rpc('demo_guardar', { tipo, filas: (Array.isArray(filas) ? filas : [filas]) as Json });
}