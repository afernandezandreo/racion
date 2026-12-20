import { createFileRoute, Link } from "@tanstack/react-router";
import { Titulo } from "@/components/racion/ui";
import { useUmbrales } from "@/lib/datos";
import { criterios } from "@/lib/metodologia";

export const Route = createFileRoute("/como-decide")({
  head: () => ({
    meta: [
      { title: "Cómo decide Ración" },
      { name: "description", content: "Reglas, umbrales y fuentes con los que Ración marca cada comida y emite cada aviso." },
      { property: "og:title", content: "Cómo decide Ración" },
      { property: "og:description", content: "Reglas transparentes: línea base personal, cortes y fuentes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ComoDecide,
});

function ComoDecide() {
  const u = useUmbrales();
  return (
    <div className="space-y-5">
      <Titulo sub="Ración registra y avisa; la valoración clínica es del equipo sanitario.">Cómo decide Ración</Titulo>
      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left">
          <thead className="border-b text-sm text-muted-foreground">
            <tr><th className="p-3">Criterio</th><th className="p-3">Regla</th><th className="p-3">Fuente</th></tr>
          </thead>
          <tbody>
            {criterios(u).map((c) => (
              <tr key={c.titulo} className="border-b align-top last:border-0">
                <td className="p-3 font-semibold">{c.titulo}</td>
                <td className="p-3">{c.regla}</td>
                <td className="p-3 text-muted-foreground">{c.fuente || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Link to="/ajustes-clinicos" className="btn btn-secondary">Ajustes clínicos</Link>
    </div>
  );
}
