import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Esqueleto, Puerta, Vacio } from "@/components/racion/motion";
import { AcercaDatos } from "@/components/racion/AcercaDatos";
import { EtiquetaEstado, Indicador, Titulo } from "@/components/racion/ui";
import { BarrasSerie } from "@/components/racion/Graficos";
import { fechaCorta, resumenEvento, useBandejasEvento } from "@/lib/datos";
import { construirFichas, useSenales, usePesos, descargarCSV, hoy, sumarDias, useRegistros, useResidentes, useTraslados, useUmbrales, useValoraciones } from "@/lib/datos";
import { ETIQUETA_ESTADO, estimaciones } from "@/lib/estado";
import { IntercambioDatos } from "@/components/racion/IntercambioDatos";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/informe")({
  head: () => ({
    meta: [
      { title: "Datos — Ración" },
      { name: "description", content: "Informe de ingesta por residente, uso del registro y estimación de impacto." },
      { property: "og:title", content: "Datos — Ración" },
      { property: "og:description", content: "Ingesta por residente y lo que está en juego." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Informe,
});

const eur = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const num = (n: number, d = 1) => n.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d });

function Informe() {
  const qRes = useResidentes();
  const qRegs = useRegistros();
  const res = qRes.data;
  const regs = qRegs.data;
  const h = hoy();
  const [desde, setDesde] = useState(sumarDias(h, -6));
  const [hasta, setHasta] = useState(h);
  const [plazas, setPlazas] = useState(76);

  const enRango = (regs ?? []).filter((r) => r.fecha >= desde && r.fecha <= hasta);
  const u = useUmbrales();
  const senales = useSenales();
  const pesos = usePesos();
  const fichas = construirFichas(res, regs, u, senales.data, pesos.data);
  const filas = fichas.map((f) => {
    const p = enRango.filter((r) => r.residente_id === f.id);
    const v = p.filter((r) => !r.compartida);
    return {
      f,
      n: p.length,
      media: v.length ? v.reduce((a, r) => a + r.porcentaje_final, 0) / v.length : null,
      bajo: v.filter((r) => r.porcentaje_final < 50).length,
      comp: p.length - v.length,
    };
  });
  const dias = Math.max(1, Math.round((new Date(hasta).getTime() - new Date(desde).getTime()) / 864e5) + 1);
  const { data: vals = [] } = useValoraciones();
  const valsRango = vals.filter((v) => v.valorado_at.slice(0, 10) >= desde && v.valorado_at.slice(0, 10) <= hasta);
  const sinAtender = fichas.filter((f) => {
    if (f.resultado.estado === "normal") return false;
    const ini = f.registros.reduce((m, r) => (r.created_at > m ? r.created_at : m), "");
    return !vals.some((v) => v.residente_id === f.id && v.aviso_at >= ini);
  }).length;
  const falsas = valsRango.filter((v) => v.tipo === "falsa_alarma").length;
  const utiles = valsRango.length - falsas;
  const { data: tras = [] } = useTraslados();
  const trasRango = tras.filter((t) => t.fecha >= desde && t.fecha <= hasta).length;
  const minutosResp = valsRango.map((v) => (new Date(v.valorado_at).getTime() - new Date(v.aviso_at).getTime()) / 60000);
  const mediaResp = minutosResp.length ? minutosResp.reduce((a, b) => a + b, 0) / minutosResp.length : null;
  const posibles = dias * 4 * fichas.length;
  const conIa = enRango.filter((r) => r.porcentaje_ia != null);
  const corregidas = conIa.filter((r) => Math.abs(r.porcentaje_ia! - r.porcentaje_final) > 10).length;
  const listaDias = Array.from({ length: Math.min(dias, 31) }, (_, i) => sumarDias(hasta, i - Math.min(dias, 31) + 1));
  const porDia = listaDias.map((d) => {
    const del = enRango.filter((r) => r.fecha === d);
    const v = del.filter((r) => !r.compartida);
    const vd = valsRango.filter((x) => x.valorado_at.slice(0, 10) === d);
    return { d, n: del.length, media: v.length ? v.reduce((a, r) => a + r.porcentaje_final, 0) / v.length : null, cob: fichas.length ? (del.length / (fichas.length * 4)) * 100 : null, vals: vd.length };
  });
  const ev = resumenEvento(useBandejasEvento().data);
  const etq = (d: string) => (d === h ? "Hoy" : fechaCorta(d));
  const validos = enRango.filter((r) => !r.compartida);
  const mediaGlobal = validos.length ? validos.reduce((a, r) => a + r.porcentaje_final, 0) / validos.length : 0;
  const e = estimaciones(plazas || 0);

  async function exportar() {
    const { error } = await supabase.rpc('demo_exportar', {tipo:'informe_csv',desde,hasta});
    if (error) { window.alert('No se ha podido registrar la exportación. Revisa las fechas y la conexión.'); return; }
    descargarCSV(`racion-informe-${desde}-${hasta}.csv`, [
      ["Código", "Residente", "Registros", "Ingesta media (%)", "Comidas <50 %", "Compartidas", "Estado"],
      ...filas.map((x) => [x.f.id, x.f.nombre, x.n, x.media == null ? "" : Math.round(x.media), x.bajo, x.comp, ETIQUETA_ESTADO[x.f.resultado.estado]]),
    ]);
  }

  return (
    <div className="space-y-8">
      <div>
        <Titulo>Datos</Titulo>
        <div className="flex flex-wrap items-end gap-3">
          <label className="font-semibold">Desde<input type="date" className="field mt-1" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
          <label className="font-semibold">Hasta<input type="date" className="field mt-1" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
          <button className="btn btn-primary" onClick={exportar}>Exportar CSV</button>
          <AcercaDatos className="btn btn-secondary" />
        </div>
      </div>
      <Puerta cargando={qRes.isLoading || qRegs.isLoading} error={qRes.isError || qRegs.isError} reintentar={() => { qRes.refetch(); qRegs.refetch(); }}
        esqueleto={<div className="panel space-y-3 p-4">{Array.from({ length: 6 }, (_, i) => <Esqueleto key={i} className="h-8 w-full" />)}</div>}>
      {enRango.length === 0 && <Vacio titulo="No hay registros en estas fechas">Elige otro rango o registra comidas desde Auxiliar para ver aquí el resumen por residente.</Vacio>}
      <div className="panel relative overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left">
          <thead className="border-b text-sm text-muted-foreground">
            <tr>{["Residente", "Registros", "Ingesta media", "Comidas <50 %", "Compartidas", "Estado"].map((t) => <th key={t} className="p-3">{t}</th>)}</tr>
          </thead>
          <tbody>
            {filas.map((x) => (
              <tr key={x.f.id} className="border-b last:border-0">
                <td className="p-3 font-semibold">{x.f.nombre} <span className="text-muted-foreground">{x.f.id}</span></td>
                <td className="p-3 tabular-nums">{x.n}</td>
                <td className="p-3 tabular-nums">{x.media == null ? "—" : `${Math.round(x.media)} %`}</td>
                <td className="p-3 tabular-nums">{x.bajo}</td>
                <td className="p-3 tabular-nums">{x.comp}</td>
                <td className="p-3"><EtiquetaEstado estado={x.f.resultado.estado} compacta /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </Puerta>
      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Avisos a enfermería</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Indicador titulo="Avisos emitidos" valor={valsRango.length + sinAtender} />
          <Indicador titulo="Avisos atendidos" valor={valsRango.length} />
          <Indicador titulo="Avisos útiles" valor={utiles} detalle="Valorados o con aviso al médico" />
          <Indicador titulo="Falsas alarmas" valor={falsas} detalle="Sirven para calibrar los umbrales" />
          <Indicador titulo="Traslados al hospital" valor={trasRango} detalle="Registrados en la ficha" />
          <Indicador titulo="Tiempo medio de respuesta" valor={mediaResp == null ? "—" : mediaResp < 60 ? `${Math.max(1, Math.round(mediaResp))} min` : `${(mediaResp / 60).toLocaleString("es-ES", { maximumFractionDigits: 1 })} h`} detalle="Desde el aviso hasta su valoración" />
        </div>
        <div className="panel mt-3 p-4">
          <div className="mb-2 text-sm font-semibold">Avisos atendidos por día</div>
          <BarrasSerie serie={porDia.map((x) => ({ etiqueta: etq(x.d), v: x.vals }))} alto={110} />
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Uso del registro</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Indicador titulo="Comidas registradas" valor={enRango.length} />
          <Indicador titulo="Cobertura del registro" valor={`${Math.round((enRango.length / Math.max(1, posibles)) * 100)} %`} detalle={`${enRango.length} de ${posibles} posibles`} />
          <Indicador titulo="Propuestas de la IA corregidas" valor={conIa.length ? `${Math.round((corregidas / conIa.length) * 100)} %` : "—"} detalle={`${corregidas} de ${conIa.length} (más de 10 puntos)`} />
          <Indicador titulo="Comida que vuelve (cocina)" valor={`${Math.round(100 - mediaGlobal)} %`} />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="panel p-4">
            <div className="mb-2 text-sm font-semibold">Cobertura del registro por día</div>
            <BarrasSerie serie={porDia.map((x) => ({ etiqueta: etq(x.d), v: x.cob }))} formato={(v) => `${Math.round(v)} %`} />
          </div>
          <div className="panel p-4">
            <div className="mb-2 text-sm font-semibold">Ingesta media por día</div>
            <BarrasSerie serie={porDia.map((x) => ({ etiqueta: etq(x.d), v: x.media }))} formato={(v) => `${Math.round(v)} %`} />
          </div>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Start Camp: bandejas reales</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Indicador titulo="Bandejas analizadas" valor={ev.n} />
          <Indicador titulo="Media comida" valor={ev.media == null ? "—" : `${Math.round(ev.media)} %`} />
          <Indicador titulo="Diferencia IA frente a lo declarado" valor={ev.dif == null ? "—" : `${ev.dif.toLocaleString("es-ES", { maximumFractionDigits: 1 })} pts`} detalle={`${ev.declaradas} con valor declarado`} />
        </div>
      </section>
      <section className="panel p-5">
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Lo que está en juego</h2>
        <label className="mb-4 block max-w-xs font-semibold">Número de plazas<input type="number" min={1} className="field mt-1" value={plazas} onChange={(ev) => setPlazas(Number(ev.target.value))} /></label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Indicador titulo="Ingresos hospitalarios al año" valor={Math.round(e.ingresos)} detalle="Estimación" />
          <Indicador titulo="Coste hospitalario al año" valor={eur(e.costeHosp)} detalle="Estimación" />
          <Indicador titulo="Coste de Ración al año" valor={eur(e.costeRacion)} detalle="Estimación" />
          <Indicador titulo="Ingresos que hay que evitar para pagar Ración" valor={num(e.ingresosParaPagar)} detalle="Estimación" />
          <Indicador titulo="Coste de Ración en camas" valor={`${num(e.camasMes, 2)} camas/mes`} detalle="Estimación" />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Fuentes: Fundación IDIS, Perfil de residentes 2025 (0,88 ingresos por residente y año, mínimo estimado); Ministerio de Sanidad, RAE CMBD 2023 (5.810 € por alta); precio medio de plaza privada 2.118 € al mes en 2025. Ración no ha demostrado todavía que evite ingresos: es lo que mide el piloto.
        </p>
      </section>
      <IntercambioDatos residentes={res ?? []} desde={desde} hasta={hasta} />
    </div>
  );
}
