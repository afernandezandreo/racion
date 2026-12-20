import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { calcularSenales, claveOrden, COMIDAS, UMBRALES_DEFECTO, type Comida, type ResultadoEstado, type Umbrales } from "./estado";
import { firmarFoto } from "./fotos.functions";

export interface Residente { id: string; nombre: string; habitacion: string; dieta: string }
export interface Registro {
  id: string; residente_id: string; fecha: string; comida: string;
  porcentaje_ia: number | null; porcentaje_final: number; compartida: boolean;
  origen: string; foto_url: string | null; created_at: string;
  bebida_ia?: number | null; bebida_final?: number | null;
}
export interface Menu { id: string; fecha: string; comida: string; menu: string; foto_url: string | null }

export function hoy(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
}
export function sumarDias(fecha: string, n: number) {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function comidaActual(): Comida {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "numeric", hour12: false }).format(new Date()));
  if (h < 11) return "desayuno";
  if (h < 16) return "comida";
  if (h < 19) return "merienda";
  return "cena";
}
export function fechaCorta(f: string) {
  return new Date(f + "T12:00:00Z").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", timeZone: "UTC" });
}

export function useResidentes() {
  return useQuery({
    queryKey: ["residentes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("residentes").select("*").order("id");
      if (error) throw error;
      return data as Residente[];
    },
  });
}
export function useRegistros() {
  return useQuery({
    queryKey: ["registros"],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("registros").select("*").order("fecha").range(0, 4999);
      if (error) throw error;
      return data as Registro[];
    },
  });
}
export function useMenus() {
  return useQuery({
    queryKey: ["menus"],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("menus").select("*").range(0, 4999);
      if (error) throw error;
      return data as Menu[];
    },
  });
}

export interface FichaResidente extends Residente {
  registros: Registro[];
  resultado: ResultadoEstado;
}
export function construirFichas(res: Residente[] = [], regs: Registro[] = [], u: Umbrales = UMBRALES_DEFECTO, senales: Senal[] = [], pesos: Peso[] = []): FichaResidente[] {
  return res.map((r) => {
    const propios = regs.filter((g) => g.residente_id === r.id).sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)));
    return { ...r, registros: propios, resultado: calcularSenales(propios, u, senales.filter((s) => s.residente_id === r.id), pesos.filter((p) => p.residente_id === r.id)) };
  });
}

/** Media diaria (comidas válidas) de los últimos n días, hasta hoy. */
export function mediasDiarias(regs: Registro[], dias = 8) {
  const h = hoy();
  return Array.from({ length: dias }, (_, i) => {
    const f = sumarDias(h, i - dias + 1);
    const v = regs.filter((r) => r.fecha === f && !r.compartida).map((r) => r.porcentaje_final);
    return { fecha: f, media: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
  });
}

export async function comprimirImagen(file: Blob, max = 1024, calidad = 0.8): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = ko;
      i.src = url;
    });
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    const context = c.getContext("2d");
    if (!context) throw new Error("No se ha podido abrir la imagen");
    context.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", calidad);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function subirFoto(dataUrl: string, carpeta: string): Promise<string | null> {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${carpeta}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("fotos").upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    return path;
  } catch (e) {
    console.error(e);
    return null;
  }
}

export async function urlFirmada(path: string | null | undefined) {
  if (!path) return null;
  if (path.startsWith("/")) return path;
  try { return await firmarFoto({ data: { path } }); } catch { return null; }
}
export function useUrlFirmada(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    const renovar = () => urlFirmada(path).then((u) => vivo && setUrl(u));
    renovar();
    const timer = setInterval(renovar, 240_000);
    return () => {
      vivo = false;
      clearInterval(timer);
    };
  }, [path]);
  return url;
}

export function useInvalidar() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function descargarCSV(nombre: string, filas: (string | number | null)[][]) {
  const csv = filas.map((f) => f.map((c) => { let value = String(c ?? ""); if (/^[=+@-]/.test(value)) value = "'" + value; return `"${value.replace(/"/g, '""')}"`; }).join(";")).join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  descargarBlob(blob, nombre);
}

export function descargarBlob(blob: Blob, nombre: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export { COMIDAS };

export type TipoValoracion = "valorado" | "medico" | "falsa_alarma";
export interface Valoracion { id: string; residente_id: string; aviso_at: string; valorado_at: string; nota: string | null; tipo: string; motivo: string | null }
export function useValoraciones() {
  return useQuery({
    queryKey: ["valoraciones"],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("valoraciones").select("*").order("valorado_at").range(0, 4999);
      if (error) throw error;
      return data as Valoracion[];
    },
  });
}

/** Escucha cambios en tiempo real e invalida las consultas al instante. */
export function useTiempoReal() {
  const qc = useQueryClient();
  useEffect(() => {
    const ch = supabase.channel(`racion-${Math.random().toString(36).slice(2)}`);
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    for (const t of ["registros", "menus", "valoraciones", "bandejas_evento", "ajustes_clinicos"] as const) {
      ch.on("postgres_changes", { event: "*", schema: "public", table: t }, () => {
        // Agrupa ráfagas (p. ej. al reiniciar la demo) en una sola recarga.
        if (timers.has(t)) return;
        timers.set(t, setTimeout(() => {
          timers.delete(t);
          qc.invalidateQueries({ queryKey: [t] });
        }, 150));
      });
    }
    ch.subscribe();
    return () => {
      timers.forEach(clearTimeout);
      supabase.removeChannel(ch);
    };
  }, [qc]);
}

export function haceMin(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "hace menos de 1 min";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}

export interface BandejaEvento { id: string; created_at: string; porcentaje_ia: number | null; porcentaje_persona: number | null; porcentaje_final: number; foto_url: string | null }
export function useBandejasEvento() {
  return useQuery({
    queryKey: ["bandejas_evento"],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("bandejas_evento").select("*").order("created_at").range(0, 4999);
      if (error) throw error;
      return data as BandejaEvento[];
    },
  });
}
/** Resumen de las bandejas reales del evento. */
export function resumenEvento(b: BandejaEvento[] = []) {
  const media = b.length ? b.reduce((a, x) => a + x.porcentaje_final, 0) / b.length : null;
  const dec = b.filter((x) => x.porcentaje_ia != null && x.porcentaje_persona != null);
  const dif = dec.length ? dec.reduce((a, x) => a + Math.abs(x.porcentaje_ia! - x.porcentaje_persona!), 0) / dec.length : null;
  return { n: b.length, media, declaradas: dec.length, dif };
}

/** Umbrales clínicos vigentes (Ajustes clínicos). Mientras cargan, los valores por defecto. */
export function useUmbrales() {
  const q = useQuery({
    queryKey: ["ajustes_clinicos"],
    refetchInterval: 5000,
    queryFn: async (): Promise<Umbrales> => {
      const { data, error } = await supabase.from("ajustes_clinicos").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      if (!data) return UMBRALES_DEFECTO;
      return { caidaAlerta: data.caida_alerta, caidaVigilar: data.caida_vigilar, corte: data.corte_bajo, bajasVigilar: data.bajas_vigilar };
    },
  });
  return q.data ?? UMBRALES_DEFECTO;
}
export function useAjustesCambios() {
  return useQuery({
    queryKey: ["ajustes_clinicos", "cambios"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ajustes_cambios").select("*").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });
}
export interface Traslado { id: string; residente_id: string; fecha: string; created_at: string }
export function useTraslados() {
  return useQuery({
    queryKey: ["traslados"],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("traslados").select("*").order("fecha");
      if (error) throw error;
      return data as Traslado[];
    },
  });
}
/** Hook de fichas con los umbrales vigentes. */
export function useFichas() {
  const qRes = useResidentes();
  const qRegs = useRegistros();
  const u = useUmbrales();
  const s = useSenales();
  const p = usePesos();
  return { qRes, qRegs, u, fichas: construirFichas(qRes.data, qRegs.data, u, s.data, p.data) };
}

export interface Senal { id: string; residente_id: string; fecha: string; comida: string; lista: string[]; created_at: string }
export interface Peso { id: string; residente_id: string; fecha: string; kg: number }
export function useSenales() {
  return useQuery({ queryKey: ["senales"], refetchInterval: 5000, queryFn: async () => {
    const { data, error } = await supabase.from("senales").select("*").order("fecha").range(0,4999);
    if (error) throw error;
    return data as Senal[];
  } });
}
export function usePesos() {
  return useQuery({ queryKey: ["pesos"], refetchInterval: 5000, queryFn: async () => {
    const { data, error } = await supabase.from("pesos").select("*").order("fecha").range(0,4999);
    if (error) throw error;
    return data as Peso[];
  } });
}
