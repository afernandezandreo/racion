import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { comprimirImagen, hoy } from "@/lib/datos";
import { guardarDemo } from "@/lib/demo-write";
import { EscenaLogo, fuentesEscena } from "@/components/racion/EscenaMarca";

export const Route = createFileRoute("/escena_/movil")({
  head: () => ({
    links: fuentesEscena,
    meta: [
      { title: "Escena · Móvil — Ración" },
      { name: "description", content: "Mando del móvil para la demostración guiada de Ración." },
      { property: "og:title", content: "Escena · Móvil — Ración" },
      { property: "og:description", content: "Fotografía la bandeja y confirma para la pantalla proyectada." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EscenaMovil,
});

type Fase = "inicio" | "leyendo" | "propuesta" | "enviado";

function EscenaMovil() {
  const input = useRef<HTMLInputElement>(null);
  const canal = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [fase, setFase] = useState<Fase>("inicio");
  const [foto, setFoto] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const ch = supabase.channel("escena");
    ch.subscribe();
    canal.current = ch;
    return () => { supabase.removeChannel(ch); };
  }, []);

  function emitir(evento: string, payload: Record<string, unknown> = {}) {
    canal.current?.send({ type: "broadcast", event: evento, payload });
  }

  async function onFoto(file: Blob) {
    setError("");
    try {
      const imagen = await comprimirImagen(file, 640, 0.6);
      setFoto(imagen);
      setFase("leyendo");
      emitir("foto", { imagen });
      setTimeout(() => setFase("propuesta"), 1500);
    } catch {
      setError("No se ha podido abrir la foto. Inténtalo otra vez.");
    }
  }

  async function usarEjemplo() {
    try {
      const blob = await (await fetch("/bandeja-ejemplo.jpg")).blob();
      await onFoto(blob);
    } catch {
      setError("No se ha podido cargar la foto de ejemplo.");
    }
  }

  async function confirmar() {
    // La pantalla avanza aunque el guardado falle: la secuencia no se detiene.
    emitir("confirmar");
    setFase("enviado");
    try {
      const h = hoy();
      const r1 = await guardarDemo("registros", {
        residente_id: "R-09", fecha: h, comida: "cena",
        porcentaje_final: 40, porcentaje_ia: 40, bebida_final: 50, bebida_ia: 50,
        compartida: false, origen: "ia", foto_url: null,
      });
      const r2 = await guardarDemo("senales", { residente_id: "R-09", fecha: h, comida: "cena", lista: ["Más confundido"] });
      if (r1.error || r2.error) setError("La pantalla ha avanzado, pero el registro no se ha guardado.");
    } catch {
      setError("La pantalla ha avanzado, pero el registro no se ha guardado.");
    }
  }

  function nueva() {
    setFoto(null);
    setFase("inicio");
    setError("");
  }

  return (
    <div className="escena-marca escena-movil flex min-h-screen flex-col bg-background p-4 text-foreground">
      <header className="mb-4 flex h-9 shrink-0 items-center"><EscenaLogo /></header>
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFoto(f); e.target.value = ""; }} />

      {fase === "inicio" && (
        <div className="flex flex-1 flex-col justify-center gap-6">
          <h1 className="text-center text-3xl font-bold">Cena · Planta 2</h1>
          <Button className="h-auto min-h-24 whitespace-normal text-2xl" onClick={() => input.current?.click()}>
            <Camera className="size-8" aria-hidden /> Fotografiar bandeja
          </Button>
          <Button variant="link" className="min-h-12" onClick={usarEjemplo}>Usar foto de ejemplo</Button>
        </div>
      )}

      {(fase === "leyendo" || fase === "propuesta") && foto && (
        <div className="flex flex-1 flex-col gap-4">
          <div className="escena-foto relative flex-1 overflow-hidden rounded-2xl border bg-muted">
            <img src={foto} alt="Bandeja fotografiada" className="absolute inset-0 h-full w-full object-cover" />
            {fase === "leyendo" && (
              <>
                <div className="escaneo" aria-hidden />
                <span className="absolute left-1/4 top-1/3 h-1/3 w-1/2 rounded-xl border-4 border-primary" aria-hidden />
                <span className="absolute bottom-1/4 right-1/5 size-1/5 rounded-full border-4 border-primary" aria-hidden />
                <span className="absolute inset-x-0 bottom-4 text-center text-lg font-bold text-primary" aria-live="polite">Lectura…</span>
              </>
            )}
          </div>
          {fase === "propuesta" && (
            <div className="aparecer space-y-4">
              <p className="font-semibold text-primary">Reconocida por la tarjeta: Carmen G. (R-09)</p>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="panel p-4"><div className="text-5xl font-bold tabular-nums">40 %</div><div className="text-muted-foreground">Comida</div></div>
                 <div className="panel p-4 text-escena-bebida"><div className="text-5xl font-bold tabular-nums">50 %</div><div>Bebida</div></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full border-2 border-primary bg-accent px-4 py-2 font-semibold text-primary">Más confundida</span>
              </div>
              <Button className="h-auto min-h-20 w-full bg-escena-bebida text-2xl hover:bg-escena-bebida/90" onClick={confirmar}><Check className="size-7" aria-hidden /> Confirmar</Button>
            </div>
          )}
        </div>
      )}

      {fase === "enviado" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6">
          <span className="pop grid size-24 place-items-center rounded-full bg-ok-soft"><Check className="size-14 text-ok-ink" aria-hidden /></span>
          <p className="text-2xl font-bold text-ok-ink">Enviado a enfermería</p>
          <Button className="h-20 w-full whitespace-normal text-2xl" onClick={() => emitir("medico")}><Send aria-hidden /> Enviar al médico</Button>
           <Button variant="outline" onClick={nueva}><RotateCcw className="size-4" aria-hidden /> Nueva bandeja</Button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 rounded-lg bg-warn-soft p-3 font-semibold">{error}</p>}
    </div>
  );
}
