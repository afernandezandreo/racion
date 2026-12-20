import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Titulo } from "@/components/racion/ui";
import { construirFichas, useSenales, usePesos, useUmbrales, hoy, sumarDias, useRegistros, useResidentes } from "@/lib/datos";
import type { Estado } from "@/lib/estado";
import { ErrorCarga, Esqueleto, Vacio } from "@/components/racion/motion";
import { cn } from "@/lib/utils";
import { PlatoLogo } from "@/components/racion/Logo";
import { guardarDemo } from "@/lib/demo-write";

export const Route = createFileRoute("/familias")({
  head: () => ({
    meta: [
      { title: "Familias — Ración" },
      { name: "description", content: "Vista previa del resumen semanal que recibe la familia cada lunes." },
      { property: "og:title", content: "Familias — Ración" },
      { property: "og:description", content: "Resumen semanal cercano para las familias." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Familias,
});

const ETIQ: Record<Estado, string> = { normal: "Come bien", vigilar: "En seguimiento", alerta: "Enfermería informada" };
const FRASE: Record<Estado, (n: string) => string> = {
  normal: (n) => `Esta semana ${n} ha comido bien en la mayoría de sus comidas.`,
  vigilar: (n) => `Esta semana ${n} ha comido algo menos de lo habitual en algunas comidas. El equipo de enfermería está al tanto.`,
  alerta: (n) => `Esta semana ${n} ha comido menos de lo habitual. El equipo de enfermería está informado y se pondrá en contacto con vosotros.`,
};
const ESTILO: Record<Estado, string> = { normal: "bg-ok-soft border-ok", vigilar: "bg-warn-soft border-warn", alerta: "bg-alert-soft border-alert text-alert" };

function lunes(f: string) {
  const d = new Date(f + "T12:00:00Z");
  return sumarDias(f, -((d.getUTCDay() + 6) % 7));
}

function Familias() {
  const qRes = useResidentes();
  const qRegs = useRegistros();
  const res = qRes.data;
  const regs = qRegs.data;
  const senales = useSenales();
  const pesos = usePesos();
  const fichas = construirFichas(res, regs, useUmbrales(), senales.data, pesos.data);
  const [id, setId] = useState("R-09");
  const [aprobado, setAprobado] = useState(false);
  const f = fichas.find((x) => x.id === id) ?? fichas[0];
  const semana = lunes(hoy());

  useEffect(() => {
    setAprobado(false);
    supabase.from("aprobaciones_familia").select("id").eq("residente_id", id).eq("semana", semana).then(({ data }) => setAprobado(!!data?.length));
  }, [id, semana]);

  if (qRes.isError || qRegs.isError) return <ErrorCarga onReintentar={() => { qRes.refetch(); qRegs.refetch(); }} />;
  if (qRes.isLoading || qRegs.isLoading) return (
    <div className="max-w-xl space-y-4" aria-busy="true" aria-label="Cargando"><Esqueleto className="h-9 w-40" /><Esqueleto className="h-12 w-full" /><div className="rounded-xl bg-chat p-4"><Esqueleto className="h-48 w-[90%] bg-card" /></div></div>
  );
  if (!f) return <Vacio titulo="Todavía no hay residentes">Cuando haya residentes dados de alta, aquí verás el resumen semanal que recibe su familia.</Vacio>;
  const desde = sumarDias(hoy(), -6);
  const n = f.registros.filter((r) => r.fecha >= desde).length;
  const est = f.resultado.estado;

  async function aprobar() {
    if (!f) return;
    const { error } = await guardarDemo("aprobaciones_familia", { residente_id: f.id, semana });
    if (!error) setAprobado(true);
  }

  return (
    <div className="max-w-xl">
      <Titulo sub="Resumen semanal que recibe la familia cada lunes.">Familias</Titulo>
      <label className="block font-semibold">Residente
        <select className="field mt-1" value={id} onChange={(e) => setId(e.target.value)}>
          {fichas.map((x) => <option key={x.id} value={x.id}>{x.id} · {x.nombre}</option>)}
        </select>
      </label>
      <div className="mt-5 rounded-xl bg-chat p-4">
        <div key={f.id} className="burbuja max-w-[90%] overflow-hidden rounded-lg rounded-tl-none bg-card">
          <div className="border-b bg-card px-4 py-3 font-semibold">Residencia Los Olivos</div>
          <div className="p-4 pt-1">
          <span className={cn("mt-2 inline-block rounded-full border-2 px-3 py-0.5 text-sm font-bold", ESTILO[est])}>{ETIQ[est]}</span>
          <p className="mt-2">{FRASE[est](f.nombre)}</p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold text-primary"><PlatoLogo size={16} /> Residencia con Ración</span>
          <p className="mt-2 text-sm text-muted-foreground">Comidas registradas esta semana: {n} de 28</p>
          <div className="mt-1 text-right text-xs text-muted-foreground">lunes 9:00 {aprobado && <span className="pop inline-block text-primary" aria-label="Aprobado">✓✓</span>}</div>
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Solo se envía con el consentimiento del residente o de quien le preste apoyo. Enfermería revisa el texto antes del envío.</p>
      <button className="btn btn-primary btn-xl mt-4" onClick={aprobar} disabled={aprobado}>
        {aprobado ? "Aprobado para el envío" : "Aprobar y enviar"}
      </button>
    </div>
  );
}
