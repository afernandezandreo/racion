import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fechaCorta, hoy, resumenEvento, sumarDias, useBandejasEvento, useRegistros, useUmbrales, type Registro } from "@/lib/datos";
import { COMIDAS, calcularEstado, claveOrden } from "@/lib/estado";
import { resumenMedico } from "@/lib/ai/ia.functions";
import { avisoStore } from "@/lib/aviso";
import { presentacionStore } from "@/lib/presentacion";
import { EQUIPO, NOTAS } from "@/lib/pitch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pitch")({
  head: () => ({
    meta: [
      { title: "Pitch — Ración" },
      { name: "description", content: "Presentación de Ración con la demo en directo: cada bandeja, una señal de salud." },
      { property: "og:title", content: "Pitch — Ración" },
      { property: "og:description", content: "Avisamos a enfermería cuando un mayor empieza a comer menos de lo normal en él." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap" }],
  }),
  component: Pitch,
});

const TOTAL = 9;
const OSCURA = [false, true, false, true, false, true, false, true, true];
const CARMEN = "R-09";

/* ---------- Plato: lo que queda es una cuña con el degradado de firma ---------- */
function Plato({ restante, size, sombra = true }: { restante: number; size: number; sombra?: boolean }) {
  const gid = useId().replace(/:/g, "");
  const f = Math.max(0, Math.min(99.9, restante)) / 100;
  const ang = f * 2 * Math.PI;
  const R = 72;
  const ex = 100 + R * Math.sin(ang), ey = 100 - R * Math.cos(ang);
  const cuña = f <= 0 ? "" : `M100,100 L100,${100 - R} A${R},${R} 0 ${f > 0.5 ? 1 : 0} 1 ${ex.toFixed(2)},${ey.toFixed(2)} Z`;
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden className="block" style={sombra ? { filter: "drop-shadow(0 10px 22px rgb(27 23 18 / 0.16))" } : undefined}>
      <defs>
        <linearGradient id={`pl-${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2A160" /><stop offset="0.45" stopColor="#E2725B" /><stop offset="1" stopColor="#16264A" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="94" fill="#FFFFFF" />
      <circle cx="100" cy="100" r={R} fill="#F3EADC" stroke="#E9DDCB" strokeWidth="1.5" />
      {cuña && <path d={cuña} fill={`url(#pl-${gid})`} />}
    </svg>
  );
}

/* ---------- Escalado del lienzo 16:9 ---------- */
function useEscala() {
  const [e, setE] = useState(0);
  useLayoutEffect(() => {
    const f = () => setE(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return e;
}

function useAhora(ms = 1000) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setT(Date.now()), ms); return () => clearInterval(i); }, [ms]);
  return t;
}

const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function Pitch() {
  const escala = useEscala();
  const [n, setN] = useState(1);
  const [paso2, setPaso2] = useState(0);
  const [notas, setNotas] = useState(false);
  const [resumen, setResumen] = useState<{ abierto: boolean; cargando?: boolean; texto?: string; error?: string }>({ abierto: false });
  const qc = useQueryClient();
  const { data: regs } = useRegistros();
  const umbrales = useUmbrales();
  const carmen = (regs ?? []).filter((r) => r.residente_id === CARMEN).sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)));

  useEffect(() => {
    const m = /^#(\d+)$/.exec(window.location.hash);
    if (m) setN(Math.min(TOTAL, Math.max(1, Number(m[1]))));
    const onHash = () => { const k = /^#(\d+)$/.exec(window.location.hash); if (k) setN(Math.min(TOTAL, Math.max(1, Number(k[1])))); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => { history.replaceState(null, "", `#${n}`); }, [n]);

  const siguiente = useCallback(() => {
    if (n === 2 && paso2 === 0) return setPaso2(1);
    setN((x) => Math.min(TOTAL, x + 1));
  }, [n, paso2]);
  const anterior = useCallback(() => {
    if (n === 2 && paso2 === 1) return setPaso2(0);
    setN((x) => { const v = Math.max(1, x - 1); if (v === 2) setPaso2(1); return v; });
  }, [n, paso2]);
  useEffect(() => { if (n !== 2 && n !== 3) setPaso2(0); }, [n]);

  const pedirResumen = useCallback(async () => {
    setResumen({ abierto: true, cargando: true });
    presentacionStore.marcar(`resumen-${CARMEN}`);
    const desde = sumarDias(hoy(), -7);
    const r = calcularEstado(carmen, umbrales);
    const datos = carmen.filter((x) => x.fecha >= desde).map((x) => `${x.fecha} ${x.comida}: ${x.porcentaje_final} %${x.compartida ? " (compartida o caída, no cuenta)" : ""}`).join("\n")
      + (r.lineaBase != null ? `\nLínea base personal: ${Math.round(r.lineaBase)} %. Media de las últimas 3 comidas válidas: ${Math.round(r.ultimas3!)} %.` : "");
    try {
      const res = await resumenMedico({ data: { codigo: CARMEN, datos, tipo: "medico" } });
      setResumen(res.ok ? { abierto: true, texto: res.texto } : { abierto: true, error: res.error });
    } catch {
      setResumen({ abierto: true, error: "No se ha podido generar el resumen." });
    }
  }, [carmen, umbrales]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input,textarea")) return;
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); siguiente(); }
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); anterior(); }
      else if (e.key === "Home") setN(1);
      else if (e.key === "End") setN(TOTAL);
      else if (e.key === "f" || e.key === "F") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
      else if (e.key === "n" || e.key === "N") setNotas((v) => !v);
      else if ((e.key === "r" || e.key === "R") && n === 4) pedirResumen();
      else if (e.key === "Escape") setResumen({ abierto: false });
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [siguiente, anterior, n, pedirResumen]);

  const toque = useRef<{ x: number; y: number } | null>(null);
  async function reiniciar() {
    if (!confirm("¿Reiniciar la demo? Carmen vuelve a quedar sin la cena de hoy.")) return;
    await supabase.rpc("reset_demo");
    avisoStore.set(null);
    presentacionStore.limpiar();
    await qc.invalidateQueries();
  }

  const oscura = OSCURA[n - 1];
  return (
    <div
      className={cn("fixed inset-0 overflow-hidden select-none transition-colors duration-[400ms]", oscura ? "bg-tinta" : "bg-papel")}
      onClick={(e) => { if (!(e.target as HTMLElement).closest("button,a,input,[data-noclick]")) siguiente(); }}
      onTouchStart={(e) => { const t = e.touches[0]; if (t) toque.current = { x: t.clientX, y: t.clientY }; }}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0]; const s = toque.current; toque.current = null;
        if (!t || !s) return;
        const dx = t.clientX - s.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - s.y)) { e.preventDefault(); if (dx < 0) siguiente(); else anterior(); }
      }}
    >
      {escala > 0 && (
        <div className="absolute left-1/2 top-1/2" style={{ width: 1920, height: 1080, marginLeft: -960, marginTop: -540, transform: `scale(${escala})` }}>
          <div className="relative h-full w-full overflow-hidden font-sans" role="region" aria-roledescription="presentación" aria-label={`Diapositiva ${n} de ${TOTAL}`}>
            <Diapo activa={n === 1} oscura={false}><D1 /></Diapo>
            <Diapo activa={n === 2} oscura><D2 carmen={carmen} paso={paso2} /></Diapo>
            <Diapo activa={n === 3} oscura={false}><D3 /></Diapo>
            <Diapo activa={n === 4} oscura><D4 carmen={carmen} activa={n === 4} /></Diapo>
            <Diapo activa={n === 5} oscura={false}><D5 /></Diapo>
            <Diapo activa={n === 6} oscura><D6 activa={n === 6} /></Diapo>
            <Diapo activa={n === 7} oscura={false}><D7 /></Diapo>
            <Diapo activa={n === 8} oscura><D8 /></Diapo>
            <Diapo activa={n === 9} oscura><D9 /></Diapo>
            <PlatoCompartido n={n} carmen={carmen} />
            {resumen.abierto && n === 4 && (
              <div data-noclick className="aparecer absolute right-16 bottom-16 z-20 w-[760px] rounded-[28px] bg-papel p-10 text-papel-ink shadow-[0_30px_80px_rgb(0_0_0/0.45)]">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-[22px] font-semibold uppercase tracking-[0.12em] text-coral">Resumen para el médico · Carmen G. (R-09)</span>
                  <button className="rounded-full px-4 py-2 text-[20px] text-papel-sec hover:bg-black/5" onClick={() => setResumen({ abierto: false })}>Cerrar</button>
                </div>
                {resumen.cargando && <p className="text-[30px] text-papel-sec">Generando con la IA…</p>}
                {resumen.error && <p className="text-[28px] text-rojo">{resumen.error}</p>}
                {resumen.texto && <p className="font-serif text-[34px] leading-[1.3]">{resumen.texto}</p>}
              </div>
            )}
            <div className={cn("pointer-events-none absolute right-10 bottom-8 z-30 text-[20px] tabular-nums", oscura ? "text-tinta-sec" : "text-papel-sec")}>{n} / {TOTAL}</div>
          </div>
        </div>
      )}
      <button
        onClick={reiniciar}
        className={cn("absolute left-3 top-3 z-40 rounded-full px-3 py-1.5 text-xs opacity-30 transition-opacity hover:opacity-100 focus-visible:opacity-100", oscura ? "text-tinta-sec" : "text-papel-sec")}
      >
        Reiniciar demo
      </button>
      {notas && (
        <aside data-noclick className="absolute right-3 top-3 z-40 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-white/10 bg-papel-ink/90 p-4 text-sm text-papel backdrop-blur" aria-label="Notas del presentador">
          <div className="mb-2 font-semibold">Notas · diapositiva {n}</div>
          <p className="whitespace-pre-wrap text-papel/85">{NOTAS[n - 1] || "Sin notas para esta diapositiva."}</p>
          <p className="mt-3 text-xs text-papel/55">N cierra · F pantalla completa{n === 4 ? " · R resumen para el médico" : ""}</p>
        </aside>
      )}
    </div>
  );
}

function Diapo({ activa, oscura, children }: { activa: boolean; oscura: boolean; children: ReactNode }) {
  return (
    <section
      aria-hidden={!activa}
      className={cn("diapo absolute inset-0", oscura ? "bg-tinta text-tinta-ink" : "bg-papel text-papel-ink", activa ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0")}
      style={{ visibility: activa ? "visible" : undefined }}
    >
      {children}
    </section>
  );
}

const Serif = ({ children, className }: { children: ReactNode; className?: string }) => <span className={cn("font-serif font-normal tracking-[-0.01em]", className)}>{children}</span>;
const Pie = ({ children, oscura }: { children: ReactNode; oscura?: boolean }) => <p className={cn("absolute left-[120px] right-[260px] bottom-[52px] text-[20px] leading-snug", oscura ? "text-tinta-sec" : "text-papel-sec")}>{children}</p>;

/** Media por día de los tres últimos días con registros de Carmen. */
function tresDias(carmen: Registro[]) {
  const fechas = [...new Set(carmen.map((r) => r.fecha))].sort().slice(-3);
  return fechas.map((f) => {
    const m = media(carmen.filter((r) => r.fecha === f && !r.compartida).map((r) => r.porcentaje_final));
    return { fecha: f, comido: m == null ? null : Math.round(m) };
  });
}

/* Posiciones del plato compartido: portada → primer plato de la diapositiva 2 */
const P_D2 = [1110, 1400, 1690];
function PlatoCompartido({ n, carmen }: { n: number; carmen: Registro[] }) {
  const d = tresDias(carmen);
  const visible = n === 1 || n === 2;
  const enD2 = n === 2;
  const S = 720;
  const s = enD2 ? 250 / S : 1;
  const cx = enD2 ? P_D2[0]! : 1420, cy = enD2 ? 560 : 540;
  const restante = enD2 ? 100 - (d[0]?.comido ?? 88) : 12;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-[15]"
      style={{
        width: S, height: S, left: 1420 - S / 2, top: 540 - S / 2,
        transform: `translate(${cx - 1420}px, ${cy - 540}px) scale(${s})`,
        opacity: visible ? 1 : 0,
        transition: "transform 0.8s cubic-bezier(.2,.8,.2,1), opacity 0.4s ease",
      }}
    >
      <Plato restante={restante} size={S} />
    </div>
  );
}

/* 1. Portada */
function D1() {
  return (
    <div className="absolute inset-0 px-[120px] py-[110px]">
      <h1><Serif className="block text-[260px] leading-[0.9]">Ración</Serif></h1>
      <p className="mt-8"><Serif className="text-[64px] italic text-coral">Cada bandeja, una señal de salud.</Serif></p>
      <p className="mt-10 max-w-[820px] text-[38px] leading-[1.3]">Avisamos a enfermería cuando un mayor empieza a comer menos de lo normal en él.</p>
      <div className="absolute left-[1420px] top-[930px] -translate-x-1/2 text-[24px] text-papel-sec">12 % por comer</div>
      <p className="absolute left-[120px] bottom-[60px] text-[22px] uppercase tracking-[0.14em] text-papel-sec">Start Camp 2026</p>
    </div>
  );
}

/* 2. Carmen */
function D2({ carmen, paso }: { carmen: Registro[]; paso: number }) {
  const d = tresDias(carmen);
  return (
    <div className="absolute inset-0 px-[120px] py-[130px]">
      <h2><Serif className="block text-[120px] leading-none">Carmen, 87 años.</Serif></h2>
      <p className="mt-12 max-w-[760px] text-[42px] leading-[1.3] text-tinta-ink/90">Hace tres días empezó a dejarse medio plato. Nadie lo apuntó. El viernes ingresó en urgencias.</p>
      <p className="absolute left-[1000px] top-[330px] w-[820px] text-center"><Serif className="text-[48px] italic text-albaricoque">Lo que vuelve en la bandeja</Serif></p>
      {d.map((x, i) => (
        <div key={x.fecha} className="absolute text-center" style={{ left: P_D2[i]! - 125, top: 435, width: 250 }}>
          {i > 0 && <Plato restante={100 - (x.comido ?? 0)} size={250} sombra={false} />}
          {i === 0 && <div style={{ height: 250 }} />}
          <div className="mt-6 text-[26px] capitalize text-tinta-sec">{fechaCorta(x.fecha)}</div>
          <div className="text-[34px] font-semibold tabular-nums">{x.comido == null ? "—" : `${x.comido} % comido`}</div>
        </div>
      ))}
      <p className={cn("absolute left-[120px] bottom-[120px] transition-opacity duration-[400ms]", paso ? "opacity-100" : "opacity-0")}>
        <Serif className="text-[56px] italic">Carmen no existe. En España hay miles como ella.</Serif>
      </p>
    </div>
  );
}

/* 3. Problema */
function D3() {
  return (
    <div className="absolute inset-0 px-[120px] py-[100px]">
      <div className="flex items-end gap-10">
        <Serif className="text-[300px] leading-[0.85] text-rojo">45 %</Serif>
        <p className="mb-8 max-w-[640px] text-[42px] leading-[1.25]">de los residentes ingresó en un hospital el último año.</p>
      </div>
      <div className="mt-14 grid max-w-[1680px] grid-cols-3 gap-14">
        <div><Serif className="text-[110px] leading-none">5.810 €</Serif><p className="mt-3 text-[30px] text-papel-sec">cuesta de media cada ingreso en el hospital público</p></div>
        <div><Serif className="text-[110px] leading-none">× 3</Serif><p className="mt-3 text-[30px] text-papel-sec">riesgo de muerte cuando lo que come un residente cae un 20 % frente a sí mismo</p></div>
        <div><Serif className="text-[110px] leading-none">1 : 109</Serif><p className="mt-3 text-[30px] text-papel-sec">una enfermera por cada 109 residentes: 436 bandejas al día</p></div>
      </div>
      <p className="mt-16 text-[64px] leading-tight"><Serif>La señal existe. </Serif><Serif className="italic text-coral">Pero acaba en la basura.</Serif></p>
      <Pie>Fundación IDIS (2025); Ministerio de Sanidad, RAE CMBD 2023; Ikuta y Fukui, Archives of Gerontology and Geriatrics Plus (2024), 814 residentes; Consejo General de Enfermería (2026).</Pie>
    </div>
  );
}

/* 4. Demo en directo */
function D4({ carmen, activa }: { carmen: Registro[]; activa: boolean }) {
  const h = hoy();
  const ahora = useAhora();
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(`${window.location.origin}/auxiliar?comida=cena`), []);
  const est = calcularEstado(carmen, useUmbrales());
  const desde = sumarDias(h, -3);
  const slots = Array.from({ length: 4 }, (_, d) => sumarDias(desde, d)).flatMap((f) => COMIDAS.map((c) => ({ fecha: f, comida: c })));
  const reg = (f: string, c: string) => carmen.find((r) => r.fecha === f && r.comida === c && !r.compartida);
  const cena = carmen.find((r) => r.fecha === h && r.comida === "cena");
  const W = 1600, H = 500, PL = 20, PR = 90, PT = 30, PB = 70;
  const iw = W - PL - PR, ih = H - PT - PB;
  const x = (i: number) => PL + (i / (slots.length - 1)) * iw;
  const y = (v: number) => PT + ih - (v / 100) * ih;
  const pts = slots.map((s, i) => { const r = reg(s.fecha, s.comida); return r ? { i, v: r.porcentaje_final, cena: r === cena } : null; }).filter((p): p is { i: number; v: number; cena: boolean } => p != null);
  const previos = cena ? pts.filter((p) => !p.cena) : pts;
  const linea = previos.map((p, k) => `${k ? "L" : "M"}${x(p.i)},${y(p.v)}`).join(" ");
  const area = previos.length ? `${linea} L${x(previos[previos.length - 1]!.i)},${PT + ih} L${x(previos[0]!.i)},${PT + ih} Z` : "";
  const ultimoPrevio = previos[previos.length - 1];
  const nuevo = pts.find((p) => p.cena);
  const alerta = est.estado === "alerta";
  const base = est.lineaBase;
  const segs = cena ? Math.max(1, Math.round((ahora - new Date(cena.created_at).getTime()) / 1000)) : 0;
  const hace = segs < 60 ? `hace ${segs} s` : segs < 3600 ? `hace ${Math.round(segs / 60)} min` : "hoy";
  return (
    <div className="absolute inset-0 px-[120px] py-[80px]">
      <div className="flex items-start justify-between">
        <h2><Serif className="text-[88px] leading-none">Ración la compara con ella misma.</Serif></h2>
        <span className="mt-4 inline-flex items-center gap-3 rounded-full border border-white/15 px-5 py-2 text-[20px] uppercase tracking-[0.14em] text-tinta-sec"><span className="size-3 rounded-full bg-coral latido" />En directo · Carmen G. (R-09)</span>
      </div>
      <div className="relative mt-10">
        <svg width={W} height={H} className="block overflow-visible">
          <defs>
            <linearGradient id="d4-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2A160" stopOpacity="0.22" /><stop offset="1" stopColor="#F2A160" stopOpacity="0" /></linearGradient>
          </defs>
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}><line x1={PL} x2={PL + iw} y1={y(v)} y2={y(v)} stroke="#F6F1EA" strokeOpacity={0.08} /><text x={PL + iw + 18} y={y(v) + 7} fontSize={20} fill="#A9B3C4">{v}</text></g>
          ))}
          {Array.from({ length: 4 }, (_, d) => (
            <text key={d} x={x(d * 4 + 1.5)} y={H - 20} fontSize={24} textAnchor="middle" fill="#A9B3C4" className="capitalize">{sumarDias(desde, d) === h ? "Hoy" : fechaCorta(sumarDias(desde, d))}</text>
          ))}
          {base != null && (
            <>
              <rect x={PL} width={iw} y={y(Math.min(100, base + 5))} height={y(base - 5) - y(Math.min(100, base + 5))} fill="#F6F1EA" opacity={0.07} />
              <line x1={PL} x2={PL + iw} y1={y(base)} y2={y(base)} stroke="#F6F1EA" strokeOpacity={0.5} strokeDasharray="6 6" />
              <text x={PL + 8} y={y(base + 5) - 14} fontSize={24} fill="#F6F1EA" fillOpacity={0.8}>Su línea base personal: {Math.round(base)} %</text>
            </>
          )}
          <path d={area} fill="url(#d4-area)" />
          <path d={linea} fill="none" stroke="#F2A160" strokeWidth={3} strokeLinejoin="round" />
          {previos.map((p) => <circle key={p.i} cx={x(p.i)} cy={y(p.v)} r={6} fill="#0F1622" stroke="#F2A160" strokeWidth={3} />)}
          {nuevo && ultimoPrevio && (
            <g key={`n-${cena?.id}`}>
              <path className="dibujar-check" pathLength={1} d={`M${x(ultimoPrevio.i)},${y(ultimoPrevio.v)} L${x(nuevo.i)},${y(nuevo.v)}`} stroke={alerta ? "#C2452F" : "#F2A160"} strokeWidth={4} fill="none" style={{ animationDuration: "0.7s" }} />
              <circle className="pop" style={{ animationDelay: "0.55s" }} cx={x(nuevo.i)} cy={y(nuevo.v)} r={11} fill={alerta ? "#C2452F" : "#F2A160"} stroke="#0F1622" strokeWidth={3} />
              <text className="aparecer" style={{ animationDelay: "0.7s" }} x={x(nuevo.i) - 6} y={y(nuevo.v) + 52} fontSize={30} fontWeight={600} textAnchor="end" fill="#F6F1EA">{nuevo.v} %</text>
            </g>
          )}
          {!cena && (
            <g>
              <circle className="latido" cx={x(slots.length - 1)} cy={y(base ?? 80)} r={16} fill="none" stroke="#F2A160" strokeWidth={3} strokeDasharray="5 5" />
            </g>
          )}
        </svg>
        {!cena && (
          <div className="mt-6 flex h-[140px] items-center gap-6">
            <span className="text-[28px] italic text-albaricoque"><Serif className="text-[34px]">Esperando la foto de la cena…</Serif></span>
            {url && <div className="rounded-xl bg-white p-2.5"><QRCodeSVG value={url} size={120} /></div>}
          </div>
        )}
        {cena && (
          <div key={cena.id} className="aparecer mt-6 flex h-[140px] flex-wrap items-center gap-x-8 gap-y-3" style={{ animationDelay: "0.8s" }}>
            {alerta ? (
              <span className="pulso-rojo rounded-full bg-rojo px-7 py-3 text-[32px] font-semibold text-white">Caída de ingesta</span>
            ) : (
              <span className="rounded-full bg-white/10 px-7 py-3 text-[32px] font-semibold">Cambio en su patrón</span>
            )}
            {est.ultimas3 != null && base != null && <span className="text-[30px] tabular-nums">{Math.round(est.ultimas3)} % frente a su línea base de {Math.round(base)} %</span>}
            <span className="rounded-full border border-white/15 px-5 py-2 text-[22px] text-tinta-sec">Registrado desde el móvil de la auxiliar · {activa ? hace : "hoy"}</span>
          </div>
        )}
      </div>
      <p className="absolute left-[120px] bottom-[80px] text-[30px] text-tinta-sec">Foto y propuesta de la IA en unos segundos → quien retira la bandeja confirma → aviso a enfermería en menos de 1 s → resumen para el médico</p>
    </div>
  );
}

/* 5. Competencia */
function D5() {
  const X0 = 220, Y0 = 250, W = 1480, H = 640;
  const pos = (px: number, py: number) => ({ left: X0 + px * W, top: Y0 + (1 - py) * H });
  const puntos: { t: string; px: number; py: number; grande?: boolean }[] = [
    { t: "Kitro", px: 0.12, py: 0.12 }, { t: "Leanpath", px: 0.22, py: 0.2 },
    { t: "Skeal", px: 0.2, py: 0.5 }, { t: "Meal Vision", px: 0.26, py: 0.82 },
    { t: "Nuvilab", px: 0.5, py: 0.18 }, { t: "Ración", px: 0.86, py: 0.86, grande: true },
  ];
  return (
    <div className="absolute inset-0 px-[120px] py-[80px]">
      <h2 className="max-w-[1680px] text-[72px] leading-[1.05]"><Serif>Ellos miden comida. </Serif><Serif className="italic text-coral">Nosotros, a quien no se la comió.</Serif></h2>
      <div className="absolute border border-papel-ink/15" style={{ left: X0, top: Y0, width: W, height: H }}>
        <div className="absolute inset-y-0 left-1/2 w-px bg-papel-ink/15" /><div className="absolute inset-x-0 top-1/2 h-px bg-papel-ink/15" />
      </div>
      <span className="absolute text-[24px] text-papel-sec" style={{ left: X0, top: Y0 + H + 18 }}>Mide comida</span>
      <span className="absolute text-[24px] text-papel-sec" style={{ left: X0 + W, top: Y0 + H + 18, transform: "translateX(-100%)" }}>Mide a la persona →</span>
      <span className="absolute origin-top-left -rotate-90 text-[24px] text-papel-sec" style={{ left: X0 - 50, top: Y0 + H }}>Hospitales y cocinas</span>
      <span className="absolute origin-top-left -rotate-90 text-[24px] text-papel-sec" style={{ left: X0 - 50, top: Y0 + 160 }}>Residencias →</span>
      {puntos.map((p) => (
        <div key={p.t} className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-3" style={pos(p.px, p.py)}>
          <span className={cn("rounded-full", p.grande ? "size-12 bg-coral shadow-[0_0_0_14px_rgb(226_114_91/0.18)]" : "size-5 bg-papel-ink/70")} />
          <span className={cn(p.grande ? "font-serif text-[64px] text-coral" : "text-[28px]")}>{p.t}</span>
        </div>
      ))}
      <Pie>Posición según lo que cada empresa publica en su web. En residencias españolas no lo hemos encontrado.</Pie>
    </div>
  );
}

/* 6. Negocio */
function D6({ activa }: { activa: boolean }) {
  return (
    <div className="absolute inset-0 px-[120px] py-[100px]">
      <div className="max-w-[860px]">
        <Serif className="block text-[260px] leading-[0.85]">10 €</Serif>
        <p className="mt-6 text-[40px]">al mes por residente. 33 céntimos al día.</p>
        <p className="mt-10 text-[34px] leading-[1.3] text-tinta-ink/90">Un grupo de 100 residentes paga 12.000 € al año y tiene al menos 88 ingresos hospitalarios.</p>
        <p className="mt-6"><Serif className="text-[64px] italic text-albaricoque">Se paga con dos.</Serif></p>
        <p className="mt-6 text-[30px] leading-[1.3] text-tinta-sec">Empezamos por grupos con aseguradora y hospitales propios: pagan los ingresos de sus propios asegurados.</p>
      </div>
      <div key={activa ? "on" : "off"} className="absolute right-[120px] top-[200px] grid grid-cols-11 gap-3">
        {Array.from({ length: 88 }, (_, i) => (
          <span key={i} className={cn("cuadro size-[54px] rounded-[8px]", i < 2 ? "bg-white/12" : "bg-white/12")} style={{ animationDelay: `${i * 18}ms` }}>
            {i < 2 && <span className="aparecer block h-full w-full rounded-[8px] bg-[linear-gradient(135deg,#F2A160,#E2725B_45%,#16264A)] shadow-[0_0_26px_rgb(242_161_96/0.6)]" style={{ animationDelay: `${88 * 18 + 400}ms`, animationDuration: "0.6s" }} />}
          </span>
        ))}
      </div>
      <Pie oscura>Estimación propia: 100 × 0,884 ingresos (IDIS 2025) × 5.810 € (RAE CMBD 2023). Escenario, no resultado: lo mide el piloto.</Pie>
    </div>
  );
}

/* 7. Mercado */
function D7() {
  const R = 300, cx = 1440, cy = 590;
  const aros = [
    { v: 220, t: "220 M€", s: "España, Francia y Alemania", c: "#EADFCF", ly: 330 },
    { v: 40.8, t: "40,8 M€", s: "España", c: "#F2A160", ly: 520 },
    { v: 26.8, t: "26,8 M€", s: "España, sector privado", c: "#E2725B", ly: 680 },
    { v: 2.4, t: "2,4 M€", s: "objetivo a 3 años, 20.000 residentes", c: "#16264A", ly: 840 },
  ];
  const LX = cx - R - 90;
  return (
    <div className="absolute inset-0 px-[120px] py-[90px]">
      <h2 className="text-[92px] leading-none"><Serif>Un mercado contado </Serif><Serif className="italic text-coral">plato a plato.</Serif></h2>
      <svg className="absolute left-0 top-0" width={1920} height={1080} aria-hidden>
        <circle cx={cx} cy={cy} r={R + 16} fill="#FFFFFF" />
        {aros.map((a) => { const r = R * Math.sqrt(a.v / 220); return <circle key={a.t} cx={cx} cy={cy + R - r} r={r} fill={a.c} />; })}
        {aros.map((a) => {
          const r = R * Math.sqrt(a.v / 220);
          const ty = cy + R - 2 * r + Math.min(18, r * 0.5);
          return <polyline key={a.t} points={`${LX + 20},${a.ly - 14} ${cx - 40},${a.ly - 14} ${cx},${ty}`} fill="none" stroke="#1B1712" strokeOpacity={0.35} strokeWidth={1.5} />;
        })}
      </svg>
      {aros.map((a) => (
        <div key={a.t} className="absolute text-right" style={{ right: 1920 - LX, top: a.ly - 50 }}>
          <div className="font-serif text-[52px] leading-none">{a.t}</div>
          <div className="mt-1 text-[22px] text-papel-sec">{a.s}</div>
        </div>
      ))}
      <p className="absolute left-[120px] top-[900px] max-w-[1680px] text-[28px] leading-[1.3]">94 % de margen de contribución estimado (81 % en escenario prudente). Rentables con 477 residentes: unas cinco residencias.</p>
      <Pie>Residentes × 120 € al año. 339.655 en España (EFE, 2026); 65,8 % de centros privados (Imserso); 697.000 en Francia (DREES); 800.000 en Alemania (Destatis).</Pie>
    </div>
  );
}

/* 8. Impacto y equipo */
function D8() {
  const { data } = useBandejasEvento();
  const ev = resumenEvento(data);
  return (
    <div className="absolute inset-0 px-[120px] py-[100px]">
      <h2 className="text-[96px] leading-none"><Serif>Lo que medimos </Serif><Serif className="italic text-albaricoque">no es comida.</Serif></h2>
      <div className="mt-20 grid grid-cols-3 gap-12">
        {["Mayores vigilados", "Días de adelanto", "Ingresos evitados"].map((t, i) => (
          <div key={t} className="border-t border-white/20 pt-6">
            <Serif className="text-[64px] leading-none">{t}</Serif>
            {i === 2 && <div className="mt-3 text-[24px] text-tinta-sec">ODS 3</div>}
          </div>
        ))}
      </div>
      <div className="mt-20 rounded-[28px] border border-white/15 p-10">
        <div className="flex items-center gap-4 text-[22px] uppercase tracking-[0.14em] text-tinta-sec"><span className="size-3 rounded-full bg-coral latido" />En directo</div>
        <p className="mt-4 text-[44px]">Hoy en Start Camp: <span className="font-semibold tabular-nums text-albaricoque">{ev.n}</span> bandejas reales analizadas</p>
        {ev.declaradas >= 5 && ev.dif != null && (
          <p className="mt-3 text-[32px] text-tinta-ink/90">Diferencia media entre la IA y lo que dice cada persona: <span className="tabular-nums">{ev.dif.toLocaleString("es-ES", { maximumFractionDigits: 1 })}</span> puntos</p>
        )}
      </div>
      <div className="absolute left-[120px] bottom-[90px] flex gap-20 text-[28px]">
        {EQUIPO.map((p) => <p key={p.nombre}><span className="font-semibold">{p.nombre}</span><span className="text-tinta-sec"> · {p.rol}</span></p>)}
      </div>
    </div>
  );
}

/* 9. Cierre */
function D9() {
  const pide = ["Un grupo de residencias para un piloto de 3 meses.", "Una presentación a una aseguradora.", "Vuestro voto para llevar Ración al Hult Prize."];
  return (
    <div className="absolute inset-0 px-[120px] py-[100px]">
      <h2><Serif className="text-[100px] leading-none">Os pedimos tres cosas.</Serif></h2>
      <ol className="mt-14 max-w-[1040px] space-y-8">
        {pide.map((t, i) => (
          <li key={t} className="flex items-baseline gap-8 text-[40px] leading-tight"><Serif className="w-12 shrink-0 text-[72px] text-albaricoque">{i + 1}</Serif>{t}</li>
        ))}
      </ol>
      <p className="absolute left-[120px] bottom-[110px] max-w-[1200px] text-[76px] leading-[1.05]"><Serif>Hoy esa bandeja va a la basura. </Serif><Serif className="italic text-albaricoque">Con Ración, avisa.</Serif></p>
      <div className="absolute right-[140px] top-[200px]"><Plato restante={12} size={520} sombra={false} /></div>
    </div>
  );
}
