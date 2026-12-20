export const COMIDAS = ["desayuno", "comida", "merienda", "cena"] as const;
export type Comida = (typeof COMIDAS)[number];
export const NOMBRE_COMIDA: Record<string, string> = {
  desayuno: "Desayuno",
  comida: "Comida",
  merienda: "Merienda",
  cena: "Cena",
};

export type Estado = "alerta" | "vigilar" | "normal";
export const ETIQUETA_ESTADO: Record<Estado, string> = {
  alerta: "Caída de ingesta",
  vigilar: "Cambio en su patrón",
  normal: "Normal",
};
export const PESO_ESTADO: Record<Estado, number> = { alerta: 0, vigilar: 1, normal: 2 };

export interface RegistroBase {
  fecha: string; // YYYY-MM-DD
  comida: string;
  porcentaje_final: number;
  compartida: boolean;
  bebida_final?: number | null;
}

export function claveOrden(r: { fecha: string; comida: string }) {
  return `${r.fecha}-${COMIDAS.indexOf(r.comida as Comida)}`;
}

const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export interface ResultadoEstado {
  estado: Estado;
  lineaBase: number | null;
  ultimas3: number | null;
  caida: number | null;
  motivo: string;
  /** Regla que se ha cumplido (null si ninguna). */
  regla?: string | null;
  /** Comidas válidas usadas para la línea base. */
  nBase?: number;
  /** Las 3 comidas válidas más recientes. */
  usadas3?: RegistroBase[];
  /** Comidas compartidas o caídas excluidas del periodo analizado. */
  excluidas?: RegistroBase[];
  bebida?: ResultadoEstado;
  señales?: { nombre: string; estado: Estado; motivo: string }[];
  blandas?: string[];
}

export const SENALES = ["Más confundido", "Se mueve menos", "Orina distinta o menos", "Más cansado o apagado", "Duerme distinto", "Dolor nuevo"] as const;
export interface SenalBase { fecha: string; comida: string; lista: string[]; created_at?: string }
export interface PesoBase { fecha: string; kg: number }

/** Combina señales sin inventar diagnósticos ni elevar un aviso ámbar a rojo por sí solo. */
export function calcularSenales(registros: RegistroBase[], u: Umbrales = UMBRALES_DEFECTO, senales: SenalBase[] = [], pesos: PesoBase[] = [], ahora = Date.now()): ResultadoEstado {
  const comida = calcularEstado(registros, u);
  const bebida = calcularEstado(registros.filter((r) => r.bebida_final != null).map((r) => ({ ...r, porcentaje_final: r.bebida_final ?? 0 })), u);
  const blandas = [...new Set(senales.filter((s) => { const t=s.created_at ? Date.parse(s.created_at) : instante(s); return t <= ahora && t >= ahora - 24 * 3600_000; }).flatMap((s) => s.lista))];
  const orden = [...pesos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ultimo = orden.at(-1);
  const perdida = (dias: number, corte: number) => {
    if (!ultimo) return false;
    const t = Date.parse(ultimo.fecha + "T12:00:00Z");
    return orden.some((p) => {
      const d = (t - Date.parse(p.fecha + "T12:00:00Z")) / 86400000;
      return d > 0 && d <= dias && (p.kg - ultimo.kg) / p.kg >= corte - 1e-8;
    });
  };
  const peso = perdida(30, 0.05) || perdida(180, 0.10);
  const estadoBlandas: Estado = blandas.length >= 2 || (blandas.length >= 1 && (comida.estado !== "normal" || bebida.estado !== "normal")) ? "vigilar" : "normal";
  const señales = [
    { nombre: "Comida", estado: comida.estado, motivo: comida.motivo },
    { nombre: "Bebida", estado: bebida.estado, motivo: bebida.lineaBase == null ? "Sin registros suficientes de bebida." : `Línea base de bebida ${Math.round(bebida.lineaBase)} %; últimas 3 ${Math.round(bebida.ultimas3 ?? 0)} %; caída ${Math.round((bebida.caida ?? 0) * 100)} %. ${bebida.regla?.replaceAll("ingesta", "bebida") ?? "Patrón habitual."}` },
    { nombre: "Señales blandas", estado: estadoBlandas, motivo: blandas.length ? blandas.join(" · ") : "Sin cambios registrados en las últimas 24 horas." },
    { nombre: "Peso", estado: peso ? "vigilar" as const : "normal" as const, motivo: peso ? "Pérdida de peso: ≥5 % en 30 días o ≥10 % en 180 días." : orden.length ? "Sin pérdida de peso que alcance el umbral." : "Sin pesos registrados." },
  ];
  const estado = señales.reduce<Estado>((e, s) => PESO_ESTADO[s.estado] < PESO_ESTADO[e] ? s.estado : e, "normal");
  const partes: string[] = [];
  if (comida.estado !== "normal" && bebida.estado !== "normal") partes.push("Come y bebe menos");
  else if (comida.estado !== "normal") partes.push("Come menos");
  else if (bebida.estado !== "normal") partes.push("Bebe menos");
  if (blandas.length && (estadoBlandas !== "normal" || partes.length)) partes.push(blandas.map((s) => s === "Más confundido" ? "más confusión" : s.toLocaleLowerCase("es-ES")).join(", "));
  if (peso) partes.push("Pérdida de peso");
  const motivo = partes.length ? `${partes.join("; ")}; ${comida.motivo.charAt(0).toLocaleLowerCase("es-ES") + comida.motivo.slice(1).replaceAll(". ", "; ")}` : comida.motivo;
  return { ...comida, estado, motivo, bebida, señales, blandas };
}

/** Umbrales clínicos editables. Valores por defecto: los fija y ajusta el equipo sanitario. */
export interface Umbrales {
  caidaAlerta: number; // % de caída frente a la línea base → Caída de ingesta
  caidaVigilar: number; // % de caída → Cambio en su patrón
  corte: number; // % por debajo del cual una comida cuenta como baja
  bajasVigilar: number; // nº de comidas bajas entre las últimas 4 → Cambio en su patrón
}
export const UMBRALES_DEFECTO: Umbrales = { caidaAlerta: 35, caidaVigilar: 20, corte: 50, bajasVigilar: 2 };

/** Hora aproximada de cada comida, para situar los registros en el tiempo. */
const HORA_COMIDA: Record<string, number> = { desayuno: 9, comida: 13, merienda: 17, cena: 21 };
export function instante(r: { fecha: string; comida: string }) {
  const [y, m, d] = r.fecha.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!, HORA_COMIDA[r.comida] ?? 12);
}
const HORA = 3600_000;

/**
 * Cada residente se compara consigo mismo. Comidas compartidas o caídas no cuentan.
 * Línea base = media de las comidas válidas de los 7 días anteriores a las últimas 48 horas
 * (contadas desde su última comida válida), para que la propia caída no la contamine.
 */
export function calcularEstado(registros: RegistroBase[], u: Umbrales = UMBRALES_DEFECTO): ResultadoEstado {
  const orden = [...registros].sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)));
  const validas = orden.filter((r) => !r.compartida);
  const u3 = validas.slice(-3);
  const fin = u3.length ? instante(u3[u3.length - 1]!) - 48 * HORA : 0;
  const ini = fin - 7 * 24 * HORA;
  const base = validas.filter((r) => { const t = instante(r); return t < fin && t >= ini; });
  const excluidas = orden.filter((r) => r.compartida && instante(r) >= ini);
  if (u3.length < 3 || base.length === 0) {
    return { estado: "normal", lineaBase: null, ultimas3: null, caida: null, motivo: "Todavía no hay registros suficientes para calcular su línea base.", regla: null, nBase: base.length, usadas3: u3, excluidas };
  }
  const m3 = media(u3.map((r) => r.porcentaje_final));
  const b = media(base.map((r) => r.porcentaje_final));
  const caida = b > 0 ? Math.round((1 - m3 / b) * 10000) / 10000 : 0;
  const u4bajo = validas.slice(-4).filter((r) => r.porcentaje_final < u.corte).length;
  const tresBajo = u3.every((r) => r.porcentaje_final < u.corte);

  const pct = Math.round(Math.abs(caida) * 100);
  let motivo = `Línea base personal ${Math.round(b)} %; últimas 3 comidas ${Math.round(m3)} % (${pct} % ${caida >= 0 ? "menos" : "más"}).`;

  let estado: Estado = "normal";
  let regla: string | null = null;
  if (caida >= u.caidaAlerta / 100 || tresBajo) {
    estado = "alerta";
    regla = caida >= u.caidaAlerta / 100
      ? `Caída de ingesta: la media de las 3 últimas está un ${u.caidaAlerta} % o más por debajo de su línea base.`
      : `Caída de ingesta: las 3 últimas comidas, por debajo del ${u.corte} %.`;
    if (tresBajo) motivo += ` Las tres últimas comidas, por debajo del ${u.corte} %.`;
  } else if (caida >= u.caidaVigilar / 100 || u4bajo >= u.bajasVigilar) {
    estado = "vigilar";
    regla = caida >= u.caidaVigilar / 100
      ? `Cambio en su patrón: la media de las 3 últimas está un ${u.caidaVigilar} % o más por debajo de su línea base.`
      : `Cambio en su patrón: ${u.bajasVigilar} o más de las últimas 4 comidas, por debajo del ${u.corte} %.`;
    if (u4bajo >= u.bajasVigilar) motivo += ` ${u4bajo} de las últimas 4 comidas, por debajo del ${u.corte} %.`;
  }
  return { estado, lineaBase: b, ultimas3: m3, caida, motivo, regla, nBase: base.length, usadas3: u3, excluidas };
}

export function colorPct(p: number | null | undefined) {
  if (p == null) return "none";
  if (p >= 75) return "ok";
  if (p >= 50) return "warn";
  return "alert";
}

// Estimaciones del bloque "Lo que está en juego"
export const COSTE_ALTA = 5810;
export const PRECIO_PLAZA = 2118;
export function estimaciones(plazas: number) {
  const ingresos = plazas * 0.88;
  const costeHosp = ingresos * COSTE_ALTA;
  const costeRacion = plazas * 10 * 12;
  return {
    ingresos,
    costeHosp,
    costeRacion,
    ingresosParaPagar: costeRacion / COSTE_ALTA,
    camasMes: (plazas * 10) / PRECIO_PLAZA,
  };
}

export function porcentajeReal(servido: number, restante: number) {
  return Math.round(((servido - restante) / servido) * 100);
}

/** Error de la IA en puntos: valor de la IA menos valor real (negativo = se queda corta). */
export function errorIA(ia: number, real: number) {
  return ia - real;
}

/** Fecha de la primera comida de la racha actual por debajo del 80 % de su línea base (null si no hay caída). */
export function inicioCaida(registros: RegistroBase[], lineaBase: number | null): string | null {
  if (lineaBase == null) return null;
  const v = registros.filter((r) => !r.compartida).sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)));
  let ini: string | null = null;
  for (let i = v.length - 1; i >= 0 && v[i]!.porcentaje_final < lineaBase * 0.8; i--) ini = v[i]!.fecha;
  return ini;
}
