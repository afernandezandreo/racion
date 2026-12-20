# racion

Crea una aplicación web en español de España llamada Ración, pensada para usarse desde el móvil del centro en una residencia de mayores. Ración convierte cada bandeja en una señal de salud. Con una foto de la bandeja al retirarla, registra cuánto ha comido cada residente, aprende su línea base personal y avisa a enfermería cuando su patrón de ingesta cae, porque comer menos es una de las primeras señales de deterioro (infección, deshidratación, avance de la demencia) antes de un ingreso hospitalario. Además prepara un resumen semanal para la familia y muestra a cocina qué platos se rechazan. La IA propone y la persona confirma. Ración no diagnostica: registra y avisa, y el equipo sanitario decide.

La aplicación se abre siempre en la pestaña Enfermería. Orden de importancia para la demo: Enfermería (señal de deterioro), Auxiliar (foto en directo con IA real), Resumen para el médico, Familias.

Estilo visual: sobrio y clínico, fondo gris azulado muy claro, acento azul (#2F5D9E), tipografía legible de tamaño grande (mínimo 16 px), botones grandes para usar con guantes o con prisa. Semáforo de estado verde, ámbar y rojo, siempre acompañado de texto, nunca solo color. Modo claro y oscuro.

Los residentes se identifican siempre por un código (R-01, R-02...) y nombre abreviado. No se fotografían caras, solo bandejas.

Barra superior con cinco pestañas en este orden: Enfermería, Auxiliar, Cocina, Informe, Familias. Además hay una pantalla oculta, Medición, a la que se entra con un enlace discreto en el pie de página.

PANTALLAS

1. Enfermería (pantalla de inicio).
Cabecera con cuatro indicadores: alertas activas, residentes a vigilar, registros de hoy sobre el total, ingesta media de los últimos 7 días.
Debajo, lista de residentes ordenada por gravedad: primero alerta, luego vigilar, luego normal. Cada fila lleva una franja de color a la izquierda, nombre, código, habitación, dieta (basal, triturada, diabética, sin sal), una minigráfica de la ingesta diaria de los últimos 8 días y una etiqueta de estado.
Al tocar la fila se despliega la ficha: gráfica de ingesta con la línea base personal dibujada como una banda horizontal, cuadrícula de comidas por días con el porcentaje en cada celda (75 o más verde, de 50 a 74 ámbar, menos de 50 rojo, sin registro gris, comida compartida o caída con borde discontinuo) y una frase que explique el motivo del estado.
Reglas de estado con LÍNEA BASE PERSONAL (es la idea central del producto: cada residente se compara consigo mismo). Las comidas marcadas como compartidas o caídas no cuentan en ningún cálculo.
Últimas 3 = las tres comidas válidas más recientes.
Línea base = media de las 28 comidas válidas anteriores a esas tres últimas (unos 7 días).
Caída = 1 menos (media de las últimas 3 / línea base).
SEÑAL DE DETERIORO (alerta): caída del 35 % o más, o las últimas 3 por debajo del 50 %.
CAMBIO EN SU PATRÓN (vigilar): caída del 20 % o más, o 2 de las últimas 4 comidas válidas por debajo del 50 %.
NORMAL: el resto.
El texto del motivo muestra los números reales, por ejemplo: "Línea base personal 82 %; últimas 3 comidas 38 % (54 % menos)."
El estado se recalcula en cuanto se confirma un registro nuevo, sin recargar la página. Cuando un residente pasa a alerta, su fila sube arriba con una animación breve y aparece un aviso visible en la cabecera: "Nueva señal de deterioro: {nombre} ({código})".
Botón "Resumen para el médico" en la ficha desplegada: llama a la Edge Function de IA con los registros de los últimos 8 días del residente (solo su código, nunca el nombre) y pide al modelo un resumen de máximo 5 frases en español de España, solo con hechos de los datos (porcentajes, tendencia, comparación con su línea base, comidas compartidas), sin diagnósticos, sin causas posibles, sin recomendaciones y sin juicios de valor, terminando con "Pendiente de revisión médica." Muestra el texto en un recuadro con botón "Copiar".
En la pantalla, visible siempre: "Ración registra y avisa; la valoración clínica es del equipo sanitario."

2. Auxiliar.
Selector de comida arriba (desayuno, comida, merienda, cena), con la comida actual seleccionada por defecto según la hora. Cuadrícula de tarjetas de residentes con estado "Pendiente" o "Registrado, 60 %".
Al tocar un residente se abre una ficha con: botón grande "Fotografiar bandeja" (abre la cámara trasera del móvil con input capture="environment"), vista previa de la foto, porcentaje comido en número grande, botones rápidos 0, 25, 50, 75 y 100, un deslizador de ajuste fino de 5 en 5, casilla "Comida compartida o caída (no cuenta para alertas)" y botón "Confirmar registro". Al confirmar, pasar automáticamente al siguiente residente pendiente.
Al hacer la foto, llamar a una Edge Function de Supabase que use Lovable AI con un modelo de visión rápido, con el razonamiento desactivado y respuesta corta. Envía la imagen de la bandeja y, si existe, la del plato de referencia de esa comida. Instrucción al modelo: "Estima qué porcentaje de la ración servida se ha comido el residente, de 0 a 100, redondeado a múltiplos de 5. Menú servido: {menú}. Responde solo con JSON: {\"porcentaje\": 40, \"confianza\": \"media\", \"nota\": \"máximo 15 palabras sobre qué queda en la bandeja\"}. Si la imagen no es una bandeja devuelve porcentaje null."
Mostrar el resultado como "Propuesta de la IA: 40 %" y rellenar el número, que el auxiliar puede corregir. Guardar en cada registro el valor propuesto por la IA y el valor final confirmado.
Si la IA tarda más de 15 segundos, falla o no hay conexión, mostrar "No se ha podido analizar la foto, marca el porcentaje a mano" y permitir el registro manual.
Enlace pequeño en la ficha: "Usar foto de ejemplo". Carga una imagen de bandeja casi llena incluida en la app y propone un 30 % sin llamar a la IA, con origen "ejemplo". Sirve de respaldo si falla la conexión durante la demo en directo.

3. Cocina.
Lista de las cuatro comidas del día. Para cada una: campo de texto con el menú y botón para subir la foto del plato servido (plato de referencia). Guardar en la base de datos.
Debajo, "Platos más rechazados esta semana": los cinco platos con menor ingesta media, con su porcentaje medio y el número de registros.

4. Informe.
Rango de fechas, tabla por residente (registros, ingesta media, comidas por debajo del 50 %, comidas compartidas, estado) y botón "Exportar CSV".
Indicadores de uso: comidas registradas, cobertura del registro (registros sobre comidas posibles) y porcentaje de propuestas de la IA corregidas por el auxiliar (diferencia de más de 10 puntos entre el valor de la IA y el final).
Bloque "Lo que está en juego" con un campo editable de número de plazas (por defecto 76) y estos indicadores, todos con la etiqueta "Estimación":
Ingresos hospitalarios al año = plazas × 0,88 (para 76 plazas: 67).
Coste hospitalario al año = ingresos × 5.810 € (para 76 plazas: unos 390.000 €).
Coste de Ración al año = plazas × 10 € × 12 (para 76 plazas: 9.120 €).
Ingresos que hay que evitar para pagar Ración = coste de Ración / 5.810 € (para 76 plazas: 1,6).
Coste de Ración en camas = (plazas × 10 €) / 2.118 € (para 76 plazas: 0,36 camas al mes).
Pie del bloque, en letra pequeña: "Fuentes: Fundación IDIS, Perfil de residentes 2025 (0,88 ingresos por residente y año, mínimo estimado); Ministerio de Sanidad, RAE CMBD 2023 (5.810 € por alta); precio medio de plaza privada 2.118 € al mes en 2025. Ración no ha demostrado todavía que evite ingresos: es lo que mide el piloto."
Como dato secundario para cocina: porcentaje de comida que vuelve en el periodo.

5. Familias.
Selector de residente y vista previa, con aspecto de mensaje de WhatsApp, del resumen semanal que recibe la familia cada lunes. Contenido: nombre de la residencia, una etiqueta de semáforo ("Come bien", "En seguimiento" o "Enfermería informada"), una sola frase en lenguaje cercano según el estado de la semana, y "Comidas registradas esta semana: N de 28". Sin fotos y sin porcentajes por comida.
Frases por estado:
Normal: "Esta semana {nombre} ha comido bien en la mayoría de sus comidas."
Vigilar: "Esta semana {nombre} ha comido algo menos de lo habitual en algunas comidas. El equipo de enfermería está al tanto."
Alerta: "Esta semana {nombre} ha comido menos de lo habitual. El equipo de enfermería está informado y se pondrá en contacto con vosotros."
Debajo, nota: "Solo se envía con el consentimiento del residente o de quien le preste apoyo. Enfermería revisa el texto antes del envío." Botón "Aprobar y enviar" que solo marca el mensaje como aprobado (no envía nada real en la demo).

6. Medición (pantalla oculta, enlace "Medición" en el pie de página).
Sirve para medir la precisión real de la IA con bandejas pesadas. Formulario: foto de la bandeja (misma cámara y misma Edge Function que en Auxiliar), menú, tipo de plato (entero, triturado o puré, ensalada, otro), peso servido en gramos y peso que queda en gramos.
Porcentaje real comido = (peso servido menos peso que queda) / peso servido × 100, redondeado a entero.
Al hacer la foto se guarda la propuesta de la IA. Error de esa bandeja = valor de la IA menos valor real, en puntos.
Tabla con todas las mediciones (foto en miniatura, tipo, real, IA, error) y arriba tres cifras grandes: número de bandejas medidas, error medio absoluto en puntos y sesgo medio (si la IA tiende a pasarse o a quedarse corta). Mismas cifras desglosadas por tipo de plato. Botón "Exportar CSV".
Bloque "Coste por foto": la Edge Function guarda en cada llamada el modelo usado, los tokens de entrada, los tokens de salida y el tiempo de respuesta en una tabla llamadas_ia. Mostrar la media de tokens de entrada y salida por foto, el tiempo medio de respuesta, y dos campos editables de precio (euros por millón de tokens de entrada y de salida) con el coste medio por foto calculado a partir de ellos. Mostrar también el coste al mes para una residencia de 76 plazas con 4 fotos por residente y día.
Las mediciones no se mezclan con los registros de residentes.

DATOS DE DEMOSTRACIÓN
Cargar al iniciar y marcar como ficticios en el pie de página ("Datos ficticios de demostración"). Las fechas son siempre relativas al día de hoy.
10 residentes con historial de cuatro comidas al día desde hace 8 días.
Siete con ingesta normal (entre 70 y 100 %, la merienda algo más baja).
Uno con ingesta irregular que salga en "Vigilar".
Uno con caída clara en los últimos tres días (por debajo del 50 %) que salga en "Alerta".
Carmen G. (R-09, habitación 12, dieta triturada) es la protagonista de la demo y del pitch. Su historial está pensado para que la señal salte en directo:
Desde hace 8 días hasta ayer, sus comidas siguen el patrón desayuno 80, comida 85, merienda 78, cena 85 (línea base exacta del 82 %).
Hoy: desayuno 80, comida 45, merienda 40. La cena de hoy queda pendiente para fotografiarla en directo.
Con esos datos, al abrir la app Carmen sale en "Vigilar" (últimas 3 = 55 %, 33 % menos que su línea base). Al registrar en directo una cena por debajo del 50 %, pasa a "Alerta" por debajo del 50 % en las tres últimas, y el motivo muestra su línea base del 82 % y la media real de las tres últimas.
Incluir un botón "Reiniciar demo" que borre los registros nuevos y vuelva exactamente a este estado, para poder ensayar varias veces.

BASE DE DATOS
Supabase con las tablas residentes, menus, registros (residente, fecha, comida, porcentaje_ia, porcentaje_final, compartida, origen, foto), mediciones (foto, menu, tipo, peso_servido, peso_restante, porcentaje_real, porcentaje_ia) y llamadas_ia (fecha, modelo, tokens_entrada, tokens_salida, milisegundos, ok). Fotos en Storage, con borrado automático a los 30 días. Sin registro de usuarios para la demo.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/25e2a7e5-b3ea-49d0-97f9-cd97eda76f0d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
