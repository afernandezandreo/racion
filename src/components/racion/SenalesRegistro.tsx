import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SENALES, type Comida } from "@/lib/estado";
import { hoy, useSenales } from "@/lib/datos";
import { guardarDemo } from "@/lib/demo-write";

export function SenalesRegistro({ id, nombre, comida }: { id: string; nombre: string; comida: Comida }) {
  const q = useSenales();
  const qc = useQueryClient();
  const actual = q.data?.find((s) => s.residente_id === id && s.fecha === hoy() && s.comida === comida)?.lista ?? [];
  const [error, setError] = useState(false);
  const [guardando, setGuardando] = useState(false);
  async function guardar(lista: string[]) {
    setGuardando(true);
    const { error } = await guardarDemo("senales", { residente_id: id, fecha: hoy(), comida, lista });
    setError(!!error);
    await qc.invalidateQueries({ queryKey: ["senales"] });
    setGuardando(false);
  }
  return <section className="mb-4 border-y py-3" aria-label={`Señales de ${nombre}`}>
    <h2 className="mb-2 font-semibold">¿Algo distinto hoy? · {nombre} <span className="text-sm font-normal text-muted-foreground">Opcional</span></h2>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {SENALES.map((s) => <Button key={s} className="min-h-12 h-auto whitespace-normal text-left" variant={actual.includes(s) ? "default" : "outline"} aria-pressed={actual.includes(s)} disabled={guardando} onClick={() => guardar(actual.includes(s) ? actual.filter((x) => x !== s) : [...actual,s])}>{s}</Button>)}
      <Button className="min-h-12 h-auto" variant="secondary" disabled={guardando} onClick={() => guardar([])}>Todo como siempre</Button>
    </div>
    {error && <p role="alert" className="mt-2 text-alert">No se han guardado las señales. Vuelve a pulsar para reintentar.</p>}
  </section>;
}