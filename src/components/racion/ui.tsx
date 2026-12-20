import { useId, type ReactNode } from "react";
import { ETIQUETA_ESTADO, type Estado } from "@/lib/estado";
import { cn } from "@/lib/utils";
import { Contador } from "./motion";
import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react";

const estiloEstado: Record<Estado, string> = {
  alerta: "bg-alert-soft text-alert",
  vigilar: "bg-warn-soft text-warn-ink",
  normal: "bg-ok-soft text-ok-ink",
};
export const tintaEstado: Record<Estado, string> = { alerta: "text-alert", vigilar: "text-warn-ink", normal: "text-ok-ink" };
export const colorEstado: Record<Estado, string> = { alerta: "var(--alert)", vigilar: "var(--warn)", normal: "var(--ok)" };
const icono: Record<Estado, typeof AlertCircle> = { alerta: AlertCircle, vigilar: AlertTriangle, normal: CheckCircle2 };

export function EtiquetaEstado({ estado, compacta }: { estado: Estado; compacta?: boolean }) {
  const I = icono[estado];
  return (
    <span className={cn("etiqueta-estado inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold whitespace-nowrap", estiloEstado[estado], compacta && "px-2 py-0.5 text-[0.8rem]")}>
      <I className="size-4 shrink-0" aria-hidden />
      {ETIQUETA_ESTADO[estado]}
    </span>
  );
}

/** Valor numérico que cuenta desde 0 al cargar. */
export function Cifra({ n, sufijo }: { n: number; sufijo?: string }) {
  return <><Contador valor={n} />{sufijo}</>;
}

export function Indicador({ titulo, valor, detalle, tono, serie, compacto }: {
  titulo: string; valor: ReactNode; detalle?: ReactNode | undefined; tono?: "alert" | "warn" | undefined;
  serie?: (number | null)[] | undefined; compacto?: boolean; cristal?: boolean;
}) {
  const color = tono === "alert" ? "var(--alert)" : tono === "warn" ? "var(--warn)" : "var(--primary)";
  return (
    <div className={cn("panel flex min-w-0 flex-col justify-between gap-2", compacto ? "p-3.5" : "p-4")}>
      <div className="truncate text-sm font-medium text-muted-foreground">{titulo}</div>
      <div className="flex items-end justify-between gap-2">
        <div className={cn("min-w-0 font-semibold tracking-[-0.03em] tabular-nums", compacto ? "text-[1.7rem] leading-none whitespace-nowrap" : "text-[1.6rem] leading-tight break-words sm:text-3xl", tono === "alert" && "text-alert", tono === "warn" && "text-warn-ink")}>{valor}</div>
        {serie && serie.some((v) => v != null) && <Sparkline valores={serie} ancho={72} alto={28} color={color} min={Math.min(...serie.filter((v): v is number => v != null)) * 0.9} max={Math.max(...serie.filter((v): v is number => v != null), 1) * 1.05} />}
      </div>
      {detalle && <div className="text-sm text-muted-foreground">{detalle}</div>}
    </div>
  );
}

export function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="text-[1.75rem] font-bold tracking-[-0.03em]">{children}</h1>
      {sub && <p className="mt-1 text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Minigráfica de área estilo TradingView: línea de 1,5 px y relleno muy suave. */
export function Sparkline({ valores, ancho = 120, alto = 36, retraso = 0, color = "var(--primary)", min = 0, max = 100 }: {
  valores: (number | null)[]; ancho?: number; alto?: number; retraso?: number; color?: string; min?: number; max?: number;
}) {
  const gid = useId().replace(/:/g, "");
  const n = valores.length;
  const x = (i: number) => (n <= 1 ? ancho / 2 : (i / (n - 1)) * (ancho - 4) + 2);
  const rango = Math.max(1, max - min);
  const y = (v: number) => alto - 2 - ((Math.max(min, Math.min(max, v)) - min) / rango) * (alto - 4);
  const p = valores.map((v, i) => (v == null ? null : [x(i), y(v)] as const)).filter((q): q is readonly [number, number] => q != null);
  const linea = p.map(([a, b], i) => `${i ? "L" : "M"}${a},${b}`).join(" ");
  const area = p.length ? `${linea} L${p[p.length - 1]![0]},${alto} L${p[0]![0]},${alto} Z` : "";
  return (
    <svg width={ancho} height={alto} aria-hidden className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id={`sp-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.16" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="revelar-x" style={{ ["--retraso" as string]: `${retraso}ms` }}>
        <path d={area} fill={`url(#sp-${gid})`} />
        <path d={linea} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
        {p.length > 0 && <circle cx={p[p.length - 1]![0]} cy={p[p.length - 1]![1]} r={2} fill={color} />}
      </g>
    </svg>
  );
}

/** Plato pequeño: anillo que se rellena con la firma hasta el % comido. */
export function PlatoMini({ valor, size = 28, etiqueta }: { valor: number | null | undefined; size?: number; etiqueta?: string }) {
  const gid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 36 36" width={size} height={size} className="shrink-0" role="img" aria-label={etiqueta ?? (valor == null ? "Sin registro" : `${valor} % comido`)}>
      <defs>
        <linearGradient id={`pm-${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2A160" /><stop offset="0.4" stopColor="#E2725B" /><stop offset="1" stopColor="#16264A" />
        </linearGradient>
      </defs>
      <circle cx="18" cy="18" r="17" fill="var(--card)" stroke="var(--border)" />
      <circle cx="18" cy="18" r="12" fill="none" stroke="var(--logo-light)" strokeWidth="6" />
      {valor != null && valor > 0 && (
        <circle cx="18" cy="18" r="12" fill="none" stroke={`url(#pm-${gid})`} strokeWidth="6" pathLength={100} strokeDasharray={`${valor} 100`} transform="rotate(-90 18 18)" />
      )}
    </svg>
  );
}

/** Selector segmentado tipo iOS. */
export function Segmentado<T extends string>({ opciones, valor, onChange, etiqueta }: { opciones: { v: T; t: ReactNode }[]; valor: T; onChange: (v: T) => void; etiqueta: string }) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="inline-flex rounded-[10px] bg-segmento p-0.5">
      {opciones.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={valor === o.v}
          onClick={() => onChange(o.v)}
          className={cn("min-h-9 rounded-[8px] px-3 text-sm font-semibold transition-colors", valor === o.v ? "bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-muted-foreground hover:text-foreground")}
        >
          {o.t}
        </button>
      ))}
    </div>
  );
}
