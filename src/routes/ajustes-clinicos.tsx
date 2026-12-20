import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Titulo } from "@/components/racion/ui";
import { useAjustesCambios, useUmbrales } from "@/lib/datos";
import { UMBRALES_DEFECTO, type Umbrales } from "@/lib/estado";
import { guardarDemo } from "@/lib/demo-write";

export const Route = createFileRoute("/ajustes-clinicos")({
  head: () => ({
    meta: [
      { title: "Ajustes clínicos — Ración" },
      { name: "description", content: "Umbrales de aviso que fija el equipo sanitario, con registro de cambios." },
      { property: "og:title", content: "Ajustes clínicos — Ración" },
      { property: "og:description", content: "Umbrales editables de Caída de ingesta y Cambio en su patrón." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Ajustes,
});

const CAMPOS: { k: keyof Umbrales; t: string; suf: string; min: number; max: number }[] = [
  { k: "caidaAlerta", t: "Caída de ingesta: caída frente a la línea base", suf: "%", min: 5, max: 90 },
  { k: "caidaVigilar", t: "Cambio en su patrón: caída frente a la línea base", suf: "%", min: 5, max: 90 },
  { k: "corte", t: "Corte de comida baja", suf: "%", min: 10, max: 90 },
  { k: "bajasVigilar", t: "Cambio en su patrón: comidas bajas entre las últimas 4", suf: "de 4", min: 1, max: 4 },
];

function Ajustes() {
  const u = useUmbrales();
  const qc = useQueryClient();
  const cambios = useAjustesCambios();
  const [v, setV] = useState<Umbrales>(u);
  const [estado, setEstado] = useState<"" | "guardando" | "ok" | "error">("");
  useEffect(() => setV(u), [u.caidaAlerta, u.caidaVigilar, u.corte, u.bajasVigilar]); // eslint-disable-line react-hooks/exhaustive-deps

  async function guardar(n: Umbrales, desc: string) {
    setEstado("guardando");
    const { error } = await guardarDemo("ajustes_clinicos", { caida_alerta: n.caidaAlerta, caida_vigilar: n.caidaVigilar, corte_bajo: n.corte, bajas_vigilar: n.bajasVigilar, descripcion: desc });
    setEstado(error ? "error" : "ok");
    await qc.invalidateQueries({ queryKey: ["ajustes_clinicos"] });
  }
  const cambiosTexto = CAMPOS.filter((c) => v[c.k] !== u[c.k]).map((c) => `${c.t}: ${u[c.k]} → ${v[c.k]}`).join("; ");
  const hora = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Madrid" });

  return (
    <div className="space-y-5">
      <Titulo sub="Valores por defecto que fija y ajusta el equipo sanitario. Se calibran en el piloto.">Ajustes clínicos</Titulo>
      <div className="panel space-y-4 p-4 sm:p-5">
        {CAMPOS.map((c) => (
          <label key={c.k} className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-semibold">{c.t}<span className="block text-sm font-normal text-muted-foreground">Por defecto: {UMBRALES_DEFECTO[c.k]} {c.suf}</span></span>
            <span className="flex items-center gap-2">
              <input type="number" className="field w-24 tabular-nums" min={c.min} max={c.max} value={v[c.k]} aria-label={c.t}
                onChange={(e) => setV({ ...v, [c.k]: Math.max(c.min, Math.min(c.max, Number(e.target.value) || c.min)) })} />
              <span className="text-muted-foreground">{c.suf}</span>
            </span>
          </label>
        ))}
        <div className="flex flex-wrap gap-2 pt-2">
          <button className="btn btn-primary" disabled={!cambiosTexto || estado === "guardando"} onClick={() => guardar(v, cambiosTexto)}>Guardar cambios</button>
          <button className="btn btn-secondary" disabled={estado === "guardando"} onClick={() => guardar(UMBRALES_DEFECTO, "Restaurados los valores por defecto")}>Restaurar valores por defecto</button>
          <span role="status" className="self-center text-sm text-muted-foreground">{estado === "ok" ? "Guardado. Los estados ya usan estos valores." : estado === "error" ? "No se ha podido guardar." : ""}</span>
        </div>
      </div>
      <section className="panel p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-semibold">Registro de cambios</h2>
        {cambios.data?.length ? (
          <ul className="space-y-2 text-sm">
            {cambios.data.map((c) => <li key={c.id} className="flex flex-wrap gap-x-3"><span className="tabular-nums text-muted-foreground">{hora(c.created_at)}</span><span>{c.descripcion}</span></li>)}
          </ul>
        ) : <p className="text-muted-foreground">Todavía no hay cambios.</p>}
      </section>
      <Link to="/como-decide" className="text-primary underline">Volver a Cómo decide Ración</Link>
    </div>
  );
}
