import { analizarBandeja } from "./ia.functions";

/** Devuelve null si la IA tarda más de 15 s o falla. */
export async function analizarConLimite(imagen: string, menu: string, referencia: string | null) {
  const limite = new Promise<null>((ok) => setTimeout(() => ok(null), 15000));
  try {
    return await Promise.race([analizarBandeja({ data: { imagen, menu, referencia } }), limite]);
  } catch {
    return null;
  }
}
