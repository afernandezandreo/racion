import { expect,it } from 'vitest';
import { validarImportacion,nutritionJSON } from '@/lib/intercambio';
const row={residente_id:'R-09',fecha:'2026-11-08',comida:'cena',porcentaje_final:'40',bebida_final:''};
it('importa comida 40 y bebida opcional ausente como null',()=>{
  const r=validarImportacion('registros',[row],['R-09'],'2026-11-08')[0];
  expect(r?.errores).toEqual([]); expect(r?.data['porcentaje_final']).toBe(40); expect(r?.data['bebida_final']).toBeNull();
});
it('rechaza porcentajes fuera de 0 a 100',()=> expect(validarImportacion('registros',[{...row,porcentaje_final:'101'}],['R-09'],'2026-11-08')[0]?.errores.length).toBe(1));
it('rechaza residentes desconocidos',()=>expect(validarImportacion('registros',[row],[],'2026-11-08')[0]?.errores).toContain('Código no dado de alta'));
it('rechaza fechas imposibles y futuras',()=>{
 expect(validarImportacion('registros',[{...row,fecha:'2026-02-30'}],['R-09'],'2026-11-08')[0]?.errores.length).toBe(1);
 expect(validarImportacion('registros',[{...row,fecha:'2026-11-09'}],['R-09'],'2026-11-08')[0]?.errores.length).toBe(1);
});
it('rechaza duplicados de residente fecha y comida',()=>expect(validarImportacion('registros',[row,row],['R-09'],'2026-11-08')[1]?.errores).toContain('Fila duplicada en este archivo'));
it('exporta código sin nombre y bebida como porcentaje propio, no volumen FHIR',()=>{
 const json=nutritionJSON([{id:'x',residente_id:'R-09',fecha:'2026-11-08',comida:'cena',porcentaje_final:40,bebida_final:60,compartida:false}],'2026-11-08','2026-11-08');
 expect(json.entry[0]?.resource.subject.identifier.value).toBe('R-09');
 expect(json.entry[0]?.resource.extension).toContainEqual({url:'urn:racion:porcentaje-bebida-consumida',valueInteger:60});
});