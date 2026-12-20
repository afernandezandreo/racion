import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Titulo } from "@/components/racion/ui";
import { Esqueleto, Puerta, Vacio } from "@/components/racion/motion";
import { comprimirImagen, hoy, subirFoto, sumarDias, useInvalidar, useMenus, useRegistros, useUrlFirmada, type Menu } from "@/lib/datos";
import { COMIDAS, NOMBRE_COMIDA, type Comida } from "@/lib/estado";
import { guardarDemo } from "@/lib/demo-write";

export const Route = createFileRoute("/cocina")({
  head: () => ({
    meta: [
      { title: "Menús — Ración" },
      { name: "description", content: "Menú del día, plato de referencia y platos más rechazados de la semana." },
      { property: "og:title", content: "Menús — Ración" },
      { property: "og:description", content: "Qué platos se rechazan más en la residencia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Cocina,
});

function Cocina() {
  const qMenus = useMenus();
  const qRegs = useRegistros();
  const menus = qMenus.data;
  const regs = qRegs.data;
  const h = hoy();
  const desde = sumarDias(h, -6);
  const porPlato = new Map<string, number[]>();
  for (const r of regs ?? []) {
    if (r.fecha < desde || r.compartida) continue;
    const m = menus?.find((x) => x.fecha === r.fecha && x.comida === r.comida);
    if (!m?.menu) continue;
    if (!porPlato.has(m.menu)) porPlato.set(m.menu, []);
    porPlato.get(m.menu)!.push(r.porcentaje_final);
  }
  const ranking = [...porPlato.entries()]
    .map(([plato, v]) => ({ plato, media: v.reduce((a, b) => a + b, 0) / v.length, n: v.length }))
    .sort((a, b) => a.media - b.media)
    .slice(0, 5);

  return (
    <div>
      <Titulo sub="La foto del plato servido ayuda a la IA a comparar con lo que vuelve.">Menús de hoy</Titulo>
      <Puerta cargando={qMenus.isLoading || qRegs.isLoading} error={qMenus.isError || qRegs.isError} reintentar={() => { qMenus.refetch(); qRegs.refetch(); }}
        esqueleto={<div className="grid gap-3 md:grid-cols-2">{COMIDAS.map((c) => <div key={c} className="panel space-y-3 p-4"><Esqueleto className="h-6 w-28" /><Esqueleto className="h-12 w-full" /><Esqueleto className="h-12 w-40" /></div>)}</div>}>
      <div className="grid gap-3 md:grid-cols-2">
        {COMIDAS.map((c) => (
          <MenuComida key={c} comida={c} menu={menus?.find((m) => m.fecha === h && m.comida === c)} />
        ))}
      </div>
      <h2 className="mt-8 mb-3 text-xl font-bold">Platos más rechazados esta semana</h2>
      {ranking.length === 0 && <Vacio titulo="Aún no hay platos que comparar">Cuando se registren comidas esta semana, aquí verás los cinco platos que más vuelven en la bandeja.</Vacio>}
      <ol className="space-y-2">
        {ranking.map((p, i) => (
          <li key={p.plato} className="panel flex items-center justify-between gap-3 p-4">
            <span className="font-semibold">{i + 1}. {p.plato}</span>
            <span className="text-right"><span className="text-xl font-bold tabular-nums">{Math.round(p.media)} %</span> <span className="text-sm text-muted-foreground">media · {p.n} registros</span></span>
          </li>
        ))}
      </ol>
      </Puerta>
    </div>
  );
}

function MenuComida({ comida, menu }: { comida: Comida; menu: Menu | undefined }) {
  const [texto, setTexto] = useState(menu?.menu ?? "");
  const [estado, setEstado] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const invalidar = useInvalidar();
  const foto = useUrlFirmada(menu?.foto_url);
  useEffect(() => setTexto(menu?.menu ?? ""), [menu?.menu]);

  async function guardar(cambios: Partial<Menu>) {
    setEstado("Guardando…");
    const { error } = await guardarDemo("menus", { fecha: hoy(), comida, menu: texto, ...cambios });
    setEstado(error ? "No se ha podido guardar" : "Guardado");
    await invalidar();
  }

  return (
    <div className="panel p-4 space-y-3">
      <h3 className="text-lg font-bold">{NOMBRE_COMIDA[comida]}</h3>
      <input className="field" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Menú servido" aria-label={`Menú de ${NOMBRE_COMIDA[comida]}`} />
      {foto && <img src={foto} alt={`Plato de referencia de ${NOMBRE_COMIDA[comida]}`} className="h-32 w-full rounded-lg object-cover" />}
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setEstado("Subiendo foto…");
        const path = await subirFoto(await comprimirImagen(f), "referencias");
        if (path) await guardar({ foto_url: path });
        else setEstado("No se ha podido subir la foto");
      }} />
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => guardar({})}>Guardar menú</button>
        <button className="btn btn-secondary" onClick={() => input.current?.click()}>{menu?.foto_url ? "Cambiar plato de referencia" : "Subir plato de referencia"}</button>
      </div>
      {estado && <p className="text-sm text-muted-foreground" aria-live="polite">{estado}</p>}
    </div>
  );
}
