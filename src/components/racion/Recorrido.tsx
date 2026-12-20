import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { hoy, type FichaResidente, type Registro } from "@/lib/datos";
import { presentacionStore } from "@/lib/presentacion";
import { cn } from "@/lib/utils";

const PASOS = [
  "Francisco ya está en caída de ingesta.",
  "Abre Auxiliar en el móvil con el QR.",
  "Fotografía la cena de Carmen.",
  "Mira cómo salta el aviso aquí.",
  "Abre la ficha de Carmen y pulsa \"Resumen para el médico\".",
];

export function Recorrido({ fichas, regs, avisoId }: { fichas: FichaResidente[]; regs: Registro[] | undefined; avisoId: string | undefined }) {
  const [abierto, setAbierto] = useState(false);
  const [url, setUrl] = useState("");
  const [, forzar] = useState(0);
  useEffect(() => presentacionStore.subscribe(() => forzar((n) => n + 1)), []);
  useEffect(() => setUrl(`${window.location.origin}/auxiliar?comida=cena`), []);
  useEffect(() => {
    const ch = supabase.channel("racion-demo");
    ch.on("broadcast", { event: "auxiliar-abierto" }, () => presentacionStore.marcar("auxiliar")).subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);
  useEffect(() => {
    if (avisoId === "R-09") presentacionStore.marcar("aviso-R-09");
  }, [avisoId]);

  const ev = presentacionStore.eventos();
  const cenaCarmen = (regs ?? []).some((r) => r.residente_id === "R-09" && r.fecha === hoy() && r.comida === "cena");
  const francisco = fichas.find((f) => f.id === "R-06")?.resultado.estado === "alerta";
  const carmenAlerta = fichas.find((f) => f.id === "R-09")?.resultado.estado === "alerta";
  const hechos = [
    francisco,
    ev.has("auxiliar") || cenaCarmen,
    cenaCarmen,
    ev.has("aviso-R-09") || (cenaCarmen && carmenAlerta),
    ev.has("resumen-R-09"),
  ];

  const n = hechos.filter(Boolean).length;
  if (!abierto) {
    return (
      <button
        className="fixed bottom-4 left-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-semibold shadow-[0_4px_16px_rgb(0_0_0/0.08)]"
        onClick={() => setAbierto(true)} aria-expanded={false} aria-label={`Recorrido de la demo, ${n} de ${PASOS.length} pasos hechos`}
      >
        <span className="size-2 rounded-full bg-primary" aria-hidden />Recorrido <span className="tabular-nums">{n}/{PASOS.length}</span>
        <ChevronUp className="size-4" aria-hidden />
      </button>
    );
  }
  return (
    <aside className="panel fixed bottom-4 left-4 z-40 w-[min(17rem,calc(100vw-2rem))] shadow-[0_4px_20px_rgb(0_0_0/0.08)]" aria-label="Recorrido de la demo">
      <button className="flex min-h-11 w-full items-center justify-between px-3.5 text-sm font-semibold" onClick={() => setAbierto(false)} aria-expanded>
        <span>Recorrido de la demo <span className="tabular-nums text-muted-foreground">{n}/{PASOS.length}</span></span>
        <ChevronDown className="size-4" aria-hidden />
      </button>
      <div className="space-y-3 border-t p-3.5">
        <ol className="space-y-1.5 text-sm">
          {PASOS.map((p, i) => (
            <li key={i} className={cn("flex gap-2", hechos[i] ? "text-ok-ink" : "")}>
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border text-xs font-semibold", hechos[i] ? "border-ok bg-ok-soft" : "border-border")}>
                {hechos[i] ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn(hechos[i] && "font-medium")}>
                {p}
                {hechos[i] && <span className="sr-only"> (hecho)</span>}
              </span>
            </li>
          ))}
        </ol>
        {url && (
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-card p-1.5 ring-1 ring-border"><QRCodeSVG value={url} size={72} /></div>
            <p className="text-xs text-muted-foreground">Escanea para abrir Auxiliar en la cena</p>
          </div>
        )}
      </div>
    </aside>
  );
}
