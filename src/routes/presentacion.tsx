import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Bell, Camera, FileText } from "lucide-react";
import { AcercaDatos } from "@/components/racion/AcercaDatos";

export const Route = createFileRoute("/presentacion")({
  head: () => ({
    meta: [
      { title: "Ración — Cada bandeja, una señal de salud" },
      { name: "description", content: "Ración avisa a enfermería cuando un mayor empieza a comer menos de lo normal en él, para actuar antes de que acabe en urgencias." },
      { property: "og:title", content: "Ración — Cada bandeja, una señal de salud" },
      { property: "og:description", content: "Una foto de cada bandeja convierte la ingesta de los mayores en una señal temprana para enfermería." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Presentacion,
});

const CIFRAS = [
  { valor: "45 %", texto: "de los residentes ingresó en el hospital al menos una vez en el último año.", fuente: "Fundación IDIS, 2025" },
  { valor: "5.810 €", texto: "cuesta de media un ingreso en un hospital público.", fuente: "Ministerio de Sanidad, 2023" },
  { valor: "× 3", texto: "riesgo de muerte cuando lo que come un residente cae un 20 % frente a sí mismo.", fuente: "Ikuta y Fukui, Archives of Gerontology and Geriatrics Plus (2024), 814 residentes" },
];

const PASOS = [
  { icono: Camera, titulo: "Captura", texto: "La auxiliar fotografía la bandeja y confirma lo que propone la IA." },
  { icono: Bell, titulo: "Señal", texto: "Ración calcula la línea base de cada residente y avisa cuando cae." },
  { icono: FileText, titulo: "Resumen", texto: "El médico tiene el resumen de cada residente en 30 segundos." },
];

function Presentacion() {
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(`${window.location.origin}/auxiliar`), []);
  return (
    <div className="space-y-8">
      <section className="banda-firma p-6 sm:p-10" style={{ backgroundImage: "linear-gradient(90deg, rgb(15 22 34 / 0.6), rgb(15 22 34 / 0.2)), var(--grad-firma)" }}>
        <h1 className="text-4xl font-bold tracking-[-0.035em] text-white sm:text-5xl">Las primeras señales, antes del hospital.</h1>
        <p className="mt-3 text-lg text-primary-foreground">Cada bandeja, una señal de salud.</p>
        <p className="mt-3 max-w-2xl text-lg text-white">Ración avisa a enfermería cuando un mayor empieza a comer menos de lo normal en él, para actuar antes de que acabe en urgencias.</p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {CIFRAS.map((c) => (
          <div key={c.valor} className="panel p-5">
            <div className="text-5xl font-semibold tracking-[-0.04em] tabular-nums">{c.valor}</div>
            <p className="mt-2 text-lg">{c.texto}</p>
            <p className="mt-2 text-sm text-muted-foreground">Fuente: {c.fuente}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold tracking-[-0.025em]">Cómo funciona</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="panel p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-full bg-accent text-primary"><p.icono className="size-6" aria-hidden /></span>
                <span className="text-lg font-semibold">{i + 1}. {p.titulo}</span>
              </div>
              <p className="mt-3">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel flex flex-col items-center gap-6 p-6 sm:flex-row sm:justify-between">
        <Link to="/" className="btn btn-primary btn-xl sm:w-auto">Ver la demo</Link>
        <div className="flex items-center gap-4">
          <div className="rounded-lg bg-white p-2">{url && <QRCodeSVG value={url} size={128} aria-label="Código QR para abrir Auxiliar" />}</div>
          <p className="max-w-[12rem] font-bold">Abre Auxiliar en tu móvil</p>
        </div>
      </section>

      <p className="flex flex-wrap items-center gap-x-3 text-muted-foreground">
        Datos de la demo simulados y calibrados con estudios publicados
        <AcercaDatos />
      </p>
    </div>
  );
}
