import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, Check, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

export function menosMovimiento() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Cuenta de 0 (o del valor anterior) hasta `valor` con requestAnimationFrame. */
export function useContar(valor: number, ms = 600) {
  const [v, setV] = useState(0);
  const desde = useRef(0);
  useEffect(() => {
    if (menosMovimiento()) {
      setV(valor);
      desde.current = valor;
      return;
    }
    const ini = desde.current;
    const t0 = performance.now();
    let raf = 0;
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(ini + (valor - ini) * e));
      if (k < 1) raf = requestAnimationFrame(paso);
      else desde.current = valor;
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor, ms]);
  return v;
}

export function Contador({ valor, ms }: { valor: number; ms?: number }) {
  return <>{useContar(valor, ms)}</>;
}

/** Animación FLIP de posición para listas reordenadas (solo transform). */
export function useFlip<T extends HTMLElement>(claves: string[]) {
  const nodos = useRef(new Map<string, T>());
  const prev = useRef(new Map<string, number>());
  const firma = claves.join("|");
  useLayoutEffect(() => {
    const nuevas = new Map<string, number>();
    nodos.current.forEach((el, k) => nuevas.set(k, el.getBoundingClientRect().top));
    if (!menosMovimiento()) {
      nuevas.forEach((top, k) => {
        const antes = prev.current.get(k);
        const el = nodos.current.get(k);
        if (antes == null || !el || antes === top) return;
        el.animate([{ transform: `translateY(${antes - top}px)` }, { transform: "translateY(0)" }], { duration: 450, easing: "cubic-bezier(.2,.8,.2,1)" });
      });
    }
    prev.current = nuevas;
  }, [firma]);
  return (k: string) => (el: T | null) => {
    if (el) nodos.current.set(k, el);
    else nodos.current.delete(k);
  };
}

export function Esqueleto({ className }: { className?: string }) {
  return <div className={cn("esqueleto rounded-lg", className)} aria-hidden />;
}

export function ErrorCarga({ texto = "No se han podido cargar los datos. Revisa la conexión.", onReintentar }: { texto?: string; onReintentar: () => void }) {
  return (
    <div className="panel aparecer flex flex-col items-start gap-3 border-2 border-alert p-5" role="alert">
      <p className="flex items-center gap-2 font-bold text-alert"><AlertCircle className="size-5 shrink-0" aria-hidden />{texto}</p>
      <button className="btn btn-secondary" onClick={onReintentar}><RotateCw className="size-4" aria-hidden /> Reintentar</button>
    </div>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="panel aparecer p-6 text-center">
      <p className="text-lg font-semibold">{titulo}</p>
      {children && <p className="mt-1 text-muted-foreground">{children}</p>}
    </div>
  );
}

/** Muestra esqueleto mientras carga y error con reintento si falla. */
export function Puerta({ cargando, error, reintentar, esqueleto, children }: { cargando: boolean; error: boolean; reintentar: () => void; esqueleto: ReactNode; children: ReactNode }) {
  if (error) return <ErrorCarga onReintentar={reintentar} />;
  if (cargando) return <div aria-busy="true" aria-label="Cargando">{esqueleto}</div>;
  return <>{children}</>;
}

/** Texto que aparece progresivamente, como si se escribiera. */
export function Escribir({ texto }: { texto: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (menosMovimiento()) return setN(texto.length);
    setN(0);
    const paso = Math.max(2, Math.ceil(texto.length / 90));
    const id = setInterval(() => setN((x) => (x >= texto.length ? (clearInterval(id), x) : x + paso)), 16);
    return () => clearInterval(id);
  }, [texto]);
  return (
    <p className="whitespace-pre-wrap" aria-live="polite">
      <span className="sr-only">{texto}</span>
      <span aria-hidden>{texto.slice(0, n)}</span>
    </p>
  );
}

/** Indicador circular con forma de plato que se rellena con el degradado de firma. */
export function PlatoProgreso({ valor, hecho, size = 132 }: { valor: number; hecho?: boolean; size?: number }) {
  const gid = useId().replace(/:/g, "");
  const r = 40;
  const shown = useContar(valor, 700);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id={`pp-${gid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F2A160" />
            <stop offset="0.4" stopColor="#E2725B" />
            <stop offset="1" stopColor="#16264A" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--logo-light)" strokeWidth="14" />
        <circle
          cx="50" cy="50" r={r} fill="none" stroke={`url(#pp-${gid})`} strokeWidth="14" pathLength={100}
          strokeDasharray={`${shown} 100`} transform="rotate(-90 50 50)"
        />
        {hecho && <path className="dibujar-check" d="M34 51 L45 62 L67 39" fill="none" stroke="var(--ok-ink)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />}
      </svg>
      {!hecho && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{shown} %</span>
        </div>
      )}
    </div>
  );
}

export function BotonCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      className="btn btn-secondary mt-3"
      onClick={() => {
        navigator.clipboard.writeText(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 2000);
      }}
    >
      {copiado ? <><Check className="size-4 pop" aria-hidden /> Copiado</> : "Copiar"}
    </button>
  );
}
