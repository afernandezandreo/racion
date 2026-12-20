import { createFileRoute } from '@tanstack/react-router';
import { Titulo } from '@/components/racion/ui';
import { criterios } from '@/lib/metodologia';
import { UMBRALES_DEFECTO } from '@/lib/estado';

export const Route=createFileRoute('/datos-privacidad')({
  head:()=>({meta:[{title:'Datos y privacidad — Ración'},{name:'description',content:'Tratamiento de datos, límites de la demo y compromisos previstos de privacidad de Ración.'},{property:'og:title',content:'Datos y privacidad — Ración'},{property:'og:description',content:'Responsabilidades, fotografías de bandejas, IA y fuentes de Ración.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
  component:Privacidad,
});
function Privacidad(){
 const fuentes=[...new Set(criterios(UMBRALES_DEFECTO).filter(c=>['Color de cada comida','Corte del 50 %','Caída de bebida','Señales blandas','Pérdida de peso'].includes(c.titulo)).map(c=>c.fuente)),
 'Fundación IDIS, Perfil de residentes 2025: 45 % con ingreso en el último año; mínimo estimado de 0,88 ingresos por residente y año.',
 'Ministerio de Sanidad, RAE CMBD 2023: coste medio de 5.810 € por alta hospitalaria.',
 'Ikuta y Fukui, Archives of Gerontology and Geriatrics Plus (2024), 814 residentes: × 3 de riesgo de muerte cuando la ingesta cae un 20 % frente a la propia persona.'];
 return <div className="max-w-3xl space-y-6"><Titulo>Datos y privacidad</Titulo>
 <section className="space-y-2"><h2 className="text-xl font-semibold">Quién trata los datos</h2><p>La residencia es responsable del tratamiento y Ración actúa como encargada. La base prevista para datos de salud es la asistencia sanitaria y social (RGPD, artículo 9.2.h), sujeta a las garantías y obligaciones aplicables. El informe a familias requiere consentimiento aparte del residente o de quien le preste apoyo y revisión por enfermería.</p><p>Se realizará una evaluación de impacto antes de la primera foto real de una residencia. La demo pública no debe utilizarse con datos personales reales.</p></section>
 <section className="space-y-2"><h2 className="text-xl font-semibold">Fotografías y conservación</h2><p>Solo se fotografían bandejas, nunca caras. Las fotos se borran a los 30 días y se muestran mediante enlaces temporales. La IA recibe un código de residente, no su nombre. No incluyas nombres ni otros datos personales en el menú, las fotos o las tarjetas.</p></section>
 <section className="space-y-2"><h2 className="text-xl font-semibold">Inteligencia artificial: hoy y en producción</h2><p>Hoy los modelos se usan a través de la pasarela de Lovable con datos simulados. No se presenta esta demo como un servicio de producción en la Unión Europea. En producción se usarán servidores en la UE y un contrato que prohíba entrenar los modelos con los datos del centro.</p><p>La demo permite lectura pública y determinadas acciones validadas para ensayar el registro. No sustituye los controles de acceso, contratos y garantías exigidos para datos reales.</p></section>
 <section className="space-y-2"><h2 className="text-xl font-semibold">Límites clínicos y legales</h2><p>Ración registra y avisa; no diagnostica. La valoración clínica corresponde al equipo sanitario. Hoy no es un producto sanitario certificado. Antes de comercializarlo se realizará un análisis de finalidad prevista y de los requisitos normativos aplicables.</p></section>
 <section className="space-y-3 border-t pt-5"><h2 className="text-xl font-semibold">Fuentes</h2><ul className="list-disc pl-5 space-y-3">{fuentes.map(f=><li key={f}>{f}</li>)}</ul><p className="text-sm text-muted-foreground">Las reglas de aviso son configurables y pendientes de calibración en el piloto; estas fuentes no certifican el algoritmo de Ración ni prueban que evite ingresos.</p></section>
 </div>;
}