import { createServerFn } from "@tanstack/react-start";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const MODELO_VISION = "google/gemini-3.8-flash";
const MODELO_TEXTO = "openai/gpt-6-astra";

async function publicClient() {
  const { createClient } = await import("@supabase/supabase-js");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

const LIMITE_MSG = "Se ha alcanzado el límite de la demo, inténtalo en un minuto";
async function limiteSuperado(): Promise<boolean> {
  try {
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const ahora = Date.now();
    const [min, dia] = await Promise.all([
      sb.from("llamadas_ia").select("id", { count: "exact", head: true }).gte("fecha", new Date(ahora - 60_000).toISOString()),
      sb.from("llamadas_ia").select("id", { count: "exact", head: true }).gte("fecha", new Date(ahora - 86_400_000).toISOString()),
    ]);
    return (min.count ?? 0) >= 20 || (dia.count ?? 0) >= 400;
  } catch (e) {
    console.error("limite", e);
    return false;
  }
}

export interface PropuestaIA {
  limite?: boolean;
  ok: boolean;
  porcentaje: number | null;
  porcentaje_bebida?: number | null;
  codigo_residente?: string | null;
  confianza?: string;
  nota?: string;
  error?: string;
}

export const analizarBandeja = createServerFn({ method: "POST" })
  .inputValidator((d: { imagen: string; menu: string; referencia?: string | null }) => {
    if (!d.imagen?.startsWith("data:image/")) throw new Error("Imagen no válida");
    if (d.imagen.length > 4_000_000) throw new Error("Imagen demasiado grande");
    return { imagen: d.imagen, menu: String(d.menu ?? "").slice(0, 300), referencia: d.referencia ?? null };
  })
  .handler(async ({ data }): Promise<PropuestaIA> => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false, porcentaje: null, error: "IA no configurada" };
    if (await limiteSuperado()) return { ok: false, porcentaje: null, limite: true, error: LIMITE_MSG };
    const { streamText } = await import("ai");
    const { createLovableAiGatewayProvider } = await import("./gateway.server");
    const provider = createLovableAiGatewayProvider(apiKey, undefined, { baseURL: GATEWAY });
    const t0 = Date.now();
    const prompt = `Estima qué porcentaje de la ración servida se ha comido el residente, de 0 a 100, redondeado a múltiplos de 5. Si hay vaso o jarra, estima además el porcentaje de bebida consumida de 0 a 100, múltiplos de 5; si no hay bebida visible devuelve null. Si hay una tarjeta con un código de residente como R-09, léelo; nunca deduzcas identidad por caras ni por otros textos. Sin tarjeta legible devuelve null. Menú servido: ${data.menu || "no indicado"}. Responde solo con JSON: {"porcentaje":40,"porcentaje_bebida":50,"codigo_residente":"R-09","confianza":"media","nota":"máximo 15 palabras sobre qué queda en la bandeja"}. Si no es bandeja devuelve porcentaje y porcentaje_bebida null.`;
    const content: Array<{ type: "text"; text: string } | { type: "image"; image: string }> = [{ type: "text", text: prompt }];
    if (data.referencia) {
      content.push({ type: "text", text: "Plato de referencia tal como se sirvió:" });
      content.push({ type: "image", image: data.referencia });
      content.push({ type: "text", text: "Bandeja al retirarla:" });
    }
    content.push({ type: "image", image: data.imagen });
    let ok = false;
    let tin: number | undefined;
    let tout: number | undefined;
    try {
      const result = streamText({
        model: provider(MODELO_VISION),
        messages: [{ role: "user", content }],
        maxOutputTokens: 500,
        maxRetries: 0,
        providerOptions: { lovable: { reasoningEffort: "none" } },
      });
      const text = await result.text;
      const usage = await result.usage;
      tin = usage.inputTokens;
      tout = usage.outputTokens;
      if (!text.includes("}")) console.error("analizarBandeja respuesta incompleta:", text.slice(0, 300));
      const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      let p = json.porcentaje;
      if (p != null) p = Math.max(0, Math.min(100, Math.round(Number(p) / 5) * 5));
      ok = true;
      const b = json.porcentaje_bebida == null || !Number.isFinite(Number(json.porcentaje_bebida)) ? null : Math.max(0, Math.min(100, Math.round(Number(json.porcentaje_bebida) / 5) * 5));
      const codigo = typeof json.codigo_residente === "string" && /^R-\d{2}$/.test(json.codigo_residente) ? json.codigo_residente : null;
      return { ok: true, porcentaje: p, porcentaje_bebida: b, codigo_residente: codigo, confianza: json.confianza, nota: json.nota };
    } catch (e) {
      console.error("analizarBandeja", e);
      return { ok: false, porcentaje: null, error: "No se ha podido analizar la foto" };
    } finally {
      try {
        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        await sb.from("llamadas_ia").insert({ tipo: "bandeja", modelo: MODELO_VISION, tokens_entrada: tin ?? null, tokens_salida: tout ?? null, milisegundos: Date.now() - t0, ok });
      } catch (e) {
        console.error(e);
      }
    }
  });

export const resumenMedico = createServerFn({ method: "POST" })
  .inputValidator((d: { codigo: string; datos: string; tipo?: "medico" | "traslado" }) => ({ codigo: String(d.codigo).slice(0, 10), datos: String(d.datos).slice(0, 8000), tipo: d.tipo === "traslado" ? ("traslado" as const) : ("medico" as const) }))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false, texto: "", error: "IA no configurada" };
    if (await limiteSuperado()) return { ok: false, texto: "", error: LIMITE_MSG };
    const { streamText } = await import("ai");
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { createLovableAiGatewayRunIdFetch } = await import("./run-id.server");
    const runId = createLovableAiGatewayRunIdFetch();
    const provider = createOpenAI({
      baseURL: GATEWAY,
      apiKey,
      headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
      fetch: runId.fetch,
    });
    const t0 = Date.now();
    let ok = false;
    let tin: number | undefined;
    let tout: number | undefined;
    const traslado = data.tipo === "traslado";
    const system = traslado
      ? "Eres un asistente de registro para una residencia de mayores. Redactas en español de España un informe de ingesta para el servicio de urgencias del hospital, por traslado del residente. Máximo 7 frases, solo hechos de los datos de los últimos 7 días: media diaria de ingesta, evolución día a día, comparación con su línea base personal, comidas por debajo del 50 % y comidas compartidas o caídas (que no cuentan). Prohibido: diagnósticos, causas posibles, recomendaciones y juicios de valor. Refiérete al residente solo por su código. Empieza con \"Informe de ingesta para traslado.\" y termina exactamente con: \"Datos registrados por la residencia; la valoración clínica corresponde al equipo sanitario.\""
      : null;
    try {
      const result = streamText({
        model: provider.responses(MODELO_TEXTO),
        system: system ??
          "Eres un asistente de registro para una residencia de mayores. Redactas en español de España un resumen en formato SBAR, en texto plano sin markdown, con exactamente estos cuatro encabezados, cada uno en su propia línea seguido de dos puntos y 1 o 2 frases:\nSituación: estado actual de ingesta del residente (código) y el aviso de Ración si lo hay.\nAntecedentes: solo datos registrados de ingesta (línea base personal, días registrados, comidas compartidas o caídas que no cuentan).\nEvaluación: datos y tendencia de los últimos días comparados con su línea base, con porcentajes. Sin diagnósticos ni causas.\nPetición: Se solicita valoración médica.\nProhibido: diagnósticos, causas posibles, recomendaciones de tratamiento y juicios de valor. Refiérete al residente solo por su código. Tras los cuatro bloques, termina exactamente con esta línea: \"Generado por Ración a partir de registros confirmados. Pendiente de revisión médica.\"",
        messages: [{ role: "user", content: `Residente ${data.codigo}. Registros de los últimos ${traslado ? 7 : 8} días:\n${data.datos}` }],
        maxRetries: 0,
        providerOptions: {
          openai: { store: false, forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", include: ["reasoning.encrypted_content"] },
        },
      });
      const texto = (await result.text).trim();
      const usage = await result.usage;
      tin = usage.inputTokens;
      tout = usage.outputTokens;
      if (!texto) return { ok: false, texto: "", error: "La IA no ha devuelto texto." };
      ok = true;
      return { ok: true, texto };
    } catch (e) {
      console.error("resumenMedico", e);
      const status = (e as { statusCode?: number }).statusCode;
      return { ok: false, texto: "", error: status === 402 ? "No quedan créditos de IA en el espacio de trabajo." : status === 429 ? "Demasiadas peticiones, prueba en un minuto." : "No se ha podido generar el resumen." };
    } finally {
      try {
        const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
        await sb.from("llamadas_ia").insert({ tipo: data.tipo === "traslado" ? "traslado" : "resumen", modelo: MODELO_TEXTO, tokens_entrada: tin ?? null, tokens_salida: tout ?? null, milisegundos: Date.now() - t0, ok });
      } catch (e) {
        console.error(e);
      }
    }
  });
