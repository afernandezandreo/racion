import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { hoy, usePesos } from "@/lib/datos";
import { guardarDemo } from "@/lib/demo-write";

export function PesoResidente({ id }: { id: string }) {
  const q = usePesos();
  const propios = (q.data ?? []).filter((p) => p.residente_id === id);
  const [kg, setKg] = useState("");
  const [fecha,setFecha] = useState(hoy());
  const [mensaje,setMensaje] = useState("");
  const [ocupado,setOcupado] = useState(false);
  const qc = useQueryClient();
  async function guardar() {
    setOcupado(true);
    const { error } = await guardarDemo("pesos", { residente_id:id, fecha, kg:Number(kg) });
    setMensaje(error ? "No se ha guardado el peso. Reintenta." : "Peso guardado.");
    await qc.invalidateQueries({ queryKey:["pesos"] });
    setOcupado(false);
  }
  const min=Math.min(...propios.map((p) => p.kg))-2, max=Math.max(...propios.map((p) => p.kg))+2;
  return <section className="border-y py-4 space-y-3" aria-label="Peso">
    <h3 className="font-semibold">Peso</h3>
    {q.isError ? <Button variant="outline" onClick={() => q.refetch()}>Reintentar pesos</Button> : propios.length ? <><svg viewBox="0 0 360 90" className="w-full" role="img" aria-label={`Peso registrado: ${propios.map((p) => `${p.fecha}: ${p.kg} kg`).join("; ")}`}><path d={propios.map((p,i) => `${i ? "L":"M"}${10+i*340/Math.max(1,propios.length-1)},${70-(p.kg-min)/(max-min)*60}`).join(" ")} stroke="var(--primary)" strokeWidth="1.5" fill="none" /><text x="10" y="87" fill="var(--muted-foreground)" fontSize="10">{propios[0]?.fecha}</text><text x="350" y="87" textAnchor="end" fill="var(--muted-foreground)" fontSize="10">{propios.at(-1)?.fecha}</text></svg><p className="text-sm tabular-nums">Último: {propios.at(-1)?.kg.toLocaleString("es-ES")} kg · {propios.at(-1)?.fecha}</p></> : <p className="text-muted-foreground">Sin pesos registrados.</p>}
    <div className="grid grid-cols-2 gap-2"><label>Peso (kg)<input className="field" type="number" min="1" max="400" step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} /></label><label>Fecha<input className="field" type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} /></label></div>
    <Button className="min-h-12" disabled={ocupado || !fecha || fecha>hoy() || Number(kg)<=0 || Number(kg)>400} onClick={guardar}>Guardar peso</Button>
    {mensaje && <p role="status">{mensaje}</p>}
  </section>;
}