import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { COMIDAS, NOMBRE_COMIDA, instante, type Estado } from "@/lib/estado";
import { fechaCorta, type Registro } from "@/lib/datos";
import { cn } from "@/lib/utils";

const GRID = "var(--grid)";
const EJE = "var(--muted-foreground)";

function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function Tooltip({ x, y, ancho, children }: { x: number; y: number; ancho: number; children: ReactNode }) {
  const izq = x > ancho - 170;
  return (
    <div
      className="pointer-events-none absolute z-10 min-w-[9.5rem] rounded-[10px] border bg-card px-3 py-2 text-sm shadow-[0_4px_16px_rgb(0_0_0/0.08)]"
      style={{ left: izq ? undefined : x + 12, right: izq ? ancho - x + 12 : undefined, top: Math.max(0, y - 20) }}
    >
      {children}
    </div>
  );
}

export const colorCelda = (p: number | null | undefined) =>
  p == null ? "var(--none)" : p >= 75 ? "var(--ok-soft)" : p >= 50 ? "var(--warn-soft)" : "var(--alert-soft)";
export const tintaCelda = (p: number | null | undefined) =>
  p == null ? "text-muted-foreground" : p >= 75 ? "text-ok-ink" : p >= 50 ? "text-warn-ink" : "text-alert";

/** Ingesta por comida con banda de línea base, eje Y a la derecha y retícula con tooltip. */
export function GraficoIngesta({ registros, base, baseBebida, alto = 240 }: { registros: Registro[]; base: number | null; baseBebida?: number | null | undefined; alto?: number }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const [rango, setRango] = useState<7 | 14 | 30>(7);
  const [hover, setHover] = useState<number | null>(null);
  const todos = registros.filter((r) => !r.compartida);
  const ultimo = todos.length ? instante(todos[todos.length - 1]!) : 0;
  const span = todos.length ? (ultimo - instante(todos[0]!)) / 86400000 : 0;
  const desde = ultimo - rango * 86400000;
  const pts = registros.filter((r) => instante(r) > desde);
  const PL = 8, PR = 40, PT = 12, PB = 26;
  const iw = Math.max(10, W - PL - PR), ih = alto - PT - PB;
  const t0 = pts.length ? instante(pts[0]!) : 0, t1 = pts.length ? instante(pts[pts.length - 1]!) : 1;
  const x = (t: number) => PL + (t1 === t0 ? iw / 2 : ((t - t0) / (t1 - t0)) * iw);
  const y = (v: number) => PT + ih - (v / 100) * ih;
  const val = pts.filter((r) => !r.compartida);
  const linea = val.map((r, i) => `${i ? "L" : "M"}${x(instante(r)).toFixed(1)},${y(r.porcentaje_final).toFixed(1)}`).join(" ");
  const area = val.length ? `${linea} L${x(instante(val[val.length - 1]!))},${PT + ih} L${x(instante(val[0]!))},${PT + ih} Z` : "";
  const dias = [...new Set(pts.map((r) => r.fecha))];
  const paso = Math.ceil(dias.length / Math.max(1, Math.floor(iw / 64)));
  const h = hover != null ? pts[hover] : undefined;

  function mover(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let mejor = -1, d = Infinity;
    pts.forEach((p, i) => { const dd = Math.abs(x(instante(p)) - px); if (dd < d) { d = dd; mejor = i; } });
    setHover(mejor >= 0 ? mejor : null);
  }

  return (
    <figure className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <figcaption className="text-sm font-semibold">Ingesta por comida</figcaption>
        <div className="flex gap-1" role="radiogroup" aria-label="Rango">
          {([7, 14, 30] as const).map((d) => {
            const hay = d === 7 || span > (d === 14 ? 7 : 14);
            return (
              <button key={d} role="radio" aria-checked={rango === d} disabled={!hay} title={hay ? undefined : "Todavía no hay datos de este periodo"}
                onClick={() => setRango(d)}
                className={cn("min-h-8 rounded-md px-2 text-xs font-semibold tabular-nums transition-colors disabled:opacity-35", rango === d ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground")}>
                {d}D
              </button>
            );
          })}
        </div>
      </div>
      {baseBebida !== undefined && <p className="mb-2 text-xs text-muted-foreground">Comida: línea continua · Bebida: línea discontinua · Base de bebida: {baseBebida == null ? "sin datos suficientes" : `${Math.round(baseBebida)} %`}</p>}
      <div ref={ref} className="relative">
        {W > 0 && (
          <svg width={W} height={alto} className="block touch-none select-none" onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setHover(null)} role="img"
            aria-label={`Ingesta por comida${base != null ? ` con línea base personal del ${Math.round(base)} %` : ""}`}>
            <defs>
              <linearGradient id="gi-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--primary)" stopOpacity="0.14" />
                <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={PL} x2={PL + iw} y1={y(v)} y2={y(v)} stroke={GRID} />
                <text x={PL + iw + 6} y={y(v) + 4} fontSize={11} fill={EJE} className="tabular-nums">{v}</text>
              </g>
            ))}
            {dias.map((d, i) => i % paso === 0 && (
              <text key={d} x={x(instante({ fecha: d, comida: "comida" }))} y={alto - 8} fontSize={11} textAnchor="middle" fill={EJE} className="capitalize">{fechaCorta(d)}</text>
            ))}
            {base != null && (
              <>
                <rect x={PL} width={iw} y={y(Math.min(100, base + 5))} height={y(Math.max(0, base - 5)) - y(Math.min(100, base + 5))} fill="var(--primary)" opacity={0.07} />
                <line x1={PL} x2={PL + iw} y1={y(base)} y2={y(base)} stroke="var(--primary)" strokeDasharray="4 3" opacity={0.6} />
                <rect x={PL + iw + 1} y={y(base) - 9} width={PR - 2} height={18} rx={4} fill="var(--primary)" />
                <text x={PL + iw + PR / 2} y={y(base) + 4} fontSize={11} fontWeight={600} textAnchor="middle" fill="var(--primary-foreground)" className="tabular-nums">{Math.round(base)}</text>
              </>
            )}
            <path d={area} fill="url(#gi-area)" />
            <path d={linea} fill="none" stroke="var(--primary)" strokeWidth={1.5} strokeLinejoin="round" className="aparecer" />
            {baseBebida != null && <line x1={PL} x2={PL+iw} y1={y(baseBebida)} y2={y(baseBebida)} stroke="var(--ok)" strokeDasharray="2 5" opacity={0.6} />}
            {baseBebida !== undefined && <path d={val.filter((r) => r.bebida_final != null).map((r,i) => `${i ? "L":"M"}${x(instante(r))},${y(r.bebida_final ?? 0)}`).join(" ")} fill="none" stroke="var(--ok)" strokeWidth={1.5} strokeDasharray="6 3" />}
            {pts.map((r, i) => r.compartida && (
              <circle key={i} cx={x(instante(r))} cy={y(r.porcentaje_final)} r={3} fill="var(--card)" stroke={EJE} strokeDasharray="2 1.5" />
            ))}
            {h && (
              <g>
                <line x1={x(instante(h))} x2={x(instante(h))} y1={PT} y2={PT + ih} stroke={EJE} strokeDasharray="3 3" opacity={0.6} />
                <line x1={PL} x2={PL + iw} y1={y(h.porcentaje_final)} y2={y(h.porcentaje_final)} stroke={EJE} strokeDasharray="3 3" opacity={0.6} />
                <circle cx={x(instante(h))} cy={y(h.porcentaje_final)} r={4} fill="var(--card)" stroke="var(--primary)" strokeWidth={1.5} />
                <rect x={PL + iw + 1} y={y(h.porcentaje_final) - 9} width={PR - 2} height={18} rx={4} fill="var(--foreground)" />
                <text x={PL + iw + PR / 2} y={y(h.porcentaje_final) + 4} fontSize={11} fontWeight={600} textAnchor="middle" fill="var(--card)" className="tabular-nums">{h.porcentaje_final}</text>
              </g>
            )}
          </svg>
        )}
        {h && (
          <Tooltip x={x(instante(h))} y={y(h.porcentaje_final)} ancho={W}>
            <div className="font-semibold capitalize">{fechaCorta(h.fecha)} · {NOMBRE_COMIDA[h.comida]}</div>
            <div className="tabular-nums">Comido: <b>{h.porcentaje_final} %</b>{h.compartida ? " (compartida, no cuenta)" : ""}</div>
            {baseBebida !== undefined && <div className="tabular-nums">Bebida: {h.bebida_final == null ? "sin registro" : `${h.bebida_final} %`} · base {baseBebida == null ? "—" : `${Math.round(baseBebida)} %`}</div>}
            {base != null && <div className="tabular-nums text-muted-foreground">Línea base: {Math.round(base)} %</div>}
          </Tooltip>
        )}
      </div>
    </figure>
  );
}

/** Mapa de calor genérico: filas × columnas, celda coloreada por % con tooltip. */
export function MapaCalor({ filas, columnas, valor, cabeceraFila, onFila, mostrarValor, anchoEtiqueta = "8.5rem" }: {
  filas: { id: string; etiqueta: ReactNode }[];
  columnas: { id: string; etiqueta: ReactNode; titulo: string; grupo?: string }[];
  valor: (fila: string, col: string) => { p: number | null; compartida?: boolean } | undefined;
  cabeceraFila?: string; onFila?: (id: string) => void; mostrarValor?: boolean; anchoEtiqueta?: string;
}) {
  const [hover, setHover] = useState<{ f: string; c: string } | null>(null);
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-separate" style={{ borderSpacing: 2 }}>
        <thead>
          <tr>
            <th className="sticky left-0 z-[1] bg-card text-left text-xs font-medium text-muted-foreground" style={{ minWidth: anchoEtiqueta }}>{cabeceraFila}</th>
            {columnas.map((c) => <th key={c.id} className="px-0 text-center text-[0.7rem] font-medium text-muted-foreground capitalize">{c.etiqueta}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id}>
              <th scope="row" className="sticky left-0 z-[1] bg-card pr-2 text-left text-sm font-medium whitespace-nowrap">
                {onFila ? <button className="min-h-8 hover:text-primary" onClick={() => onFila(f.id)}>{f.etiqueta}</button> : f.etiqueta}
              </th>
              {columnas.map((c) => {
                const v = valor(f.id, c.id);
                const activo = hover?.f === f.id && hover.c === c.id;
                const texto = `${c.titulo}: ${v?.p == null ? "sin registro" : `${v.p} %`}${v?.compartida ? " (compartida o caída, no cuenta)" : ""}`;
                return (
                  <td
                    key={c.id}
                    title={texto}
                    aria-label={texto}
                    onPointerEnter={() => setHover({ f: f.id, c: c.id })}
                    onPointerLeave={() => setHover(null)}
                    className={cn("h-8 min-w-[1.6rem] rounded-[5px] p-0 text-center text-[0.72rem] font-semibold tabular-nums transition-shadow", tintaCelda(v?.p), v?.compartida && "outline-1 outline-dashed -outline-offset-2 outline-foreground/50", activo && "ring-2 ring-foreground/70")}
                    style={{ background: colorCelda(v?.p) }}
                  >
                    {mostrarValor ? (v?.p == null ? "—" : v.p) : <span className="sr-only">{v?.p ?? "—"}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Leyenda />
    </div>
  );
}

export function Leyenda() {
  const items = [["var(--ok-soft)", "75 % o más"], ["var(--warn-soft)", "50–74 %"], ["var(--alert-soft)", "menos del 50 %"], ["var(--none)", "sin registro"]] as const;
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(([c, t]) => <span key={t} className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px]" style={{ background: c }} />{t}</span>)}
      <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px] outline-1 outline-dashed outline-foreground/50" />compartida o caída</span>
    </div>
  );
}

/** Dispersión: X línea base personal, Y variación de las 3 últimas; zonas por estado. */
export function Dispersion({ puntos, onPunto }: { puntos: { id: string; nombre: string; base: number; variacion: number; estado: Estado }[]; onPunto: (id: string) => void }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const [hover, setHover] = useState<string | null>(null);
  const H = 340, PL = 8, PR = 44, PT = 12, PB = 34;
  const iw = Math.max(10, W - PL - PR), ih = H - PT - PB;
  const X0 = 50, X1 = 100, Y0 = -80, Y1 = 20;
  const x = (v: number) => PL + ((Math.max(X0, Math.min(X1, v)) - X0) / (X1 - X0)) * iw;
  const y = (v: number) => PT + ih - ((Math.max(Y0, Math.min(Y1, v)) - Y0) / (Y1 - Y0)) * ih;
  const col: Record<Estado, string> = { alerta: "var(--alert)", vigilar: "var(--warn)", normal: "var(--ok)" };
  const h = puntos.find((p) => p.id === hover);
  return (
    <div ref={ref} className="relative">
      {W > 0 && (
        <svg width={W} height={H} className="block" role="img" aria-label="Dispersión de residentes: línea base frente a variación reciente">
          <rect x={PL} width={iw} y={y(Y1)} height={y(-20) - y(Y1)} fill="var(--ok-soft)" opacity={0.6} />
          <rect x={PL} width={iw} y={y(-20)} height={y(-35) - y(-20)} fill="var(--warn-soft)" opacity={0.8} />
          <rect x={PL} width={iw} y={y(-35)} height={y(Y0) - y(-35)} fill="var(--alert-soft)" opacity={0.7} />
          {[20, 0, -20, -35, -50, -80].map((v) => (
            <g key={v}>
              <line x1={PL} x2={PL + iw} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--input)" : GRID} />
              <text x={PL + iw + 6} y={y(v) + 4} fontSize={11} fill={EJE} className="tabular-nums">{v > 0 ? `+${v}` : v} %</text>
            </g>
          ))}
          {[50, 60, 70, 80, 90, 100].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={PT} y2={PT + ih} stroke={GRID} />
              <text x={x(v)} y={H - 18} fontSize={11} textAnchor={v === 50 ? "start" : v === 100 ? "end" : "middle"} fill={EJE} className="tabular-nums">{v} %</text>
            </g>
          ))}
          <text x={PL + iw / 2} y={H - 3} fontSize={11} textAnchor="middle" fill={EJE}>Línea base personal</text>
          <text x={PL + 6} y={y(-20) - 6} fontSize={11} fill="var(--ok-ink)">Normal</text>
          <text x={PL + 6} y={y(-35) - 6} fontSize={11} fill="var(--warn-ink)">Cambio en su patrón</text>
          <text x={PL + 6} y={y(Y0) - 6} fontSize={11} fill="var(--alert)">Caída de ingesta</text>
          {h && (
            <>
              <line x1={x(h.base)} x2={x(h.base)} y1={PT} y2={PT + ih} stroke={EJE} strokeDasharray="3 3" />
              <line x1={PL} x2={PL + iw} y1={y(h.variacion)} y2={y(h.variacion)} stroke={EJE} strokeDasharray="3 3" />
            </>
          )}
          {puntos.map((p) => (
            <g key={p.id} className="cursor-pointer" onClick={() => onPunto(p.id)} onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover(null)}
              role="button" tabIndex={0} aria-label={`${p.nombre}, línea base ${Math.round(p.base)} %, variación ${Math.round(p.variacion)} %`}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onPunto(p.id); }}>
              <circle cx={x(p.base)} cy={y(p.variacion)} r={16} fill="transparent" />
              <circle cx={x(p.base)} cy={y(p.variacion)} r={hover === p.id ? 7 : 5.5} fill={col[p.estado]} stroke="var(--card)" strokeWidth={1.5} />
              {(p.estado !== "normal" || hover === p.id) && <text x={x(p.base) + 9} y={y(p.variacion) - 7} fontSize={11} fontWeight={600} fill="var(--foreground)">{p.nombre}</text>}
            </g>
          ))}
        </svg>
      )}
      {h && (
        <Tooltip x={x(h.base)} y={y(h.variacion)} ancho={W}>
          <div className="font-semibold">{h.nombre} · {h.id}</div>
          <div className="tabular-nums">Línea base: {Math.round(h.base)} %</div>
          <div className="tabular-nums">Últimas 3: {h.variacion > 0 ? "+" : ""}{Math.round(h.variacion)} %</div>
        </Tooltip>
      )}
    </div>
  );
}

/** Barras de ingesta media por tipo de comida frente a la línea base. */
export function BarrasComida({ registros, base }: { registros: Registro[]; base: number | null }) {
  const filas = COMIDAS.map((c) => {
    const v = registros.filter((r) => r.comida === c && !r.compartida).map((r) => r.porcentaje_final);
    return { c, m: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
  });
  return (
    <div className="space-y-2.5">
      {filas.map(({ c, m }) => (
        <div key={c} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm">
          <span className="text-muted-foreground">{NOMBRE_COMIDA[c]}</span>
          <div className="relative h-2.5 rounded-full bg-muted">
            {m != null && <div className="revelar-x h-full rounded-full bg-primary" style={{ width: `${m}%` }} />}
            {base != null && <div className="absolute -top-1 -bottom-1 w-0.5 rounded bg-foreground/70" style={{ left: `${base}%` }} title={`Línea base ${Math.round(base)} %`} />}
          </div>
          <span className="text-right font-semibold tabular-nums">{m == null ? "—" : `${Math.round(m)} %`}</span>
        </div>
      ))}
      {base != null && <p className="text-xs text-muted-foreground">La marca vertical es su línea base ({Math.round(base)} %).</p>}
    </div>
  );
}

/** Barras horizontales simples para indicadores de Datos. */
export function BarrasSerie({ serie, alto = 120, formato = (v: number) => `${Math.round(v)}` }: { serie: { etiqueta: string; v: number | null }[]; alto?: number; formato?: (v: number) => string }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...serie.map((s) => s.v ?? 0));
  const PR = 36, PB = 20, iw = Math.max(10, W - PR), ih = alto - PB - 6;
  const bw = iw / Math.max(1, serie.length);
  return (
    <div ref={ref} className="relative">
      {W > 0 && (
        <svg width={W} height={alto} className="block" role="img" aria-label="Serie diaria">
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={0} x2={iw} y1={6 + ih - f * ih} y2={6 + ih - f * ih} stroke={GRID} />
              <text x={iw + 6} y={6 + ih - f * ih + 4} fontSize={11} fill={EJE} className="tabular-nums">{formato(max * f)}</text>
            </g>
          ))}
          {serie.map((s, i) => (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={i * bw} y={0} width={bw} height={alto} fill="transparent" />
              {s.v != null && <rect x={i * bw + bw * 0.2} width={bw * 0.6} y={6 + ih - (s.v / max) * ih} height={(s.v / max) * ih} rx={2} fill="var(--primary)" opacity={hover === i ? 1 : 0.75} />}
              {(serie.length <= 10 || i % Math.ceil(serie.length / 8) === 0) && <text x={i * bw + bw / 2} y={alto - 4} fontSize={10} textAnchor="middle" fill={EJE} className="capitalize">{s.etiqueta}</text>}
            </g>
          ))}
        </svg>
      )}
      {hover != null && serie[hover] && (
        <Tooltip x={hover * bw + bw / 2} y={20} ancho={W}>
          <div className="font-semibold capitalize">{serie[hover]!.etiqueta}</div>
          <div className="tabular-nums">{serie[hover]!.v == null ? "Sin datos" : formato(serie[hover]!.v!)}</div>
        </Tooltip>
      )}
    </div>
  );
}
