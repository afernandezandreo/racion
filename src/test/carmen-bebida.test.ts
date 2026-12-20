import { expect,it } from 'vitest';
import { calcularSenales,COMIDAS,type RegistroBase } from '@/lib/estado';
function escenario(cena?:number){
 const rows:RegistroBase[]=[];
 for(let d=1;d<=8;d++) COMIDAS.forEach((comida,i)=>rows.push({fecha:`2026-11-${String(d).padStart(2,'0')}`,comida,porcentaje_final:[80,85,78,85][i]??80,bebida_final:d===8?70:[80,85,80,85][i]??80,compartida:false}));
 // Same reset beverage defaults: old snacks are clamped to 80, recent drinks 65/60/60.
 rows.splice(-4);
 COMIDAS.forEach((comida,i)=>rows.push({fecha:'2026-11-07',comida,porcentaje_final:[80,85,78,85][i]??80,bebida_final:70,compartida:false}));
 [80,45,40].forEach((porcentaje_final,i)=>rows.push({fecha:'2026-11-08',comida:COMIDAS[i]??'comida',porcentaje_final,bebida_final:[65,60,60][i]??60,compartida:false}));
 if(cena!==undefined) rows.push({fecha:'2026-11-08',comida:'cena',porcentaje_final:cena,bebida_final:null,compartida:false});
 return calcularSenales(rows,undefined,[{fecha:'2026-11-08',comida:'desayuno',lista:['Más confundido'],created_at:'2026-11-08T08:00:00Z'}],[],Date.parse('2026-11-08T09:00:00Z'));
}
it('tras reset la bebida de Carmen requiere cambio en su patrón',()=>{expect(escenario().bebida?.estado).toBe('vigilar');expect(escenario().estado).toBe('vigilar');});
it('con cena 40 se mantiene alerta y bebida ámbar',()=>{expect(escenario(40).estado).toBe('alerta');expect(escenario(40).bebida?.estado).toBe('vigilar');});
it('con cena 55 se mantiene alerta',()=>expect(escenario(55).estado).toBe('alerta'));
it('con cena 80 la bebida y confusión no generan alerta roja',()=>expect(escenario(80).estado).toBe('vigilar'));