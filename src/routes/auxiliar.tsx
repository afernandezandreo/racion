import { Camera, CheckCircle2 } from "lucide-react";
import { Esqueleto, PlatoProgreso, Puerta, Vacio } from "@/components/racion/motion";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Segmentado, Titulo } from "@/components/racion/ui";
import { StartCamp } from "@/components/racion/StartCamp";
import { comidaActual, comprimirImagen, hoy, subirFoto, urlFirmada, useInvalidar, useMenus, useRegistros, useResidentes, type Residente } from "@/lib/datos";
import { COMIDAS, NOMBRE_COMIDA, type Comida } from "@/lib/estado";
import { analizarConLimite } from "@/lib/ai/limite";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SenalesRegistro } from "@/components/racion/SenalesRegistro";
import { Carro } from "@/components/racion/Carro";
import { guardarDemo } from "@/lib/demo-write";

export const Route = createFileRoute("/auxiliar")({
  head: () => ({
    meta: [
      { title: "Auxiliar — Ración" },
      { name: "description", content: "Fotografía la bandeja al retirarla y confirma cuánto ha comido cada residente." },
      { property: "og:title", content: "Auxiliar — Ración" },
      { property: "og:description", content: "Registro de bandejas con propuesta de la IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { comida?: string } => (typeof s['comida'] === "string" ? { comida: s['comida'] } : {}),
  component: Auxiliar,
});

const FALLO = "No se ha podido analizar la foto, marca el porcentaje a mano";


function Auxiliar() {
  const { comida: comidaUrl } = Route.useSearch();
  const [comida, setComida] = useState<Comida>("desayuno");
  const qRes = useResidentes();
  const qRegs = useRegistros();
  const res = qRes.data;
  const regs = qRegs.data;
  const elegida = useRef(false);
  useEffect(() => {
    if (elegida.current) return;
    if (comidaUrl && (COMIDAS as readonly string[]).includes(comidaUrl)) {
      elegida.current = true;
      setComida(comidaUrl as Comida);
      return;
    }
    if (!res || !regs) { setComida(comidaActual()); return; }
    elegida.current = true;
    const d = hoy();
    const primera = COMIDAS.find((c) => res.some((r) => !regs.some((g) => g.fecha === d && g.comida === c && g.residente_id === r.id)));
    setComida(primera ?? comidaActual());
  }, [comidaUrl, res, regs]);
  useEffect(() => {
    const ch = supabase.channel("racion-demo");
    ch.subscribe((st) => { if (st === "SUBSCRIBED") ch.send({ type: "broadcast", event: "auxiliar-abierto", payload: {} }); });
    return () => { supabase.removeChannel(ch); };
  }, []);
  const [sel, setSel] = useState<string | null>(null);
  const h = hoy();
  const deHoy = (regs ?? []).filter((r) => r.fecha === h && r.comida === comida);
  const registro = (id: string) => deHoy.find((r) => r.residente_id === id);

  const [hecho, setHecho] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [carro, setCarro] = useState(false);
  const menusCarro = useMenus();
  function siguiente(actual: string) {
    setUltimo(actual);
    const lista = res ?? [];
    const i = lista.findIndex((r) => r.id === actual);
    const orden = [...lista.slice(i + 1), ...lista.slice(0, i)];
    const sig = orden.find((r) => r.id !== actual && !registro(r.id));
    const nombre = (lista[i]?.nombre ?? actual).replace(/\.+$/, "");
    setHecho(sig ? `Registrado: ${nombre}. Ahora: ${sig.nombre} (${sig.id}).` : `Registrado: ${nombre}. No quedan residentes pendientes en esta comida.`);
    setSel(sig?.id ?? null);
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  useEffect(() => {
    if (!hecho) return;
    const t = setTimeout(() => setHecho(null), 3500);
    return () => clearTimeout(t);
  }, [hecho]);
  const pendientes = (res ?? []).filter((r) => !registro(r.id)).length;

  const residente = res?.find((r) => r.id === sel);
  const [modo, setModo] = useState<"demo" | "evento">("demo");
  const selector = (
    <div className="mb-4 overflow-x-auto">
      <Segmentado<"demo" | "evento"> etiqueta="Modo" valor={modo} onChange={setModo} opciones={[{ v: "demo", t: "Residencia demo" }, { v: "evento", t: "Start Camp (bandejas reales)" }]} />
    </div>
  );
  if (modo === "evento") {
    return (
      <div>
        {selector}
        <Titulo sub="Fotografía solo la bandeja, nunca caras.">Start Camp</Titulo>
        <StartCamp />
      </div>
    );
  }
  return (
    <div>
      {selector}
      <Titulo sub="Fotografía solo la bandeja, nunca caras.">Auxiliar</Titulo>
      <Button variant="outline" className="mb-3 min-h-12 w-full" onClick={() => { setCarro(true); setSel(null); }}><Camera />Fotografiar el carro</Button>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Comida">
        {COMIDAS.map((c) => (
          <button key={c} role="radio" aria-checked={comida === c} onClick={() => { setComida(c); setSel(null); setHecho(null); }} className={cn("btn", comida === c ? "btn-primary" : "btn-secondary")}>
            {NOMBRE_COMIDA[c]}
          </button>
        ))}
      </div>
      <div className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-center px-3 sm:bottom-6" role="status" aria-live="polite">
        {hecho && <p key={hecho} className="toast-entrada flex items-center gap-2 rounded-xl border-2 border-ok bg-ok-soft px-4 py-3 font-semibold text-ok-ink shadow-lg"><CheckCircle2 className="size-5 shrink-0" aria-hidden />{hecho}</p>}
      </div>
      {ultimo && <SenalesRegistro key={ultimo+comida} id={ultimo} nombre={res?.find((r) => r.id === ultimo)?.nombre ?? ultimo} comida={comida} />}
      {carro ? <Carro residentes={res ?? []} comida={comida} menu={menusCarro.data?.find((m) => m.fecha === h && m.comida === comida)?.menu ?? ""} cerrar={() => setCarro(false)} /> : residente ? (
        <FichaRegistro key={residente.id + comida} residente={residente} residentes={res ?? []} comida={comida} onCerrar={() => setSel(null)} pendientes={pendientes} onHecho={siguiente} />
      ) : (
        <Puerta
          cargando={qRes.isLoading || qRegs.isLoading}
          error={qRes.isError || qRegs.isError}
          reintentar={() => { qRes.refetch(); qRegs.refetch(); }}
          esqueleto={<div className="grid grid-cols-2 gap-3 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="panel min-h-24 space-y-2 p-4"><Esqueleto className="h-5 w-24" /><Esqueleto className="h-4 w-20" /><Esqueleto className="h-5 w-28" /></div>)}</div>}
        >
        {(res ?? []).length === 0 && <Vacio titulo="No hay residentes que registrar">Cuando enfermería dé de alta residentes, aparecerán aquí sus tarjetas para fotografiar la bandeja.</Vacio>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {(res ?? []).map((r) => {
            const g = registro(r.id);
            return (
              <button key={r.id} onClick={() => { setHecho(null); setSel(r.id); }} className={cn("panel min-h-24 p-4 text-left hover:border-primary", !g && "border-2 border-primary")}>
                <div className="text-lg font-bold">{r.nombre}</div>
                <div className="text-sm text-muted-foreground">{r.id} · Hab. {r.habitacion}</div>
                <div className={cn("mt-2 font-bold", g ? "text-ok" : "text-primary")}>{g ? `Registrado, ${g.porcentaje_final} %` : "Pendiente"}</div>
              </button>
            );
          })}
        </div>
        </Puerta>
      )}
    </div>
  );
}

function FichaRegistro({ residente, residentes, comida, pendientes, onCerrar, onHecho }: { residente: Residente; residentes: Residente[]; comida: Comida; pendientes: number; onCerrar: () => void; onHecho: (id: string) => void }) {
  const { data: menus } = useMenus();
  const h = hoy();
  const menu = menus?.find((m) => m.fecha === h && m.comida === comida);
  const inputRef = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoPath, setFotoPath] = useState<Promise<string | null> | null>(null);
  const [pct, setPct] = useState<number>(50);
  const [ia, setIa] = useState<number | null>(null);
  const [bebida, setBebida] = useState<number | null>(null);
  const [bebidaIa, setBebidaIa] = useState<number | null>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const reconocido = residentes.find((r) => r.id === codigo);
  const destino = reconocido ?? residente;
  const [, setNota] = useState<string | null>(null);
  const [origen, setOrigen] = useState<"manual" | "ia" | "ejemplo">("manual");
  const [analizando, setAnalizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [compartida, setCompartida] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [registrado, setRegistrado] = useState(false);
  const invalidar = useInvalidar();

  async function onFoto(file: Blob, ejemplo = false) {
    setError(null);
    setNota(null);
    setIa(null);
    setBebidaIa(null); setBebida(null); setCodigo(null);
    setAnalizando(true);
    try {
      const data = await comprimirImagen(file);
      setFoto(data);
      setFotoPath(ejemplo ? Promise.resolve("/bandeja-ejemplo.jpg") : subirFoto(data, "registros"));
      const ref = await urlFirmada(menu?.foto_url);
      const r = await analizarConLimite(data, menu?.menu ?? "", ref);
      if (r && r.ok && r.porcentaje != null) {
        setIa(r.porcentaje);
        setPct(r.porcentaje);
        setBebida(r.porcentaje_bebida ?? null); setBebidaIa(r.porcentaje_bebida ?? null);
        setCodigo(r.codigo_residente ?? null);
        setNota(r.nota ?? null);
        setOrigen(ejemplo ? "ejemplo" : "ia");
      } else if (r && r.limite) {
        setError(r.error ?? FALLO);
      } else if (r && r.ok && r.porcentaje == null) {
        setError("La foto no parece una bandeja. Marca el porcentaje a mano o repite la foto.");
      } else setError(FALLO);
    } catch {
      setError(FALLO);
    } finally {
      setAnalizando(false);
    }
  }

  async function usarEjemplo() {
    try {
      const blob = await (await fetch("/bandeja-ejemplo.jpg")).blob();
      await onFoto(blob, true);
    } catch {
      setError(FALLO);
    }
  }

  async function confirmar() {
    setGuardando(true);
    const path = fotoPath ? await fotoPath : null;
    const { error: e } = await guardarDemo("registros", { residente_id: destino.id, fecha: h, comida, porcentaje_ia: ia, porcentaje_final: pct, bebida_ia: bebidaIa, bebida_final: bebida, compartida, origen: ia == null ? "manual" : origen, foto_url: path });
    setGuardando(false);
    if (e) {
      setError("No se ha podido guardar. Revisa la conexión e inténtalo de nuevo.");
      return;
    }
    setRegistrado(true);
    await Promise.all([invalidar(), new Promise((r) => setTimeout(r, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750))]);
    onHecho(destino.id);
  }

  return (
    <div className="panel deslizar-entrada space-y-4 p-4 pb-28 sm:pb-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="text-xl font-bold">{destino.nombre} · {destino.id}</div>
          <div className="text-sm text-muted-foreground">Quedan {pendientes} pendientes</div>
          <div className="text-muted-foreground">Hab. {residente.habitacion} · Dieta {residente.dieta} · {NOMBRE_COMIDA[comida]}: {menu?.menu || "menú sin indicar"}</div>
        </div>
        <button className="btn btn-secondary" onClick={onCerrar}>Volver</button>
      </div>

      <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFoto(f); e.target.value = ""; }} />
      <button className="btn btn-calido btn-xl" onClick={() => inputRef.current?.click()} disabled={analizando}>
        <Camera className="size-6" aria-hidden /> {foto ? "Repetir foto" : "Fotografiar bandeja"}
      </button>
      <button className="flex min-h-12 w-full items-center justify-center text-primary underline" onClick={usarEjemplo} disabled={analizando}>Usar foto de ejemplo</button>

      {foto && (
        <div className="relative overflow-hidden rounded-lg bg-muted">
          <img src={foto} alt="Bandeja fotografiada" className="max-h-72 w-full object-contain" />
          {analizando && (
            <>
              <div className="escaneo" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 flex justify-center p-3">
                <span className="rounded-full bg-card px-4 py-2 font-semibold text-primary shadow" aria-live="polite">Analizando la bandeja…</span>
              </div>
            </>
          )}
        </div>
      )}
      {analizando && !foto && <p className="font-semibold text-primary" aria-live="polite">Analizando la bandeja…</p>}
      {ia != null && !analizando && (
        <div className="aparecer flex items-center gap-4 rounded-xl border bg-card p-3" aria-live="polite">
          <PlatoProgreso valor={ia} size={88} />
          <p className="text-lg font-semibold tabular-nums">Propuesta: comida {ia} %{bebidaIa != null ? ` · bebida ${bebidaIa} %` : ""}</p>
        </div>
      )}
      {error && <p className="rounded-lg bg-warn-soft p-3 font-semibold" role="alert">{error}</p>}
      {reconocido && <div role="status" className="space-y-2"><p className="font-semibold text-primary">Reconocido por la tarjeta: {reconocido.nombre} ({reconocido.id})</p><label className="block">Residente<select className="field" value={destino.id} onChange={(e) => setCodigo(e.target.value)}>{residentes.map((r) => <option key={r.id} value={r.id}>{r.nombre} ({r.id})</option>)}</select></label></div>}

      {registrado && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/60" aria-hidden>
          <div className="pop panel flex flex-col items-center gap-2 p-6 shadow-lg">
            <PlatoProgreso valor={pct} hecho />
            <p className="text-xl font-bold text-ok-ink">Registrado</p>
          </div>
        </div>
      )}
      {(
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <button className="btn btn-secondary size-16 text-2xl" aria-label="Restar 5 puntos" onClick={() => setPct((p) => Math.max(0, p - 5))}>−5</button>
        <div className="text-center">
          <div className="text-6xl font-bold tabular-nums">{pct} %</div>
          <div className="text-muted-foreground">comido</div>
        </div>
        <button className="btn btn-secondary size-16 text-2xl" aria-label="Sumar 5 puntos" onClick={() => setPct((p) => Math.min(100, p + 5))}>+5</button>
      </div>
      )}
      <div className="grid grid-cols-5 gap-2">
        {[0, 25, 50, 75, 100].map((v) => (
          <button key={v} className={cn("btn min-h-14 px-0 tabular-nums", pct === v ? "btn-primary" : "btn-secondary")} onClick={() => setPct(v)}>{v}</button>
        ))}
      </div>
      <input type="range" min={0} max={100} step={5} value={pct} onChange={(e) => setPct(Number(e.target.value))} className="h-10 w-full accent-primary" aria-label="Ajuste fino del porcentaje" />
      <label className="block font-semibold">Bebida consumida (%) · opcional<input className="field mt-1" type="number" min={0} max={100} step={5} value={bebida ?? ""} placeholder="Sin bebida registrada" onChange={(e) => setBebida(e.target.value === "" ? null : Math.max(0, Math.min(100, Math.round(Number(e.target.value)/5)*5)))} /></label>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 p-3">
        <input type="checkbox" checked={compartida} onChange={(e) => setCompartida(e.target.checked)} className="h-6 w-6 accent-primary" />
        <span className="font-semibold">Comida compartida o caída (no cuenta para alertas)</span>
      </label>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <button className="btn btn-calido btn-xl" onClick={confirmar} disabled={guardando || analizando || registrado}>
          {guardando ? "Guardando…" : `Confirmar ${pct} %`}
        </button>
      </div>
    </div>
  );
}
