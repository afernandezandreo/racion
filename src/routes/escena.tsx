import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Bell, ArrowDown, Phone, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { EscenaLogo, fuentesEscena } from "@/components/racion/EscenaMarca";
import { useFichas, hoy, sumarDias, useInvalidar } from "@/lib/datos";
import { ETIQUETA_ESTADO } from "@/lib/estado";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/escena")({
  head: () => ({
    links: fuentesEscena,
    meta: [
      { title: "Escena — Ración" },
      { name: "description", content: "Demostración guiada de Ración: de la bandeja al aviso en segundos." },
      { property: "og:title", content: "Escena — Ración" },
      { property: "og:description", content: "Demostración guiada de Ración para pantalla proyectada." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Escena,
});

type Fase = "reposo" | "foto" | "confirmado" | "medico";

const DOCS = [
  {
    titulo: "Resumen para el médico (SBAR)",
    lineas: [
      "Situación: ingesta en caída desde hace 48 h.",
      "Antecedentes: 87 años, dieta triturada, línea base 82 %.",
      "Valoración: últimas 3 comidas 42 %, bebida 50 %, más confusión.",
      "Recomendación: valorar hoy; descartar infección o deshidratación.",
    ],
  },
  {
    titulo: "Informe semanal para la familia",
    lineas: ["Esta semana Carmen ha comido menos de lo habitual. El equipo de enfermería ya lo está valorando."],
  },
  {
    titulo: "Registro para inspección",
    lineas: ["Exportable · CSV · JSON"],
    tabla: true,
  },
];

/** Gráfica sencilla de 8 días con banda de línea base, legible a 6 metros. */
function GraficaEscena({ medias, base, cena }: { medias: (number | null)[]; base: number; cena: boolean }) {
  const W = 840, H = 380, PAD = 48;
  const pts = medias.map((v, i) => v == null ? null : { x: PAD + (i * (W - 2 * PAD)) / 7, y: H - PAD - (v / 100) * (H - 2 * PAD) });
  const dibujados = pts.filter((p): p is { x: number; y: number } => p != null);
  const yBase = H - PAD - (base / 100) * (H - 2 * PAD);
  const path = dibujados.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
  const ultimo = dibujados.at(-1);
  const xCena = W - PAD;
  const yCenaReal = H - PAD - (40 / 100) * (H - 2 * PAD);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[380px] w-full shrink-0" role="img" aria-label="Ingesta de los últimos días frente a su línea base, eje de 0 a 100 por ciento">
      {[0, 50, 100].map((valor) => {
        const y = H - PAD - (valor / 100) * (H - 2 * PAD);
        return <g key={valor}>
          <line x1={PAD} x2={W - PAD} y1={y} y2={y} stroke={valor === 50 ? "var(--alert)" : "var(--border)"} strokeOpacity={valor === 50 ? 0.45 : 1} strokeDasharray={valor === 50 ? "8 8" : undefined} />
          <text x={PAD - 10} y={y + 6} textAnchor="end" fontSize={18} fill="var(--muted-foreground)">{valor}</text>
        </g>;
      })}
      <text x={PAD - 10} y={22} textAnchor="end" fontSize={18} fill="var(--muted-foreground)">%</text>
      <rect x={PAD} y={yBase - 10} width={W - 2 * PAD} height={20} fill="var(--accent)" rx={6} />
      <line x1={PAD} x2={W - PAD} y1={yBase} y2={yBase} stroke="var(--primary)" strokeDasharray="6 6" strokeWidth={2} />
      <text x={W - PAD} y={yBase - 16} textAnchor="end" fontSize={20} fill="var(--muted-foreground)">Línea base personal: {base} %</text>
      {path && <path d={path} fill="none" stroke="var(--primary)" strokeWidth={3} strokeLinejoin="round" />}
      {dibujados.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5} fill="var(--primary)" />)}
      {cena && ultimo && (
        <>
          <line x1={ultimo.x} y1={ultimo.y} x2={xCena} y2={yCenaReal} stroke="var(--alert)" strokeWidth={4} className="escena-caida" />
          <circle cx={xCena} cy={yCenaReal} r={9} fill="var(--alert)" className="pop" />
          <text x={xCena} y={yCenaReal + 30} textAnchor="end" fontSize={22} fontWeight={700} fill="var(--alert)">40 %</text>
        </>
      )}
    </svg>
  );
}

const COMIDA_MEDICO = [83, 82, 84, 81, 78, 62, 42];
const BEBIDA_MEDICO = [72, 71, 73, 70, 68, 60, 50];

function MiniGrafica({ valores, alerta = false, bebida = false }: { valores: number[]; alerta?: boolean; bebida?: boolean }) {
  const puntos = valores.map((v, i) => `${8 + i * 164 / (valores.length - 1)},${70 - v * 0.6}`).join(" ");
  return <svg viewBox="0 0 180 80" className="h-16 w-36 shrink-0" aria-hidden>
    <line x1={8} x2={172} y1={70} y2={70} stroke="var(--border)" />
    <polyline points={puntos} fill="none" stroke={bebida ? "var(--escena-bebida)" : "var(--primary)"} strokeDasharray={bebida ? "7 5" : undefined} strokeWidth={3} strokeLinejoin="round" />
    {alerta && valores.map((v, i) => i >= valores.length - 2 ? <circle key={i} cx={8 + i * 164 / (valores.length - 1)} cy={70 - v * 0.6} r={3.5} fill="var(--alert)" /> : null)}
  </svg>;
}

function InformeMedico() {
  const W = 1760, H = 320, L = 66, R = 30, T = 30, B = 46;
  const x = (i: number) => L + i * (W - L - R) / (COMIDA_MEDICO.length - 1);
  const y = (v: number) => H - B - v * (H - T - B) / 100;
  const series = [{ nombre: "Comida", datos: COMIDA_MEDICO, color: "var(--primary)", dash: undefined }, { nombre: "Bebida", datos: BEBIDA_MEDICO, color: "var(--escena-bebida)", dash: "10 6" }];
  const sbar = (DOCS[0]?.lineas ?? []).map((linea) => {
    const separador = linea.indexOf(":");
    const texto = linea.slice(separador + 2);
    return { titulo: linea.slice(0, separador), texto: texto.charAt(0).toUpperCase() + texto.slice(1) };
  });
  return <div className="escena-marca toast-entrada flex min-h-screen flex-col gap-5 bg-background p-9 text-foreground" aria-label="Informe para el médico">
    <header className="flex items-start justify-between gap-8 border-b-2 border-primary pb-5">
      <div>
        <EscenaLogo />
        <h1 className="text-4xl font-bold">Informe para el médico · Carmen G., 87 años</h1>
        <p className="escena-meta mt-3 text-2xl text-muted-foreground">Hab. 12 · R-09 · Residencia demo · hoy 20:41</p>
      </div>
      <div className="shrink-0 text-right">
        <span className="inline-block rounded-lg border-2 border-alert bg-alert-soft px-6 py-3 text-2xl font-bold text-alert">Caída de ingesta</span>
        <p className="mt-2 text-xl font-semibold text-alert">Prioridad: valorar hoy</p>
      </div>
    </header>

    <section aria-label="Indicadores clínicos" className="grid grid-cols-4 divide-x border-b pb-5">
      <div className="pr-6">
        <h2 className="text-2xl font-semibold">Comida</h2>
        <div className="mt-2 flex items-center justify-between"><span className="flex items-center gap-3 text-6xl font-bold tabular-nums text-alert">42 % <ArrowDown className="size-9" aria-hidden /></span><MiniGrafica valores={COMIDA_MEDICO} alerta /></div>
        <p className="mt-2 text-xl text-muted-foreground">Media últimas 3 · habitual 82 %</p>
      </div>
      <div className="px-6">
        <h2 className="text-2xl font-semibold">Bebida</h2>
        <div className="mt-2 flex items-center justify-between"><span className="text-6xl font-bold tabular-nums text-alert">50 %</span><MiniGrafica valores={BEBIDA_MEDICO} alerta bebida /></div>
        <p className="mt-2 text-xl text-muted-foreground">Frente a su 70 % habitual</p>
      </div>
      <div className="px-6">
        <h2 className="text-2xl font-semibold">Señales</h2>
        <div className="mt-2 flex items-center justify-between gap-2"><p className="text-3xl font-bold leading-tight text-warn-ink">Más confundida<br />desde ayer</p><MiniGrafica valores={[10, 10, 10, 10, 15, 70, 70]} alerta /></div>
      </div>
      <div className="pl-6">
        <h2 className="text-2xl font-semibold">Peso</h2>
        <div className="mt-2 flex items-center justify-between"><p className="text-3xl font-bold leading-tight">Estable<br /><span className="tabular-nums">58,2 kg</span></p><MiniGrafica valores={[58, 58, 59, 58, 58, 58, 58]} /></div>
      </div>
    </section>

    <section aria-label="Evolución de comida y bebida en siete días">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Evolución · últimos 7 días</h2>
        <div className="flex gap-6 text-xl"><span className="font-semibold text-primary">━ Comida</span><span className="font-semibold text-escena-bebida">┄ Bebida</span></div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[320px] w-full" role="img" aria-label="Comida y bebida durante siete días, línea base 82 por ciento y dos últimos registros destacados en rojo">
        {[0, 50, 100].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v === 50 ? "var(--alert)" : "var(--border)"} strokeOpacity={v === 50 ? 0.35 : 1} strokeDasharray={v === 50 ? "8 8" : undefined} /><text x={L - 12} y={y(v) + 6} textAnchor="end" fontSize={20} fill="var(--muted-foreground)">{v} %</text></g>)}
        <rect x={L} y={y(82) - 9} width={W - L - R} height={18} fill="var(--accent)" />
        <line x1={L} x2={W - R} y1={y(82)} y2={y(82)} stroke="var(--primary)" strokeDasharray="6 6" strokeOpacity={0.5} />
        <text x={W - R} y={y(82) - 16} textAnchor="end" fontSize={20} fill="var(--muted-foreground)">Línea base comida · 82 %</text>
        {series.map((s) => <g key={s.nombre}>
          <polyline points={s.datos.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth={4} strokeDasharray={s.dash} strokeLinejoin="round" />
          {s.datos.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i >= s.datos.length - 2 ? 7 : 4} fill={i >= s.datos.length - 2 ? "var(--alert)" : s.color} />)}
        </g>)}
        {["Hace 6 días", "Hace 5 días", "Hace 4 días", "Hace 3 días", "Hace 2 días", "Ayer", "Hoy"].map((dia, i) => <text key={dia} x={L + i * (W - L - R) / 6} y={H - 10} textAnchor={i === 0 ? "start" : i === 6 ? "end" : "middle"} fontSize={20} fill="var(--muted-foreground)">{dia}</text>)}
      </svg>
    </section>

    <section aria-label="Resumen SBAR" className="grid grid-cols-4 gap-8 border-y py-5">
      {sbar.map((s, i) => <div key={s.titulo}>
        <h2 className="mb-3 flex items-center gap-3 text-2xl font-bold"><span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-primary">{"SBAR"[i]}</span>{s.titulo}</h2>
        <p className="text-2xl leading-snug">{s.texto}</p>
      </div>)}
    </section>

    <footer className="mt-auto flex items-end justify-between gap-8 pt-2">
      <div className="escena-meta text-lg leading-relaxed text-muted-foreground"><p>Generado por Ración a partir de 4 registros de hoy</p><p>Fuente de los umbrales: Ikuta y Fukui 2024; RESTORE2 (NHS)</p></div>
      <div className="flex shrink-0 gap-4" aria-label="Acciones ilustrativas">
        <Button asChild variant="outline" className="pointer-events-none h-14 px-6 text-xl"><span><Phone aria-hidden /> Llamar a la residencia</span></Button>
        <Button asChild className="pointer-events-none h-14 bg-escena-bebida px-6 text-xl"><span><Check aria-hidden /> Marcar como valorado</span></Button>
      </div>
    </footer>
  </div>;
}

function Escena() {
  const [fase, setFase] = useState<Fase>("reposo");
  const [foto, setFoto] = useState<string | null>(null);
  const [leida, setLeida] = useState(false);
  const [docs, setDocs] = useState(0);
  const [aviso, setAviso] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const { fichas } = useFichas();
  const invalidar = useInvalidar();
  const carmen = fichas.find((f) => f.id === "R-09");

  const h = hoy();
  const dias = Array.from({ length: 8 }, (_, i) => sumarDias(h, i - 7));
  const medias = dias.map((d) => {
    const v = (carmen?.registros ?? []).filter((r) => r.fecha === d && !r.compartida);
    return v.length ? v.reduce((a, r) => a + r.porcentaje_final, 0) / v.length : null;
  });
  const base = Math.round(carmen?.resultado.lineaBase ?? 82);

  function limpiarTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }
  function despues(ms: number, f: () => void) {
    timers.current.push(setTimeout(f, ms));
  }

  function onFoto(imagen: string) {
    limpiarTimers();
    setFoto(imagen);
    setFase("foto");
    setLeida(false);
    setDocs(0);
    setAviso(false);
    despues(1500, () => setLeida(true));
  }

  function onConfirmar() {
    limpiarTimers();
    setFase("confirmado");
    setLeida(true);
    setAviso(true);
    invalidar();
    despues(1000, () => setDocs(1));
    despues(1600, () => setDocs(2));
    despues(2200, () => setDocs(3));
  }

  async function reiniciar() {
    limpiarTimers();
    setFase("reposo");
    setFoto(null);
    setLeida(false);
    setDocs(0);
    setAviso(false);
    await supabase.rpc("reset_demo");
    await invalidar();
  }

  async function planB() {
    if (fase === "reposo") {
      const blob = await (await fetch("/bandeja-ejemplo.jpg")).blob();
      const url = await new Promise<string>((ok) => {
        const r = new FileReader();
        r.onload = () => ok(String(r.result));
        r.readAsDataURL(blob);
      });
      onFoto(url);
    } else if (fase === "foto") {
      onConfirmar();
    } else if (fase === "confirmado") {
      setFase("medico");
    }
  }

  useEffect(() => {
    const ch = supabase.channel("escena");
    ch.on("broadcast", { event: "foto" }, (e) => {
      const imagen = (e["payload"] as { imagen?: string }).imagen;
      if (imagen) onFoto(imagen);
    });
    ch.on("broadcast", { event: "confirmar" }, () => onConfirmar());
    ch.on("broadcast", { event: "medico" }, () => setFase("medico"));
    ch.subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === " ") { e.preventDefault(); planB(); }
      else if (e.key === "r" || e.key === "R") reiniciar();
      else if (e.key === "f" || e.key === "F") {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => {});
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase]);

  const estadoReal = carmen?.resultado.estado;
  const estadoVisible = fase === "confirmado" ? "alerta" : (estadoReal ?? "vigilar");

  if (fase === "medico") return <InformeMedico />;

  return (
    <div className="escena-marca flex min-h-screen flex-col bg-background p-6 text-foreground">
      <header className="relative flex h-12 shrink-0 items-center justify-between">
        <EscenaLogo />
        <span className="text-sm text-muted-foreground">Demostración</span>
      {aviso && (
        <div role="alert" className="banda-entrada absolute left-1/2 top-0 z-10 flex h-12 -translate-x-1/2 items-center gap-3 rounded-lg border-2 border-alert bg-alert-soft px-6 shadow-lg">
          <Bell className="size-7 text-alert" aria-hidden />
          <span className="text-2xl font-bold text-alert">Aviso a enfermería · Carmen G. · hace 1 s</span>
        </div>
      )}
      </header>

      <main className="mt-4 grid flex-1 grid-cols-2 gap-10">
        <section className="flex items-center justify-center">
          {foto ? (
            <div className="relative w-full overflow-hidden rounded-3xl bg-muted shadow-lg">
              <img src={foto} alt="Bandeja de la cena" className="max-h-[70vh] w-full object-cover" />
              {!leida && (
                <>
                  <div className="escaneo" aria-hidden />
                  <span className="absolute left-1/4 top-1/3 h-1/3 w-1/2 rounded-2xl border-4 border-primary" aria-hidden />
                  <span className="absolute bottom-1/4 right-1/5 size-1/5 rounded-full border-4 border-primary" aria-hidden />
                  <span className="absolute inset-x-0 bottom-6 text-center text-2xl font-bold text-primary">Lectura…</span>
                </>
              )}
              {leida && (
                <div className="aparecer absolute inset-x-0 bottom-0 flex justify-center gap-10 bg-card/90 p-6 backdrop-blur">
                  <div className="text-center"><div className="text-7xl font-bold tabular-nums">40 %</div><div className="text-xl text-muted-foreground">Comida</div></div>
                  <div className="text-center text-escena-bebida"><div className="text-7xl font-bold tabular-nums">50 %</div><div className="text-xl">Bebida</div></div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-8 text-center">
              <svg viewBox="0 0 200 140" className="w-72 text-muted-foreground" aria-hidden>
                <ellipse cx="100" cy="70" rx="90" ry="55" fill="none" stroke="currentColor" strokeWidth="3" />
                <ellipse cx="100" cy="70" rx="60" ry="36" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="8 8" />
              </svg>
              <p className="escena-titular flex items-center gap-3 text-4xl font-bold">
                Esperando la bandeja de la cena…
                <span className="latido inline-block size-4 rounded-full bg-primary" aria-hidden />
              </p>
            </div>
          )}
        </section>

        <section className="panel flex flex-col gap-2 p-4">
          <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl font-bold">Carmen G.</h1>
            </div>
            <span className={cn(
              "shrink-0 rounded-full border-2 px-5 py-2 text-xl font-bold transition-colors duration-500",
              estadoVisible === "alerta" ? "border-alert bg-alert-soft text-alert" : estadoVisible === "vigilar" ? "border-warn bg-warn-soft text-warn-ink" : "border-ok bg-ok-soft text-ok-ink",
            )}>
              {ETIQUETA_ESTADO[estadoVisible]}
            </span>
          </div>
          <p className="mt-2 text-xl text-muted-foreground">87 años · Habitación 12 · Dieta triturada · R-09</p>
          </div>
          <GraficaEscena medias={medias} base={base} cena={fase === "confirmado"} />
          {fase !== "confirmado" && (
            <div className="mt-auto grid gap-4 border-t py-8 text-3xl font-semibold tabular-nums">
              <p>Última comida: <strong>40 % (merienda)</strong></p>
              <p>Media de sus últimas 3: <strong>55 %</strong></p>
            </div>
          )}
          {fase === "confirmado" && (
            <p className="aparecer text-xl font-semibold leading-snug">
              Come y bebe menos, y está más confundida desde ayer. 42 % frente a su 82 % habitual.
            </p>
          )}
          {fase === "confirmado" && <div className="grid grid-cols-2 items-start gap-2">
            {DOCS.slice(0, docs).map((d, i) => (
              <article key={d.titulo}
                className={cn("banda-entrada rounded-lg border bg-card p-3 shadow-lg", i === 0 && "col-span-2")}>
                <h2 className={cn("font-bold", i === 0 ? "text-xl" : "text-lg")}>{d.titulo}</h2>
                {d.lineas.map((l) => <p key={l} className={cn("mt-0.5 leading-snug", i === 0 ? "text-lg" : "text-sm")}>{l}</p>)}
                {d.tabla && (
                  <table className="mt-2 w-full text-left text-sm">
                    <thead><tr className="text-muted-foreground"><th>Fecha</th><th>Comida</th><th>Bebida</th><th>Señal</th><th>Registró</th></tr></thead>
                    <tbody><tr><td>{h}</td><td>40 %</td><td>50 %</td><td>Más confundida</td><td>Auxiliar</td></tr></tbody>
                  </table>
                )}
              </article>
            ))}
          </div>}
        </section>
      </main>

      {fase === "confirmado" && docs >= 3 && (
        <p className="aparecer mt-3 text-center text-2xl font-semibold text-muted-foreground">
          De la bandeja al aviso: 3 segundos. Sin teclear nada.
        </p>
      )}
      <Button variant="ghost" aria-label="Reiniciar la escena" onClick={reiniciar}
        className="fixed bottom-3 right-3 size-10 rounded-full opacity-10 transition-opacity hover:opacity-60 focus:opacity-60" />
    </div>
  );
}
