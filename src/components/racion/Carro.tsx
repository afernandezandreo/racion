import { useRef, useState } from "react";
import { Camera, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { analizarConLimite } from "@/lib/ai/limite";
import { comprimirImagen, hoy, subirFoto, useInvalidar, type Residente } from "@/lib/datos";
import type { Comida } from "@/lib/estado";
import { guardarDemo } from "@/lib/demo-write";

type Foto = { id: string; imagen: string; residente: string; comida: number; bebida: number | null; ia: number | null; bebidaIa: number | null; error?: string | undefined };
export function Carro({ residentes, comida, menu, cerrar }: { residentes: Residente[]; comida: Comida; menu: string; cerrar: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const invalidar = useInvalidar();
  async function capturar(file: Blob) {
    setOcupado(true);
    try {
      const imagen = await comprimirImagen(file);
      const r = await analizarConLimite(imagen, menu, null);
      setFotos((xs) => [...xs, { id: crypto.randomUUID(), imagen, residente: residentes.some((x) => x.id === r?.codigo_residente) ? r?.codigo_residente ?? "" : "", comida: r?.porcentaje ?? 50, bebida: r?.porcentaje_bebida ?? null, ia: r?.porcentaje ?? null, bebidaIa: r?.porcentaje_bebida ?? null, error: !r?.ok ? "Sin propuesta: confirma los valores a mano." : undefined }]);
    } catch { setError("No se ha podido abrir la foto. Inténtalo otra vez."); }
    finally { setOcupado(false); }
  }
  function cambiar(id: string, patch: Partial<Foto>) { setFotos((xs) => xs.map((x) => x.id === id ? { ...x, ...patch } : x)); }
  const repetidas = new Set(fotos.map((f) => f.residente)).size !== fotos.length;
  async function confirmar() {
    if (fotos.some((f) => !f.residente) || repetidas) return;
    setOcupado(true); setError("");
    try {
      const filas = await Promise.all(fotos.map(async (f) => ({ residente_id: f.residente, fecha: hoy(), comida, porcentaje_final: f.comida, porcentaje_ia: f.ia, bebida_final: f.bebida, bebida_ia: f.bebidaIa, compartida: false, origen: f.ia == null ? "manual" : "ia", foto_url: await subirFoto(f.imagen,"registros") })));
      const { error } = await guardarDemo("registros", filas);
      if (error) throw error;
      await invalidar(); cerrar();
    } catch { setError("No se han confirmado las bandejas. Revisa la conexión y reintenta."); }
    finally { setOcupado(false); }
  }
  return <section className="space-y-4">
    <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Fotografiar el carro</h2><Button variant="outline" className="min-h-12" onClick={cerrar}>Volver</Button></div>
    <input ref={input} className="hidden" type="file" accept="image/*" capture="environment" onChange={(e) => { const f=e.target.files?.[0]; if(f) capturar(f); e.target.value=""; }} />
    <Button className="min-h-12 w-full" disabled={ocupado} onClick={() => input.current?.click()}><Camera />{ocupado ? "Analizando o guardando…" : "Añadir foto"}</Button>
    {fotos.map((f) => <div key={f.id} className="border-b pb-4 space-y-2">
      <img className="h-28 w-full object-contain" src={f.imagen} alt="Bandeja del carro" />
      <label className="block">Residente<select className="field mt-1" value={f.residente} onChange={(e) => cambiar(f.id,{residente:e.target.value})}><option value="">Seleccionar residente</option>{residentes.map((r) => <option key={r.id} value={r.id}>{r.nombre} ({r.id})</option>)}</select></label>
      <div className="grid grid-cols-2 gap-2"><label>Comida (%)<input type="number" min={0} max={100} step={5} className="field" value={f.comida} onChange={(e) => cambiar(f.id,{comida:Math.max(0,Math.min(100,Math.round(Number(e.target.value)/5)*5))})} /></label><label>Bebida (%)<input type="number" min={0} max={100} step={5} className="field" value={f.bebida ?? ""} onChange={(e) => cambiar(f.id,{bebida:e.target.value === "" ? null : Math.max(0,Math.min(100,Math.round(Number(e.target.value)/5)*5))})} /></label></div>
      {f.error && <p className="text-warn-ink">{f.error}</p>}
      <Button variant="ghost" className="min-h-12" onClick={() => setFotos((xs) => xs.filter((x) => x.id !== f.id))}><Trash2 />Quitar foto</Button>
    </div>)}
    {repetidas && <p role="alert">Hay dos fotos asignadas al mismo residente. Revisa las tarjetas.</p>}
    {error && <p role="alert" className="text-alert">{error}</p>}
    <Button className="min-h-12 w-full" disabled={ocupado || !fotos.length || fotos.some((f) => !f.residente) || repetidas} onClick={confirmar}><Check />Confirmar {fotos.length} bandejas</Button>
  </section>;
}