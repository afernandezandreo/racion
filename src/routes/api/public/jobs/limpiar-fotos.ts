import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Borra cada día las fotos de más de 30 días y sus referencias.
export const Route = createFileRoute("/api/public/jobs/limpiar-fotos")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const limite = Date.now() - 30 * 864e5;
        let borradas = 0;
        for (const carpeta of ["registros", "referencias", "mediciones", "evento"]) {
          const { data } = await supabaseAdmin.storage.from("fotos").list(carpeta, { limit: 1000 });
          const viejas = (data ?? []).filter((o) => o.created_at && new Date(o.created_at).getTime() < limite).map((o) => `${carpeta}/${o.name}`);
          if (!viejas.length) continue;
          await supabaseAdmin.storage.from("fotos").remove(viejas);
          await supabaseAdmin.from("registros").update({ foto_url: null }).in("foto_url", viejas);
          await supabaseAdmin.from("menus").update({ foto_url: null }).in("foto_url", viejas);
          await supabaseAdmin.from("mediciones").update({ foto_url: null }).in("foto_url", viejas);
          await supabaseAdmin.from("bandejas_evento").update({ foto_url: null }).in("foto_url", viejas);
          borradas += viejas.length;
        }
        return Response.json({ ok: true, borradas });
      },
    },
  },
});
