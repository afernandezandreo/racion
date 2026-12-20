import type { Umbrales } from "./estado";

/** Texto de "Cómo decide Ración", compartido por la página, el panel "¿Por qué este aviso?" y el informe. */
export function criterios(u: Umbrales) {
  return [
    {
      titulo: "Color de cada comida",
      regla: `Verde ${75} % o más; ámbar ${u.corte} a ${74} %; rojo menos del ${u.corte} %.`,
      fuente: "Categorías del cuestionario nutritionDay en residencias («3/4 o todo», «1/2», «1/4», «nada»).",
    },
    {
      titulo: `Corte del ${u.corte} %`,
      regla: `Tres comidas seguidas por debajo del ${u.corte} % activan el aviso.`,
      fuente: "Criterio GLIM de desnutrición (ingesta inferior al 50 % de las necesidades durante más de una semana). Ración avisa antes porque es una alerta temprana, no un diagnóstico.",
    },
    {
      titulo: "Línea base personal",
      regla: "Media de las comidas válidas de los 7 días anteriores a las últimas 48 horas.",
      fuente: "Cada residente se compara consigo mismo. Las comidas compartidas o caídas no cuentan.",
    },
    {
      titulo: "Caída de ingesta",
      regla: `Media de las 3 últimas un ${u.caidaAlerta} % o más por debajo de la línea base, o 3 seguidas por debajo del ${u.corte} %.`,
      fuente: "Valor por defecto que fija y ajusta el equipo sanitario; se calibra en el piloto.",
    },
    {
      titulo: "Cambio en su patrón",
      regla: `Caída del ${u.caidaVigilar} % o más, o ${u.bajasVigilar} de las últimas 4 por debajo del ${u.corte} %.`,
      fuente: "Valor por defecto que fija y ajusta el equipo sanitario; se calibra en el piloto.",
    },
    {
      titulo: "Limitaciones",
      regla: "La IA propone y la persona confirma. El porcentaje es de la ración servida, no de calorías. Ración no diagnostica.",
      fuente: "",
    },
    { titulo: "Caída de bebida", regla: `La bebida usa su propia línea base de 7 días anteriores a las últimas 48 horas, las 3 últimas bebidas válidas y los mismos umbrales: ${u.caidaAlerta} % para alerta, ${u.caidaVigilar} % para vigilancia, corte ${u.corte} %. Sin bebida visible no se registra un cero.`, fuente: "RESTORE2 del NHS incluye reducción de ingesta de líquidos. Estos umbrales son configurables por el equipo sanitario y se calibran en el piloto; no son umbrales diagnósticos de RESTORE2." },
    { titulo: "Señales blandas", regla: "Dos señales distintas en las últimas 24 horas, o una junto a una caída de comida o bebida, requieren Cambio en su patrón. Si comida o bebida ya están en alerta, mantienen Caída de ingesta. Una señal no convierte por sí sola un aviso ámbar en rojo.", fuente: "RESTORE2 del NHS, herramienta para residencias: incluye «off food, reduced appetite, reduced fluid intake». La combinación y ventana de 24 horas son reglas de Ración, pendientes de calibración." },
    { titulo: "Pérdida de peso", regla: "Pérdida ≥5 % en 30 días o ≥10 % en 180 días añade Pérdida de peso y requiere Cambio en su patrón. Se comparan pesos registrados dentro de cada ventana, sin extrapolar pesos ausentes.", fuente: "CMS (Estados Unidos), indicador de calidad de pérdida de peso en residencias. El aviso de Ración no equivale a un diagnóstico ni calcula el indicador completo de CMS." },
  ];
}
