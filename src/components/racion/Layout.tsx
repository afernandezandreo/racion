import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { construirFichas, useSenales, usePesos, useUmbrales, useInvalidar, useRegistros, useResidentes, useTiempoReal } from "@/lib/datos";
import { presentacionStore } from "@/lib/presentacion";
import { Recorrido } from "./Recorrido";
import { avisoStore } from "@/lib/aviso";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { AcercaDatos } from "./AcercaDatos";
import { PorQueAviso } from "./PorQueAviso";
import { AlertCircle, Projector, RotateCcw } from "lucide-react";

const TABS = [
  { to: "/", label: "Panel clínico" },
  { to: "/auxiliar", label: "Auxiliar" },
  { to: "/familias", label: "Familias" },
  { to: "/informe", label: "Datos" },
] as const;

function useDeteccionAlertas() {
  const { data: res } = useResidentes();
  const { data: regs } = useRegistros();
  const u = useUmbrales();
  const senales = useSenales();
  const pesos = usePesos();
  const previo = useRef<Map<string, string> | null>(null);
  const [aviso, setAviso] = useState(avisoStore.get());
  useEffect(() => avisoStore.subscribe(setAviso), []);
  useEffect(() => {
    if (!res || !regs) return;
    const fichas = construirFichas(res, regs, u, senales.data, pesos.data);
    const ahora = new Map(fichas.map((f) => [f.id, f.resultado.estado]));
    if (previo.current) {
      for (const f of fichas) {
        if (f.resultado.estado === "alerta" && previo.current.get(f.id) !== "alerta") {
          avisoStore.set({ id: f.id, nombre: f.nombre, at: Date.now() });
        }
      }
    }
    previo.current = ahora;
  }, [res, regs, u, senales.data, pesos.data]);
  return { aviso, fichas: res && regs ? construirFichas(res, regs, u, senales.data, pesos.data) : [], regs, u };
}

export function Layout({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  useTiempoReal();
  const { aviso, fichas, regs, u } = useDeteccionAlertas();
  const fichaAviso = aviso ? fichas.find((f) => f.id === aviso.id) : undefined;
  const [presentar, setPresentar] = useState(false);
  useEffect(() => {
    const un = presentacionStore.subscribe(() => setPresentar(presentacionStore.activo()));
    presentacionStore.iniciar();
    return un;
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("presentar", presentar);
    if (!presentar) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") presentacionStore.set(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [presentar]);
  const invalidar = useInvalidar();
  const [reiniciando, setReiniciando] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const [barra, setBarra] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const medir = () => {
      const a = navRef.current?.querySelector<HTMLElement>("[data-activo='true']");
      setBarra(a ? { x: a.offsetLeft + 8, w: a.offsetWidth - 16 } : null);
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [path]);
  const [saliendo, setSaliendo] = useState(false);
  function cerrarAviso() {
    setSaliendo(true);
    setTimeout(() => { avisoStore.set(null); setSaliendo(false); }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200);
  }
  useEffect(() => {
    // El modo oscuro ya no existe: limpia la preferencia antigua.
    localStorage.removeItem("racion-tema");
    document.documentElement.classList.remove("dark");
  }, []);

  async function reiniciar() {
    if (!confirm("¿Reiniciar la demo? Se borran los registros nuevos y se vuelve al estado inicial.")) return;
    setReiniciando(true);
    await supabase.rpc("reset_demo");
    avisoStore.set(null);
    presentacionStore.limpiar();
    await invalidar();
    setReiniciando(false);
  }

  if (path.startsWith("/pitch") || path.startsWith("/escena")) return <>{children}</>;
  return (
    <div className="min-h-screen flex flex-col">
      <header className="print:hidden sticky top-0 z-20 bg-card/90 backdrop-blur-xl">
        <div className="linea-firma"><div className="mx-auto max-w-6xl px-3">
          <div className="flex items-center justify-between py-2">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/" aria-label="Ración, inicio" className="min-h-12 flex items-center"><Logo /></Link>
              <span className="hidden truncate text-sm text-muted-foreground md:inline">Las primeras señales, antes del hospital.</span>
            </div>
            <div className="flex items-center gap-2">
            <button
              className={cn("btn px-3 text-sm", presentar ? "btn-primary" : "btn-secondary")}
              aria-pressed={presentar}
              aria-label="Modo presentación"
              onClick={() => presentacionStore.set(!presentar)}
            >
              <Projector className="size-4" aria-hidden />
              <span className="hidden sm:inline">Presentar</span>
            </button>
            {presentar && (
              <button className="btn btn-secondary px-3 text-sm" onClick={reiniciar} disabled={reiniciando}>
                <RotateCcw className="size-4" aria-hidden />
                <span className="hidden sm:inline">{reiniciando ? "Reiniciando…" : "Reiniciar demo"}</span>
                <span className="sm:hidden">{reiniciando ? "…" : "Reiniciar"}</span>
              </button>
            )}
            </div>
          </div>
          <div className="relative">
          <nav ref={navRef} className="pestanas-fade relative flex overflow-x-auto" aria-label="Secciones">
            {TABS.map((t) => {
              const activo = t.to === "/" ? path === "/" : path.startsWith(t.to);
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  data-activo={activo}
                  className={cn(
                    "flex min-h-12 shrink-0 grow items-center justify-center px-2 text-center text-[0.9rem] font-semibold whitespace-nowrap transition-colors sm:grow-0 sm:px-4 sm:text-[0.95rem]",
                    activo ? "text-primary" : " text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </Link>
              );
            })}
            {barra && <span aria-hidden className="indicador-tab" style={{ transform: `translateX(${barra.x}px) scaleX(${barra.w / 100})` }} />}
          </nav>
          </div>
        </div></div>
        {aviso && (
          <div className="overflow-hidden"><div role="alert" key={aviso.at} className={cn("aviso-alerta banda-entrada", saliendo && "banda-saliendo")}>
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3">
              <Link to="/" className="font-bold text-alert">
                <AlertCircle className="mr-1 inline size-5 align-text-bottom" aria-hidden />Nueva caída de ingesta: {aviso.nombre} ({aviso.id})
              </Link>
              <div className="flex items-center gap-3">
                {fichaAviso && <PorQueAviso f={fichaAviso} u={u} />}
                <button className="btn btn-secondary px-3 text-sm" onClick={cerrarAviso}>
                  Entendido
                </button>
              </div>
            </div>
          </div></div>
        )}
      </header>
      <main key={path} className="aparecer mx-auto w-full max-w-6xl flex-1 px-3 py-5">{children}</main>
      <footer className="print:hidden border-t py-5 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-3">
          <span>Ración · Datos simulados, calibrados con estudios publicados</span>
          <div className="flex flex-wrap items-center gap-4">
            <AcercaDatos />
            <Link to="/cocina" className="flex min-h-12 items-center text-primary">Menús</Link>
            <Link to="/como-decide" className="flex min-h-12 items-center text-primary">Cómo decide Ración</Link>
            <Link to="/presentacion" className="flex min-h-12 items-center text-primary">Presentación</Link>
            <Link to="/medicion" className="flex min-h-12 items-center text-primary">Medición</Link>
            <Link to="/datos-privacidad" className="flex min-h-12 items-center text-primary">Datos y privacidad</Link>
          </div>
        </div>
      </footer>
      {presentar && path !== "/auxiliar" && <Recorrido fichas={fichas} regs={regs} avisoId={aviso?.id} />}
    </div>
  );
}
