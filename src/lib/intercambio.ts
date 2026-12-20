import { COMIDAS } from './estado';

export type TipoImportacion = 'residentes' | 'registros';
export const CAMPOS_IMPORTACION = {
  residentes: [['id','Código'],['nombre','Nombre abreviado'],['habitacion','Habitación'],['dieta','Dieta']],
  registros: [['residente_id','Código'],['fecha','Fecha'],['comida','Comida'],['porcentaje_final','% comido'],['bebida_final','% bebida (opcional)']],
} as const;
export function validarImportacion(tipo: TipoImportacion, filas: Record<string,string>[], conocidos: string[], hoy: string) {
  const claves = new Set<string>();
  return filas.map((f, i) => {
    const errores: string[] = [];
    const codigo = (f['id'] ?? f['residente_id'] ?? '').trim().toUpperCase();
    if (!/^R-\d{2,6}$/.test(codigo)) errores.push('Código: R-01, R-02…');
    const data: Record<string, unknown> = tipo === 'residentes' ? {id:codigo} : {residente_id:codigo};
    if (tipo === 'residentes') {
      for (const [k,label,max] of [['nombre','Nombre abreviado',80],['habitacion','Habitación',20],['dieta','Dieta',80]] as const) {
        const value = (f[k] ?? '').trim(); data[k] = value;
        if (!value || value.length>max) errores.push(`${label}: obligatorio, máximo ${max} caracteres`);
      }
    } else {
      if (!conocidos.includes(codigo)) errores.push('Código no dado de alta');
      const fecha = (f['fecha'] ?? '').trim();
      const date = new Date(fecha+'T12:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==fecha || fecha>hoy || fecha<'2000-01-01') errores.push('Fecha: AAAA-MM-DD válida, no futura');
      const comida = (f['comida'] ?? '').trim().toLowerCase();
      if (!(COMIDAS as readonly string[]).includes(comida)) errores.push('Comida: desayuno, comida, merienda o cena');
      data['fecha']=fecha; data['comida']=comida; data['origen']='importado';
      for (const [k,label,opcional] of [['porcentaje_final','% comido',false],['bebida_final','% bebida',true]] as const) {
        const raw=(f[k] ?? '').trim(); const n=Number(raw.replace(',','.').replace('%','').trim());
        data[k]=!raw && opcional ? null : n;
        if ((!raw && !opcional) || (raw && (!Number.isInteger(n)||n<0||n>100))) errores.push(`${label}: entero de 0 a 100`);
      }
    }
    const clave=tipo==='residentes' ? codigo : `${codigo}/${data['fecha']}/${data['comida']}`;
    if (claves.has(clave)) errores.push('Fila duplicada en este archivo');
    claves.add(clave);
    return {fila:i+2,data,errores};
  });
}

export interface RegistroExportado { id: string; residente_id: string; fecha: string; comida: string; porcentaje_final: number; bebida_final: number|null; compartida: boolean }
export function nutritionJSON(registros: RegistroExportado[], desde: string, hasta: string) {
  return {
    formato: 'Ración — inspirado en HL7 FHIR NutritionIntake; no es un recurso FHIR validado ni una conexión FHIR',
    rango: {desde,hasta},
    resourceType: 'Bundle', type: 'collection',
    entry: registros.map((r) => ({resource: {
      resourceType:'NutritionIntake', id:r.id, status:'completed', subject:{identifier:{value:r.residente_id}}, occurrenceDateTime:r.fecha,
      extension:[{url:'urn:racion:comida',valueString:r.comida},{url:'urn:racion:porcentaje-racion-consumida',valueInteger:r.porcentaje_final},...(r.bebida_final==null?[]:[{url:'urn:racion:porcentaje-bebida-consumida',valueInteger:r.bebida_final}]),{url:'urn:racion:compartida-o-caida',valueBoolean:r.compartida}],
    }})),
  };
}