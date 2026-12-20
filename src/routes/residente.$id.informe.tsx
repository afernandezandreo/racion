import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { GraficoIngesta } from "@/components/racion/Graficos";
import { EtiquetaEstado } from "@/components/racion/ui";
import { Esqueleto } from "@/components/racion/motion";
import { fechaCorta, hoy, sumarDias, useFichas, useTraslados, useValoraciones } from "@/lib/datos";
import { NOMBRE_COMIDA } from "@/lib/estado";
import { criterios } from "@/lib/metodologia";
import { Printer } from "lucide-react";

export const Route = createFileRoute("/residente/$id/informe")({
  head: ({ params }) => ({
    meta: [
      { title: `Informe clínico de ingesta ${params.id} — Ración` },
      { name: "description", content: "Informe imprimible de ingesta del residente con línea base, comidas, avisos y metodología." },
      { property: "og:title", content: `Informe clínico de ingesta ${params.id} — Ración` },
      { property: "og:description", content: "Informe A4 de ingesta frente a la línea base personal." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InformeResidente,
});

const ETQ: Record<string, string> = { valorado: "Valorado", medico: "Médico avisado", falsa_alarma: "Falsa alarma" };

function InformeResidente() {
  const { id } = Route.useParams();
  const { fichas, u, qRes, qRegs } = useFichas();
  const { data: vals = [] } = useValoraciones();
  const { data: tras = [] } = useTraslados();
  const h = hoy();
  const [dias, setDias] = useState(14);
  const desde = sumarDias(h, -(dias - 1));
  const f = fichas.find((x) => x.id === id);
  if (qRes.isLoading || qRegs.isLoading) return <Esqueleto className="h-96 w-full" />;
  if (!f) return <p>No existe el residente {id}. <Link to="/" className="text-primary underline">Volver al panel</Link></p>;

  const regs = f.registros.filter((r) => r.fecha >= desde);
  const excl = regs.filter((r) => r.compartida);
  const conIa = regs.filter((r) => r.porcentaje_ia != null);
  const difMedia = conIa.length ? conIa.reduce((a, r) => a + Math.abs(r.porcentaje_ia! - r.porcentaje_final), 0) / conIa.length : null;
  const misVals = vals.filter((v) => v.residente_id === f.id && v.valorado_at.slice(0, 10) >= desde);
  const misTras = tras.filter((t) => t.residente_id === f.id && t.fecha >= desde);
  const fecha = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Madrid" });
  const r = f.resultado;

  return (
    <div className="informe-a4 mx-auto max-w-[210mm] space-y-5 bg-card p-6 text-[0.95rem] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link to="/" className="text-primary underline">Volver al panel</Link>
        <div className="flex items-center gap-2">
          <label className="text-sm">Periodo <select className="field ml-1" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            <option value={7}>7 días</option><option value={14}>14 días</option><option value={30}>30 días</option>
          </select></label>
          <button className="btn btn-primary" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Descargar PDF</button>
        </div>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Informe clínico de ingesta · {f.id}</h1>
          <p className="text-muted-foreground">Hab. {f.habitacion} · Dieta {f.dieta} · Periodo {fechaCorta(desde)} – {fechaCorta(h)} ({dias} días)</p>
        </div>
        <EtiquetaEstado estado={r.estado} />
      </header>

      <p>{r.motivo}{r.regla ? ` Regla: ${r.regla}` : ""}</p>

      <div className="break-inside-avoid"><GraficoIngesta registros={regs} base={r.lineaBase} /></div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
        {([
          ["Línea base", r.lineaBase == null ? "—" : `${Math.round(r.lineaBase)} %`],
          ["Cobertura del registro", `${Math.round((regs.length / (dias * 4)) * 100)} % (${regs.length} de ${dias * 4})`],
          ["Comidas excluidas", String(excl.length)],
          ["Diferencia media IA / confirmado", difMedia == null ? "—" : `${difMedia.toLocaleString("es-ES", { maximumFractionDigits: 1 })} pts`],
        ] as const).map(([k, v]) => <div key={k} className="bg-card px-3 py-2"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
      </dl>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Comidas del periodo</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b text-muted-foreground"><tr><th className="py-1.5">Fecha</th><th>Comida</th><th>IA propone</th><th>Confirmado</th><th>Corregido</th><th>Nota</th></tr></thead>
          <tbody>
            {regs.map((x) => (
              <tr key={x.id} className="border-b last:border-0">
                <td className="py-1 capitalize">{fechaCorta(x.fecha)}</td>
                <td>{NOMBRE_COMIDA[x.comida]}</td>
                <td className="tabular-nums">{x.porcentaje_ia == null ? "—" : `${x.porcentaje_ia} %`}</td>
                <td className="tabular-nums font-semibold">{x.porcentaje_final} %</td>
                <td>{x.porcentaje_ia == null ? "—" : x.porcentaje_ia !== x.porcentaje_final ? "Sí" : "No"}</td>
                <td>{x.compartida ? "Compartida o caída (excluida)" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Avisos y valoraciones</h2>
        {misVals.length === 0 && misTras.length === 0 ? <p className="text-muted-foreground">Sin avisos atendidos ni traslados en el periodo.</p> : (
          <ul className="space-y-1">
            {misVals.map((v) => <li key={v.id}>Aviso {fecha(v.aviso_at)} → {ETQ[v.tipo] ?? "Valorado"}{v.motivo ? ` (${v.motivo})` : ""} {fecha(v.valorado_at)}{v.nota ? ` · ${v.nota}` : ""}</li>)}
            {misTras.map((t) => <li key={t.id}>Trasladado al hospital: {fechaCorta(t.fecha)}</li>)}
          </ul>
        )}
      </section>

      <section className="break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Metodología</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {criterios(u).map((c) => <li key={c.titulo}><b>{c.titulo}:</b> {c.regla} {c.fuente}</li>)}
        </ul>
      </section>

      <footer className="border-t pt-3 text-sm text-muted-foreground">Ración registra y avisa; la valoración clínica es del equipo sanitario.</footer>
    </div>
  );
}
