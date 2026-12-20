import { createFileRoute, Link } from "@tanstack/react-router";
import { PesoResidente } from "@/components/racion/PesoResidente";
import { PorQueAviso } from "@/components/racion/PorQueAviso";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Cifra, EtiquetaEstado, Indicador, PlatoMini, Segmentado, Sparkline, colorEstado, tintaEstado } from "@/components/racion/ui";
import { BarrasComida, Dispersion, GraficoIngesta, MapaCalor } from "@/components/racion/Graficos";
import { BotonCopiar, Escribir, Esqueleto, PlatoProgreso, Puerta, Vacio, useFlip } from "@/components/racion/motion";
import { construirFichas, useSenales, usePesos, useUmbrales, useTraslados, fechaCorta, haceMin, hoy, mediasDiarias, sumarDias, useRegistros, useResidentes, useValoraciones, type FichaResidente, type Registro, type Valoracion, type TipoValoracion } from "@/lib/datos";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { presentacionStore } from "@/lib/presentacion";
import { ClipboardCheck, FileText, Ambulance, X, Bell, Sparkles, Printer, Stethoscope, Ban, Eye } from "lucide-react";
import { COMIDAS, NOMBRE_COMIDA, PESO_ESTADO, calcularEstado, inicioCaida, type Umbrales } from "@/lib/estado";
import { avisoStore } from "@/lib/aviso";
import { resumenMedico } from "@/lib/ai/ia.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Panel clínico — Ración" },
      { name: "description", content: "Ingesta de cada residente frente a su línea base personal: lista, mapa de calor y dispersión." },
      { property: "og:title", content: "Panel clínico — Ración" },
      { property: "og:description", content: "Caídas de ingesta a partir de la ingesta de cada residente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PanelClinico,
});

/** Inicio del aviso actual: hora de creación del último registro del residente. */
function inicioAviso(f: FichaResidente) {
  return f.registros.reduce((m, r) => (r.created_at > m ? r.created_at : m), "");
}
function valoracionVigente(f: FichaResidente, vals: Valoracion[] | undefined) {
  if (f.resultado.estado === "normal") return undefined;
  const ini = inicioAviso(f);
  return [...(vals ?? [])].reverse().find((v) => v.residente_id === f.id && v.aviso_at >= ini);
}
const variacion = (f: FichaResidente) => (f.resultado.caida == null ? null : Math.round(-f.resultado.caida * 100));
const fmtVar = (v: number | null) => (v == null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)} %`);
const ultimaValida = (regs: Registro[]) => [...regs].reverse().find((r) => !r.compartida);

type Vista = "lista" | "calor" | "dispersion";

function PanelClinico() {
  const qRes = useResidentes();
  const qRegs = useRegistros();
  const res = qRes.data;
  const regs = qRegs.data;
  const [abierto, setAbierto] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("lista");
  const [aviso, setAviso] = useState(avisoStore.get());
  useEffect(() => avisoStore.subscribe(setAviso), []);
  const { data: vals } = useValoraciones();
  const u = useUmbrales();

  const senales = useSenales();
  const pesos = usePesos();
  const fichas = construirFichas(res, regs, u, senales.data, pesos.data).sort(
    (a, b) =>
      PESO_ESTADO[a.resultado.estado] - PESO_ESTADO[b.resultado.estado] ||
      // Entre alertas, la más reciente arriba (la nueva señal sube a la primera posición).
      (a.resultado.estado === "alerta" ? inicioAviso(b).localeCompare(inicioAviso(a)) : 0) ||
      (b.resultado.caida ?? 0) - (a.resultado.caida ?? 0),
  );
  const cargando = qRes.isLoading || qRegs.isLoading;
  const flip = useFlip<HTMLLIElement>(vista === "lista" ? fichas.map((f) => f.id) : []);
  const h = hoy();
  const dias8 = Array.from({ length: 8 }, (_, i) => sumarDias(h, i - 7));

  // Series de 8 días para las minigráficas de la cabecera (estado recalculado con las reglas de estado.ts).
  const series = useMemo(() => {
    const out = { alertas: [] as number[], vigilar: [] as number[], registros: [] as number[], media: [] as (number | null)[] };
    for (const d of dias8) {
      const hasta = fichas.map((f) => calcularEstado(f.registros.filter((r) => r.fecha <= d), u).estado);
      out.alertas.push(hasta.filter((e) => e === "alerta").length);
      out.vigilar.push(hasta.filter((e) => e === "vigilar").length);
      const del = (regs ?? []).filter((r) => r.fecha === d);
      out.registros.push(del.length);
      const v = del.filter((r) => !r.compartida);
      out.media.push(v.length ? v.reduce((a, r) => a + r.porcentaje_final, 0) / v.length : null);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regs, res, h, u]);

  const alertas = fichas.filter((f) => f.resultado.estado === "alerta").length;
  const vigilar = fichas.filter((f) => f.resultado.estado === "vigilar").length;
  const deHoy = (regs ?? []).filter((r) => r.fecha === h).length;
  const desde = sumarDias(h, -6);
  const ult7 = (regs ?? []).filter((r) => r.fecha >= desde && !r.compartida);
  const media7 = ult7.length ? Math.round(ult7.reduce((a, r) => a + r.porcentaje_final, 0) / ult7.length) : 0;
  const cifra = (v: React.ReactNode) => (cargando ? <Esqueleto className="h-7 w-14" /> : v);
  const fichaAbierta = fichas.find((f) => f.id === abierto);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h1 className="text-[1.75rem] font-bold tracking-[-0.03em]">Panel clínico</h1>
        <p className="text-sm text-muted-foreground">Ración registra y avisa; la valoración clínica es del equipo sanitario.</p>
      </div>
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Indicadores">
        <Indicador compacto titulo="Alertas activas" valor={cifra(<Cifra n={alertas} />)} tono={alertas ? "alert" : undefined} serie={series.alertas} />
        <Indicador compacto titulo="Cambio de patrón" valor={cifra(<Cifra n={vigilar} />)} tono={vigilar ? "warn" : undefined} serie={series.vigilar} />
        <Indicador compacto titulo="Registros de hoy" valor={cifra(<><Cifra n={deHoy} /><span className="text-lg text-muted-foreground"> / {fichas.length * 4}</span></>)} serie={series.registros} />
        <Indicador compacto titulo="Ingesta media 7 días" valor={cifra(<Cifra n={media7} sufijo=" %" />)} serie={series.media} />
      </section>

      {!cargando && <FranjaHoy fichas={fichas.filter((f) => f.resultado.estado !== "normal" && !valoracionVigente(f, vals))} u={u} abrir={setAbierto} />}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmentado<Vista> etiqueta="Vista" valor={vista} onChange={setVista} opciones={[{ v: "lista", t: "Lista" }, { v: "calor", t: "Mapa de calor" }, { v: "dispersion", t: "Dispersión" }]} />
        <span className="text-sm text-muted-foreground tabular-nums">{fichas.length} residentes</span>
      </div>

      <Puerta
        cargando={cargando}
        error={qRes.isError || qRegs.isError}
        reintentar={() => { qRes.refetch(); qRegs.refetch(); }}
        esqueleto={<div className="panel divide-y">{Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 p-3"><Esqueleto className="size-8 rounded-full" /><div className="flex-1 space-y-1.5"><Esqueleto className="h-4 w-36" /><Esqueleto className="h-3 w-24" /></div><Esqueleto className="h-6 w-28 rounded-full" /></div>
        ))}</div>}
      >
        {fichas.length === 0 && <Vacio titulo="Todavía no hay residentes">Cuando se den de alta, aparecerán aquí ordenados por gravedad.</Vacio>}
        {fichas.length > 0 && vista === "lista" && (
          <ul className="panel divide-y overflow-hidden">
            {fichas.map((f, i) => {
              const v = variacion(f);
              const u = ultimaValida(f.registros);
              const val = valoracionVigente(f, vals);
              return (
                <li key={f.id} ref={flip(f.id)} style={{ ["--retraso" as string]: `${Math.min(i, 9) * 30}ms` }} className={cn("aparecer bg-card", aviso?.id === f.id && "anim-subir")}>
                  <button
                    className={cn("grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60 sm:grid-cols-[auto_minmax(0,1fr)_auto_4.5rem_auto] sm:px-4", abierto === f.id && "bg-accent/60")}
                    onClick={() => setAbierto(f.id)}
                    aria-haspopup="dialog"
                  >
                    <PlatoMini valor={u?.porcentaje_final} size={32} etiqueta={u ? `Última comida: ${u.porcentaje_final} %` : "Sin registros"} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{f.nombre} <span className="hidden font-normal text-muted-foreground sm:inline">{f.id}</span></span>
                      <span className="block truncate text-sm text-muted-foreground"><span className="sm:hidden">{f.id} · </span>Hab. {f.habitacion} · {f.dieta}{val ? <> · <span className="text-primary"><ClipboardCheck className="inline size-3.5 align-[-2px]" aria-hidden /> Valorado {haceMin(val.valorado_at)}</span></> : null}</span>
                    </span>
                    <span className="hidden sm:block">
                      <Sparkline valores={mediasDiarias(f.registros).map((d) => d.media)} ancho={110} alto={30} retraso={Math.min(i, 9) * 30 + 100} color={colorEstado[f.resultado.estado]} min={20} />
                    </span>
                    <span className="flex flex-col items-end gap-1 sm:contents">
                      <span className={cn("text-right text-sm font-semibold tabular-nums sm:text-base", tintaEstado[f.resultado.estado])} aria-label={`Variación frente a su línea base: ${fmtVar(v)}`}>{fmtVar(v)}</span>
                      <span className="sm:justify-self-end"><EtiquetaEstado estado={f.resultado.estado} compacta /></span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {fichas.length > 0 && vista === "calor" && (
          <div className="panel p-3 sm:p-4">
            <MapaCalor
              cabeceraFila="Residente"
              onFila={setAbierto}
              filas={fichas.map((f) => ({ id: f.id, etiqueta: <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: colorEstado[f.resultado.estado] }} aria-hidden />{f.nombre}</span> }))}
              columnas={dias8.slice(1).flatMap((d) => COMIDAS.map((c) => ({ id: `${d}|${c}`, etiqueta: c === "desayuno" ? (d === h ? "Hoy" : fechaCorta(d)) : "", titulo: `${d === h ? "Hoy" : fechaCorta(d)} · ${NOMBRE_COMIDA[c]}` })))}
              valor={(fid, col) => {
                const [d, c] = col.split("|");
                const r = fichas.find((f) => f.id === fid)?.registros.find((x) => x.fecha === d && x.comida === c);
                return r ? { p: r.porcentaje_final, compartida: r.compartida } : undefined;
              }}
            />
          </div>
        )}
        {fichas.length > 0 && vista === "dispersion" && (
          <div className="panel p-3 sm:p-4">
            <p className="mb-2 text-sm text-muted-foreground">Cada punto es un residente. Pulsa uno para abrir su ficha.</p>
            <Dispersion
              onPunto={setAbierto}
              puntos={fichas.filter((f) => f.resultado.lineaBase != null).map((f) => ({ id: f.id, nombre: f.nombre, base: f.resultado.lineaBase!, variacion: -f.resultado.caida! * 100, estado: f.resultado.estado }))}
            />
          </div>
        )}
      </Puerta>
      {fichaAbierta && <PanelFicha key={fichaAbierta.id} f={fichaAbierta} u={u} valoracion={valoracionVigente(fichaAbierta, vals)} cerrar={() => setAbierto(null)} />}
    </div>
  );
}

function PanelFicha({ f, u, valoracion, cerrar }: { f: FichaResidente; u: Umbrales; valoracion?: Valoracion | undefined; cerrar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => {
      // Si hay un diálogo abierto encima (p. ej. "¿Por qué este aviso?"), Escape solo cierra ese.
      if (e.key !== "Escape" || document.querySelector("[role=dialog][data-state=open]")) return;
      e.stopImmediatePropagation();
      cerrar();
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [cerrar]);
  return (
    <>
      <div className="fixed inset-0 z-50 hidden bg-foreground/10 lg:block" onClick={cerrar} aria-hidden />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Ficha de ${f.nombre}`}
        className="deslizar-entrada fixed inset-0 z-50 overflow-y-auto bg-background outline-none lg:inset-y-0 lg:left-auto lg:w-[min(46rem,60vw)] lg:border-l lg:bg-card lg:shadow-[-8px_0_32px_rgb(0_0_0/0.06)]">
        <Ficha f={f} u={u} valoracion={valoracion} cerrar={cerrar} />
      </div>
    </>
  );
}

const ETQ_VAL: Record<string, string> = { valorado: "Valorado", medico: "Médico avisado", falsa_alarma: "Falsa alarma" };
const MOTIVOS = ["Comió fuera", "Error de foto", "Otro"];

/** Acciones sobre un aviso: Valorado, Avisar al médico, Falsa alarma (con motivo). */
function AccionesAviso({ f, compactas }: { f: FichaResidente; compactas?: boolean }) {
  const qc = useQueryClient();
  const [falsa, setFalsa] = useState(false);
  const [motivo, setMotivo] = useState(MOTIVOS[0]!);
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(false);
  async function guardar(tipo: TipoValoracion) {
    setGuardando(true);
    setError(false);
    const { error } = await supabase.from("valoraciones").insert({
      residente_id: f.id, aviso_at: inicioAviso(f) || new Date().toISOString(), tipo,
      motivo: tipo === "falsa_alarma" ? motivo : null, nota: nota.trim() || null,
    });
    setGuardando(false);
    if (error) setError(true);
    else await qc.invalidateQueries({ queryKey: ["valoraciones"] });
  }
  const b = cn("btn btn-secondary", compactas && "min-h-11 px-3 text-sm");
  return (
    <div className="space-y-2">
      {!compactas && <input className="field w-full" placeholder="Nota (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} aria-label="Nota de la valoración" maxLength={200} />}
      <div className="flex flex-wrap gap-2">
        <button className={b} onClick={() => guardar("valorado")} disabled={guardando}><ClipboardCheck className="size-4" aria-hidden />Valorado</button>
        <button className={b} onClick={() => guardar("medico")} disabled={guardando}><Stethoscope className="size-4" aria-hidden />Avisar al médico</button>
        <button className={b} onClick={() => setFalsa((x) => !x)} aria-expanded={falsa} disabled={guardando}><Ban className="size-4" aria-hidden />Falsa alarma</button>
      </div>
      {falsa && (
        <div className="flex flex-wrap items-center gap-2">
          <select className="field" value={motivo} onChange={(e) => setMotivo(e.target.value)} aria-label="Motivo de la falsa alarma">
            {MOTIVOS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <button className={b} onClick={() => guardar("falsa_alarma")} disabled={guardando}>{guardando ? "Guardando…" : "Guardar falsa alarma"}</button>
        </div>
      )}
      {error && <p className="font-semibold text-alert" role="alert">No se ha podido guardar. Inténtalo de nuevo.</p>}
    </div>
  );
}

function FranjaHoy({ fichas, u, abrir }: { fichas: FichaResidente[]; u: Umbrales; abrir: (id: string) => void }) {
  return (
    <section className="panel mb-5 p-4" aria-label="Hoy, mira a estas personas">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-[-0.02em]"><Eye className="size-5 text-primary" aria-hidden />Hoy, mira a estas personas</h2>
      {fichas.length === 0 ? <p className="text-muted-foreground">No hay avisos pendientes. Cuando la ingesta de alguien cambie, aparecerá aquí.</p> : (
        <ul className="divide-y">
          {fichas.map((f) => (
            <li key={f.id} className="grid gap-2 py-3 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button className="font-semibold hover:underline" onClick={() => abrir(f.id)}>{f.nombre} <span className="font-normal text-muted-foreground">{f.id}</span></button>
                  <EtiquetaEstado estado={f.resultado.estado} compacta />
                  <PorQueAviso f={f} u={u} />
                </div>
                <p className="text-sm text-muted-foreground">{f.resultado.motivo}</p>
              </div>
              <AccionesAviso f={f} compactas />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function imprimirTexto(titulo: string, texto: string) {
  const w = window.open("", "_blank", "width=800,height=900");
  if (!w) return;
  const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font:16px/1.5 Inter,system-ui,sans-serif;max-width:40rem;margin:2rem auto;color:#1D1D1F}h1{font-size:20px}pre{white-space:pre-wrap;font:inherit}</style></head><body><h1>${esc(titulo)}</h1><pre>${esc(texto)}</pre></body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

function Traslado({ f }: { f: FichaResidente }) {
  const qc = useQueryClient();
  const { data: tras = [] } = useTraslados();
  const propios = tras.filter((t) => t.residente_id === f.id);
  const [fecha, setFecha] = useState(hoy());
  const [guardando, setGuardando] = useState(false);
  async function guardar() {
    setGuardando(true);
    await supabase.from("traslados").insert({ residente_id: f.id, fecha });
    setGuardando(false);
    await qc.invalidateQueries({ queryKey: ["traslados"] });
  }
  return (
    <div className="panel p-4">
      <div className="mb-2 text-sm font-semibold">Trasladado al hospital</div>
      {propios.length > 0 && <p className="mb-2 text-sm">Traslados registrados: {propios.map((t) => fechaCorta(t.fecha)).join(", ")}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" className="field" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha del traslado" />
        <button className="btn btn-secondary" onClick={guardar} disabled={guardando || !fecha}><Ambulance className="size-4" aria-hidden />{guardando ? "Guardando…" : "Registrar traslado"}</button>
      </div>
    </div>
  );
}

function Ficha({ f, u, valoracion, cerrar }: { f: FichaResidente; u: Umbrales; valoracion?: Valoracion | undefined; cerrar: () => void }) {
  const [generado, setGenerado] = useState<{ tipo: "medico" | "traslado"; at: string } | null>(null);
  const h = hoy();
  const dias = Array.from({ length: 8 }, (_, i) => sumarDias(h, i - 7));
  const [resumen, setResumen] = useState<{ cargando?: boolean; texto?: string; error?: string }>({});
  const [tipoTexto, setTipoTexto] = useState<"medico" | "traslado">("medico");
  const r = f.resultado;

  async function pedirResumen(tipo: "medico" | "traslado" = "medico") {
    setTipoTexto(tipo);
    setResumen({ cargando: true });
    if (tipo === "medico") presentacionStore.marcar(`resumen-${f.id}`);
    const desde = tipo === "traslado" ? dias[1]! : dias[0]!;
    const datos = f.registros
      .filter((x) => x.fecha >= desde)
      .map((x) => `${x.fecha} ${x.comida}: ${x.porcentaje_final} %${x.bebida_final != null ? `; bebida ${x.bebida_final} %` : ""}${x.compartida ? " (compartida o caída, no cuenta)" : ""}`)
      .join("\n");
    const extra = r.lineaBase != null ? `\nLínea base personal: ${Math.round(r.lineaBase)} %. Media de las últimas 3 comidas válidas: ${Math.round(r.ultimas3!)} %.` : "";
    try {
      const res = await resumenMedico({ data: { codigo: f.id, datos: datos + extra + `
Señales confirmadas: ${r.blandas?.join(", ") || "ninguna"}. ${r.señales?.find((s) => s.nombre === "Peso")?.motivo ?? ""}`, tipo } });
      setResumen(res.ok ? { texto: res.texto } : { error: res.error });
      if (res.ok) setGenerado({ tipo, at: new Date().toISOString() });
    } catch {
      setResumen({ error: "No se ha podido generar el resumen." });
    }
  }

  const validas = f.registros.filter((x) => !x.compartida);
  const ultimas = validas.slice(-5).reverse();
  const ini = inicioCaida(f.registros, r.lineaBase);
  const diasCaida = ini ? Math.round((new Date(h + "T12:00:00Z").getTime() - new Date(ini + "T12:00:00Z").getTime()) / 86400000) : null;
  const ult7 = f.registros.filter((x) => x.fecha >= dias[1]!);
  const cobertura = Math.round((ult7.length / 28) * 100);
  const compartidas = f.registros.filter((x) => x.compartida).length;
  const avisoAt = r.estado === "alerta" ? inicioAviso(f) : "";
  const hora = (iso: string) => new Date(iso).toLocaleString("es-ES", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

  const datosClave: [string, string][] = [
    ["Línea base", r.lineaBase == null ? "—" : `${Math.round(r.lineaBase)} %`],
    ["Últimas 3", r.ultimas3 == null ? "—" : `${Math.round(r.ultimas3)} %`],
    ["Caída", r.caida == null ? "—" : fmtVar(Math.round(-r.caida * 100))],
    ["Días de caída", diasCaida == null ? "—" : diasCaida === 0 ? "Hoy" : `${diasCaida} d`],
    ["Cobertura 7 d", `${cobertura} %`],
    ["Compartidas o caídas", String(compartidas)],
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b bg-card/95 px-4 py-3 backdrop-blur sm:px-5">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold tracking-[-0.02em]">{f.nombre} <span className="font-medium text-muted-foreground">{f.id}</span></h2>
          <p className="truncate text-sm text-muted-foreground">Hab. {f.habitacion} · Dieta {f.dieta}</p>
          <div className="mt-1.5 sm:hidden"><EtiquetaEstado estado={r.estado} compacta /></div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden sm:inline-flex"><EtiquetaEstado estado={r.estado} /></span>
          <button className="grid size-11 place-items-center rounded-full hover:bg-muted" onClick={cerrar} aria-label="Cerrar ficha"><X className="size-5" aria-hidden /></button>
        </div>
      </header>

      <div className="space-y-5 p-4 sm:p-5">
        <p className={cn("rounded-xl px-3.5 py-2.5 text-[0.95rem] font-medium", r.estado === "alerta" ? "bg-alert-soft text-alert" : r.estado === "vigilar" ? "bg-warn-soft text-warn-ink" : "bg-ok-soft text-ok-ink")}>
          {r.motivo}
        </p>
        {r.estado !== "normal" && <PorQueAviso f={f} u={u} className="-mt-3" />}

        <section aria-label="Señales" className="border-y py-3"><h3 className="mb-2 font-semibold">Señales</h3><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{r.señales?.map((s) => <div key={s.nombre}><div className="mb-1 text-sm font-semibold">{s.nombre}</div><EtiquetaEstado estado={s.estado} compacta />{s.nombre === "Bebida" && s.estado !== "normal" && <p className="mt-1 text-xs">Caída de bebida</p>}</div>)}</div></section>
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-6">
          {datosClave.map(([k, v]) => (
            <div key={k} className="bg-card px-3 py-2">
              <dt className="text-xs leading-tight text-muted-foreground">{k}</dt>
              <dd className="text-lg font-semibold tracking-[-0.02em] tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="panel p-3 sm:p-4">
          <GraficoIngesta registros={f.registros} base={r.lineaBase} baseBebida={r.bebida?.lineaBase} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="panel p-4">
            <div className="mb-3 text-sm font-semibold">Últimas comidas</div>
            <div className="flex items-center gap-4">
              {ultimas[0] ? <PlatoProgreso valor={ultimas[0].porcentaje_final} size={104} /> : <span className="text-muted-foreground">Sin registros</span>}
              <div className="min-w-0">
                {ultimas[0] && <p className="text-sm text-muted-foreground capitalize">{fechaCorta(ultimas[0].fecha)} · {NOMBRE_COMIDA[ultimas[0].comida]}</p>}
                <div className="mt-2 flex gap-2">
                  {ultimas.slice(1).map((x) => (
                    <div key={x.id} className="flex flex-col items-center gap-0.5">
                      <PlatoMini valor={x.porcentaje_final} size={30} />
                      <span className="text-xs font-semibold tabular-nums">{x.porcentaje_final}</span>
                      <span className="text-[0.65rem] text-muted-foreground">{NOMBRE_COMIDA[x.comida]!.slice(0, 3)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="panel p-4">
            <div className="mb-3 text-sm font-semibold">Media por tipo de comida</div>
            <BarrasComida registros={ult7} base={r.lineaBase} />
          </div>
        </div>

        <div className="panel p-3 sm:p-4">
          <div className="mb-2 text-sm font-semibold">Comidas por día</div>
          <MapaCalor
            mostrarValor
            anchoEtiqueta="4.5rem"
            filas={dias.map((d) => ({ id: d, etiqueta: <span className="capitalize">{d === h ? "Hoy" : fechaCorta(d)}</span> }))}
            columnas={COMIDAS.map((c) => ({ id: c, etiqueta: NOMBRE_COMIDA[c], titulo: NOMBRE_COMIDA[c]! }))}
            valor={(d, c) => {
              const x = f.registros.find((y) => y.fecha === d && y.comida === c);
              return x ? { p: x.porcentaje_final, compartida: x.compartida } : undefined;
            }}
          />
        </div>

        <div className="panel p-4">
          <div className="mb-3 text-sm font-semibold">Cronología</div>
          <ol className="space-y-2.5 text-sm">
            <li className="flex items-center gap-2.5"><Bell className={cn("size-4 shrink-0", avisoAt ? "text-alert" : "text-muted-foreground")} aria-hidden />{avisoAt ? <>Aviso emitido <span className="ml-auto tabular-nums text-muted-foreground">{hora(avisoAt)}</span></> : <span className="text-muted-foreground">Sin aviso activo</span>}</li>
            <li className="flex items-center gap-2.5"><ClipboardCheck className={cn("size-4 shrink-0", valoracion ? "text-primary" : "text-muted-foreground")} aria-hidden />{valoracion ? <>{ETQ_VAL[valoracion.tipo] ?? "Valorado"}{valoracion.motivo ? ` (${valoracion.motivo})` : ""} {haceMin(valoracion.valorado_at)}{valoracion.nota ? ` · ${valoracion.nota}` : ""}<span className="ml-auto tabular-nums text-muted-foreground">{hora(valoracion.valorado_at)}</span></> : <span className="text-muted-foreground">Sin valorar</span>}</li>
            <li className="flex items-center gap-2.5"><Sparkles className={cn("size-4 shrink-0", generado ? "text-primary" : "text-muted-foreground")} aria-hidden />{generado ? <>{generado.tipo === "medico" ? "Resumen para el médico generado" : "Informe de traslado generado"}<span className="ml-auto tabular-nums text-muted-foreground">{hora(generado.at)}</span></> : <span className="text-muted-foreground">Sin resumen generado</span>}</li>
          </ol>
        </div>

        <PesoResidente id={f.id} />
        <Traslado f={f} />

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={() => pedirResumen("medico")} disabled={resumen.cargando}>
              <FileText className="size-4" aria-hidden />{resumen.cargando && tipoTexto === "medico" ? "Preparando resumen…" : "Resumen para el médico"}
            </button>
            <button className="btn btn-secondary" onClick={() => pedirResumen("traslado")} disabled={resumen.cargando}>
              <Ambulance className="size-4" aria-hidden />{resumen.cargando && tipoTexto === "traslado" ? "Preparando informe…" : "Informe de traslado"}
            </button>
            <Link to="/residente/$id/informe" params={{ id: f.id }} className="btn btn-secondary"><Printer className="size-4" aria-hidden />Informe</Link>
          </div>
          {r.estado !== "normal" && !valoracion && <AccionesAviso f={f} />}
          {resumen.cargando && (
            <div className="panel space-y-2 p-4" aria-label="Preparando el texto" aria-busy="true">
              <Esqueleto className="h-4 w-full" /><Esqueleto className="h-4 w-11/12" /><Esqueleto className="h-4 w-2/3" />
            </div>
          )}
          {resumen.error && (
            <div className="flex flex-wrap items-center gap-3" role="alert">
              <p className="font-semibold text-alert">{resumen.error}</p>
              <button className="btn btn-secondary" onClick={() => pedirResumen(tipoTexto)}>Reintentar</button>
            </div>
          )}
          {resumen.texto && (
            <div className="panel aparecer p-4">
              <div className="mb-2 text-sm font-semibold text-muted-foreground">{tipoTexto === "traslado" ? "Informe de traslado a urgencias · últimos 7 días" : "Resumen para el médico (SBAR) · últimos 8 días"}</div>
              <div className="whitespace-pre-line"><Escribir texto={resumen.texto} /></div>
              <div className="mt-2 flex flex-wrap gap-2">
                <BotonCopiar texto={resumen.texto} />
                <button className="btn btn-secondary" onClick={() => imprimirTexto(`${tipoTexto === "traslado" ? "Informe de traslado" : "Resumen para el médico (SBAR)"} · ${f.id}`, resumen.texto!)}><Printer className="size-4" aria-hidden />Imprimir</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
