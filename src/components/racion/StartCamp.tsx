import { useRef, useState } from "react";
import { Camera, CheckCircle2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { comprimirImagen, subirFoto } from "@/lib/datos";
import { analizarConLimite } from "@/lib/ai/limite";
import { PlatoProgreso } from "./motion";

const FALLO = "No se ha podido analizar la foto, marca el porcentaje a mano";

/** Modo evento: bandejas reales de voluntarios, sin residentes. */
export function StartCamp() {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [path, setPath] = useState<Promise<string | null> | null>(null);
  const [ia, setIa] = useState<number | null>(null);
  const [pct, setPct] = useState(50);
  const [persona, setPersona] = useState("");
  const [analizando, setAnalizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [ok, setOk] = useState(false);

  async function onFoto(file: Blob) {
    setError(null); setIa(null); setOk(false); setAnalizando(true);
    try {
      const data = await comprimirImagen(file);
      setFoto(data);
      setPath(subirFoto(data, "evento"));
      const r = await analizarConLimite(data, "Comida de Start Camp", null);
      if (r && r.ok && r.porcentaje != null) { setIa(r.porcentaje); setPct(r.porcentaje); }
      else if (r && r.limite) setError(r.error ?? FALLO);
      else if (r && r.ok) setError("La foto no parece un plato. Marca el porcentaje a mano o repite la foto.");
      else setError(FALLO);
    } catch { setError(FALLO); } finally { setAnalizando(false); }
  }

  async function guardar() {
    setGuardando(true);
    const p = persona.trim() === "" ? null : Math.max(0, Math.min(100, Math.round(Number(persona))));
    const foto_url = path ? await path : null;
    const { error: e } = await supabase.from("bandejas_evento").insert({ porcentaje_ia: ia, porcentaje_persona: Number.isFinite(p as number) ? p : null, porcentaje_final: pct, foto_url });
    setGuardando(false);
    if (e) { setError("No se ha podido guardar. Revisa la conexión e inténtalo de nuevo."); return; }
    await qc.invalidateQueries({ queryKey: ["bandejas_evento"] });
    setOk(true); setFoto(null); setPath(null); setIa(null); setPersona(""); setPct(50);
  }

  return (
    <div className="panel space-y-4 p-4">
      <p className="text-muted-foreground">Bandejas de voluntarios de la comida de Start Camp, sin caras ni nombres.</p>
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFoto(f); e.target.value = ""; }} />
      <button className="btn btn-calido btn-xl" onClick={() => input.current?.click()} disabled={analizando}>
        <Camera className="size-6" aria-hidden /> {foto ? "Repetir foto" : "Fotografiar bandeja"}
      </button>
      {ok && <p className="flex items-center gap-2 rounded-xl bg-ok-soft p-3 font-semibold text-ok-ink" role="status"><CheckCircle2 className="size-5" aria-hidden />Bandeja guardada. Gracias.</p>}
      {foto && (
        <div className="relative overflow-hidden rounded-lg bg-muted">
          <img src={foto} alt="Bandeja fotografiada" className="max-h-72 w-full object-contain" />
          {analizando && <><div className="escaneo" aria-hidden /><div className="absolute inset-x-0 bottom-0 flex justify-center p-3"><span className="rounded-full bg-card px-4 py-2 font-semibold text-primary shadow" aria-live="polite">Analizando la bandeja…</span></div></>}
        </div>
      )}
      {ia != null && !analizando && (
        <div className="flex items-center gap-4 rounded-xl border bg-card p-3" aria-live="polite">
          <PlatoProgreso valor={ia} size={88} />
          <p className="text-lg font-semibold tabular-nums">Propuesta: {ia} %</p>
        </div>
      )}
      {error && <p className="rounded-lg bg-warn-soft p-3 font-semibold" role="alert">{error}</p>}
      {(foto || error) && !analizando && (
        <>
          <label className="block font-semibold">Porcentaje comido
            <div className="mt-1 flex items-center gap-3">
              <input type="range" min={0} max={100} step={5} value={pct} onChange={(e) => setPct(Number(e.target.value))} className="h-10 flex-1 accent-primary" aria-label="Porcentaje comido" />
              <span className="w-16 text-right text-2xl font-semibold tabular-nums">{pct} %</span>
            </div>
          </label>
          <label className="block font-semibold">¿Cuánto dice la persona que se ha comido?
            <input type="number" inputMode="numeric" min={0} max={100} className="field mt-1" placeholder="Opcional, de 0 a 100" value={persona} onChange={(e) => setPersona(e.target.value)} />
          </label>
          <button className="btn btn-primary btn-xl" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
        </>
      )}
    </div>
  );
}
