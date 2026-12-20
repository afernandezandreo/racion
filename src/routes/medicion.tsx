import { Camera } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ErrorCarga, Esqueleto } from "@/components/racion/motion";
import { Indicador, Titulo } from "@/components/racion/ui";
import { comprimirImagen, descargarCSV, subirFoto, useInvalidar, useUrlFirmada } from "@/lib/datos";
import { errorIA, porcentajeReal } from "@/lib/estado";

// Mismo modelo de visión que usa analizarBandeja; las llamadas de texto no cuentan como fotos.
const MODELO_FOTO = "google/gemini-3.8-flash";
const textoError = (e: number) => `${e > 0 ? "+" : ""}${e} pts${e > 0 ? " (la IA se pasa)" : e < 0 ? " (la IA se queda corta)" : " (exacta)"}`;
import { analizarConLimite } from "@/lib/ai/limite";

export const Route = createFileRoute("/medicion")({
  head: () => ({
    meta: [
      { title: "Medición — Ración" },
      { name: "description", content: "Precisión de la IA frente a bandejas pesadas y coste por foto." },
      { property: "og:title", content: "Medición — Ración" },
      { property: "og:description", content: "Precisión real de la IA con bandejas pesadas." },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Medicion,
});

const TIPOS = ["entero", "triturado o puré", "ensalada", "otro"];
interface Med { id: string; created_at: string; foto_url: string | null; menu: string; tipo: string; peso_servido: number; peso_restante: number; porcentaje_real: number; porcentaje_ia: number | null }
interface Llamada { modelo: string; tokens_entrada: number | null; tokens_salida: number | null; milisegundos: number | null; ok: boolean }

function stats(ms: Med[]) {
  const c = ms.filter((m) => m.porcentaje_ia != null);
  const err = c.map((m) => m.porcentaje_ia! - m.porcentaje_real);
  return {
    n: ms.length,
    mae: err.length ? err.reduce((a, e) => a + Math.abs(e), 0) / err.length : null,
    sesgo: err.length ? err.reduce((a, e) => a + e, 0) / err.length : null,
  };
}
const f1 = (n: number | null) => (n == null ? "—" : n.toLocaleString("es-ES", { maximumFractionDigits: 1 }));

function Medicion() {
  const invalidar = useInvalidar();
  const qMeds = useQuery({
    queryKey: ["mediciones"],
    queryFn: async () => {
      const { data, error } = await supabase.from("mediciones").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Med[];
    },
  });
  const meds = qMeds.data ?? [];
  const { data: llamadas = [] } = useQuery({
    queryKey: ["llamadas"],
    queryFn: async () => ((await supabase.from("llamadas_ia").select("*").eq("tipo", "bandeja").range(0, 4999)).data ?? []) as Llamada[],
  });

  const input = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [path, setPath] = useState<Promise<string | null> | null>(null);
  const [ia, setIa] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [menu, setMenu] = useState("");
  const [tipo, setTipo] = useState<string>(TIPOS[0]!);
  const [servido, setServido] = useState("");
  const [resto, setResto] = useState("");
  const [pIn, setPIn] = useState(0.3);
  const [pOut, setPOut] = useState(2.5);

  async function onFoto(file: File) {
    setMsg("Analizando la bandeja…");
    setIa(null);
    const d = await comprimirImagen(file);
    setFoto(d);
    setPath(subirFoto(d, "mediciones"));
    const r = await analizarConLimite(d, menu, null);
    if (r?.ok && r.porcentaje != null) {
      setIa(r.porcentaje);
      setMsg(`Propuesta de la IA: ${r.porcentaje} %`);
    } else setMsg("No se ha podido analizar la foto.");
  }

  async function guardar() {
    const s = Number(servido), q = Number(resto);
    if (!(s > 0) || q < 0 || q > s) return setMsg("Revisa los pesos: el peso que queda no puede superar el servido.");
    await supabase.from("mediciones").insert({ foto_url: path ? await path : null, menu, tipo, peso_servido: s, peso_restante: q, porcentaje_real: porcentajeReal(s, q), porcentaje_ia: ia });
    setFoto(null); setPath(null); setIa(null); setServido(""); setResto(""); setMsg("Medición guardada.");
    await invalidar();
  }

  const g = stats(meds);
  const fotos = llamadas.filter((l) => l.modelo === MODELO_FOTO);
  const ok = fotos.filter((l) => l.ok);
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const tin = avg(ok.map((l) => l.tokens_entrada)), tout = avg(ok.map((l) => l.tokens_salida)), tms = avg(ok.map((l) => l.milisegundos));
  const coste = tin != null && tout != null ? (tin * pIn + tout * pOut) / 1e6 : null;
  const fotosMes = 76 * 4 * 30;
  const real = servido && resto && Number(servido) > 0 ? porcentajeReal(Number(servido), Number(resto)) : null;

  return (
    <div className="space-y-8">
      <Titulo sub="Mide la precisión real de la IA con bandejas pesadas. No se mezcla con los registros de residentes.">Medición</Titulo>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador titulo="Bandejas medidas" valor={g.n} />
        <Indicador titulo="Error medio absoluto" valor={`${f1(g.mae)} pts`} />
        <Indicador titulo="Sesgo medio" valor={`${g.sesgo != null && g.sesgo > 0 ? "+" : ""}${f1(g.sesgo)} pts`} detalle={g.sesgo == null ? undefined : g.sesgo > 0 ? "La IA tiende a pasarse" : g.sesgo < 0 ? "La IA tiende a quedarse corta" : "Sin sesgo"} />
      </div>
      <div className="panel relative overflow-x-auto">
        <table className="w-full min-w-[30rem] whitespace-nowrap text-left">
          <thead className="border-b text-sm text-muted-foreground"><tr><th className="p-3">Tipo de plato</th><th className="p-3">Bandejas</th><th className="p-3">Error medio abs.</th><th className="p-3">Sesgo</th></tr></thead>
          <tbody>{TIPOS.map((t) => { const s = stats(meds.filter((m) => m.tipo === t)); return <tr key={t} className="border-b last:border-0"><td className="p-3 font-semibold capitalize">{t}</td><td className="p-3">{s.n}</td><td className="p-3">{f1(s.mae)}</td><td className="p-3">{f1(s.sesgo)}</td></tr>; })}</tbody>
        </table>
      </div>

      <section className="panel p-4 space-y-3">
        <h2 className="text-xl font-bold">Nueva medición</h2>
        <input className="field" placeholder="Menú" value={menu} onChange={(e) => setMenu(e.target.value)} />
        <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFoto(f); e.target.value = ""; }} />
        <button className="btn btn-calido btn-xl" onClick={() => input.current?.click()}><Camera className="size-6" aria-hidden /> Fotografiar bandeja</button>
        {foto && <img src={foto} alt="Bandeja medida" className="max-h-56 rounded-lg" />}
        {msg && <p className="font-semibold" aria-live="polite">{msg}</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="font-semibold">Tipo de plato<select className="field mt-1" value={tipo} onChange={(e) => setTipo(e.target.value)}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="font-semibold">Peso servido (g)<input type="number" inputMode="numeric" className="field mt-1" value={servido} onChange={(e) => setServido(e.target.value)} /></label>
          <label className="font-semibold">Peso que queda (g)<input type="number" inputMode="numeric" className="field mt-1" value={resto} onChange={(e) => setResto(e.target.value)} /></label>
        </div>
        {real != null && <p>Porcentaje real comido: <b>{real} %</b>{ia != null && <> · Error de la IA: <b>{textoError(errorIA(ia, real))}</b></>}</p>}
        <button className="btn btn-primary" onClick={guardar}>Guardar medición</button>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">Mediciones</h2>
          <button className="btn btn-secondary" onClick={() => descargarCSV("racion-mediciones.csv", [["Fecha", "Menú", "Tipo", "Servido (g)", "Queda (g)", "Real (%)", "IA (%)", "Error (pts)"], ...meds.map((m) => [m.created_at, m.menu, m.tipo, m.peso_servido, m.peso_restante, m.porcentaje_real, m.porcentaje_ia, m.porcentaje_ia == null ? "" : m.porcentaje_ia - m.porcentaje_real])])}>Exportar CSV</button>
        </div>
        <div className="panel relative overflow-x-auto">
          <table className="w-full min-w-[36rem] whitespace-nowrap text-left">
            <thead className="border-b text-sm text-muted-foreground"><tr>{["Foto", "Tipo", "Real", "IA", "Error"].map((t) => <th key={t} className="p-3">{t}</th>)}</tr></thead>
            <tbody>
              {qMeds.isLoading && [0, 1, 2].map((i) => <tr key={i}><td colSpan={5} className="p-2"><Esqueleto className="h-10 w-full" /></td></tr>)}
              {qMeds.isError && <tr><td colSpan={5} className="p-3"><ErrorCarga onReintentar={() => qMeds.refetch()} /></td></tr>}
              {!qMeds.isLoading && !qMeds.isError && meds.length === 0 && <tr><td colSpan={5} className="p-4 text-muted-foreground">Todavía no hay mediciones. Pesa una bandeja servida y lo que queda, haz la foto y guarda la medición para empezar.</td></tr>}
              {meds.map((m) => (
                <tr key={m.id} className="border-b last:border-0">
                  <td className="p-2"><Miniatura path={m.foto_url} /></td>
                  <td className="p-3 capitalize">{m.tipo}</td>
                  <td className="p-3">{m.porcentaje_real} %</td>
                  <td className="p-3">{m.porcentaje_ia == null ? "—" : `${m.porcentaje_ia} %`}</td>
                  <td className="p-3 font-bold">{m.porcentaje_ia == null ? "—" : `${m.porcentaje_ia - m.porcentaje_real > 0 ? "+" : ""}${m.porcentaje_ia - m.porcentaje_real}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel p-4 space-y-4">
        <h2 className="text-xl font-bold">Coste por foto</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Indicador titulo="Tokens de entrada / foto" valor={f1(tin)} detalle={`${ok.length} fotos analizadas correctamente de ${fotos.length}`} />
          <Indicador titulo="Tokens de salida / foto" valor={f1(tout)} />
          <Indicador titulo="Tiempo medio" valor={tms == null ? "—" : `${f1(tms / 1000)} s`} />
          <Indicador titulo="Coste medio por foto" valor={coste == null ? "—" : `${(coste * 100).toLocaleString("es-ES", { maximumFractionDigits: 4 })} cént.`} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="font-semibold">€ por millón de tokens de entrada<input type="number" step="0.01" className="field mt-1" value={pIn} onChange={(e) => setPIn(Number(e.target.value))} /></label>
          <label className="font-semibold">€ por millón de tokens de salida<input type="number" step="0.01" className="field mt-1" value={pOut} onChange={(e) => setPOut(Number(e.target.value))} /></label>
        </div>
        <p className="text-lg">Residencia de 76 plazas, 4 fotos por residente y día ({fotosMes.toLocaleString("es-ES")} fotos/mes): <b>{coste == null ? "—" : (coste * fotosMes).toLocaleString("es-ES", { style: "currency", currency: "EUR" })} al mes</b></p>
      </section>
    </div>
  );
}

function Miniatura({ path }: { path: string | null }) {
  const url = useUrlFirmada(path);
  return url ? <img src={url} alt="Bandeja" className="h-12 w-16 rounded object-cover" /> : <div className="h-12 w-16 rounded bg-muted" />;
}
