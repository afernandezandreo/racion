import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { fechaCorta, type FichaResidente } from "@/lib/datos";
import { NOMBRE_COMIDA, type Umbrales } from "@/lib/estado";
import { criterios } from "@/lib/metodologia";
import { cn } from "@/lib/utils";

/** Enlace "¿Por qué este aviso?" con la regla cumplida y los números exactos. */
export function PorQueAviso({ f, u, className }: { f: FichaResidente; u: Umbrales; className?: string }) {
  const r = f.resultado;
  const c = criterios(u);
  const fuente = r.estado === "alerta" ? c[3]! : c[4]!;
  const excl = r.excluidas ?? [];
  const filas: [string, string][] = [
    ["Línea base personal", r.lineaBase == null ? "—" : `${Math.round(r.lineaBase)} %`],
    ["Comidas usadas para la línea base", String(r.nBase ?? 0)],
    ["Media de las 3 últimas", r.ultimas3 == null ? "—" : `${Math.round(r.ultimas3)} %`],
    ["Caída frente a la línea base", r.caida == null ? "—" : `${Math.round(r.caida * 100)} %`],
  ];
  return (
    <Dialog>
      <DialogTrigger className={cn("min-h-9 text-sm font-semibold text-primary underline underline-offset-2", className)} onClick={(e) => e.stopPropagation()}>
        ¿Por qué este aviso?
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle className="text-xl">¿Por qué este aviso? · {f.nombre} ({f.id})</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-[0.95rem]">
          <div><div className="font-semibold">Señales que contribuyen al aviso</div><ul className="space-y-2">{r.señales?.filter((s) => s.estado !== "normal").map((s) => <li key={s.nombre}><b>{s.nombre}:</b> {s.motivo}</li>)}</ul></div>
          <div>
            <div className="text-sm font-semibold text-muted-foreground">Regla que se ha cumplido</div>
            <p className="font-semibold">{r.regla ?? "Ninguna: el patrón es normal."}</p>
          </div>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border">
            {filas.map(([k, v]) => (
              <div key={k} className="bg-card px-3 py-2">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-lg font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <div>
            <div className="text-sm font-semibold text-muted-foreground">Las 3 últimas comidas válidas</div>
            <p className="tabular-nums">{(r.usadas3 ?? []).map((x) => `${fechaCorta(x.fecha)} ${NOMBRE_COMIDA[x.comida]}: ${x.porcentaje_final} %`).join(" · ") || "—"}</p>
          </div>
          <div>
            <div className="text-sm font-semibold text-muted-foreground">Comidas excluidas (compartidas o caídas)</div>
            <p className="tabular-nums">{excl.length ? excl.map((x) => `${fechaCorta(x.fecha)} ${NOMBRE_COMIDA[x.comida]}`).join(" · ") : "Ninguna en el periodo analizado."}</p>
          </div>
          <div>
            <div className="text-sm font-semibold text-muted-foreground">Fuente del criterio</div>
            <p>{fuente.fuente} {c[1]!.fuente}</p>
          </div>
          <Link to="/como-decide" className="font-semibold text-primary underline">Cómo decide Ración</Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
