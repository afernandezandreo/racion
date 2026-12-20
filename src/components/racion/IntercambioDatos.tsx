import { useRef,useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Upload,Download,FileSpreadsheet,Plug } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { guardarDemo } from '@/lib/demo-write';
import { CAMPOS_IMPORTACION,validarImportacion,nutritionJSON,type TipoImportacion,type RegistroExportado } from '@/lib/intercambio';
import { descargarBlob,descargarCSV,hoy,type Residente } from '@/lib/datos';

export function IntercambioDatos({residentes,desde,hasta}:{residentes:Residente[];desde:string;hasta:string}) {
  const input=useRef<HTMLInputElement>(null);
  const [tipo,setTipo]=useState<TipoImportacion>('residentes');
  const [tabla,setTabla]=useState<string[][]>([]);
  const [mapa,setMapa]=useState<Record<string,string>>({});
  const [residente,setResidente]=useState('');
  const [mensaje,setMensaje]=useState(''); const [ocupado,setOcupado]=useState(false);
  const [archivo,setArchivo]=useState('');
  const qc=useQueryClient();
  const historial=useQuery({queryKey:['exportaciones'],queryFn:async()=>{ const {data,error}=await supabase.from('exportaciones').select('*').order('fecha',{ascending:false}).limit(50); if(error) throw error; return data; }});
  const cabeceras=tabla[0]??[];
  const filas=tabla.slice(1).map((row)=>Object.fromEntries(CAMPOS_IMPORTACION[tipo].map(([k])=>[k,mapa[k] ? row[Number(mapa[k])]?.trim()??'' : mapa[k]==='0' ? row[0]?.trim()??'' : ''])));
  const revision=validarImportacion(tipo,filas,residentes.map(r=>r.id),hoy());
  const errores=revision.filter(r=>r.errores.length);
  async function abrir(file:File) {
    setMensaje('');setOcupado(true);setTabla([]);setArchivo(file.name);
    try {
      if(file.size>5_000_000) throw new Error('El archivo supera 5 MB.');
      let rows:string[][];
      if(/\.xlsx$/i.test(file.name)) {
        const {readSheet:read}=await import('read-excel-file/browser');
        rows=(await read(file)).map(row=>row.map(cell=>cell instanceof Date?cell.toISOString().slice(0,10):String(cell??'')));
      } else if(/\.csv$/i.test(file.name)) {
        const {default:Papa}=await import('papaparse');
        const result=Papa.parse<string[]>(await file.text(),{skipEmptyLines:'greedy'});
        if(result.errors.length) throw new Error('CSV no válido: '+result.errors[0]?.message);
        rows=result.data;
      } else throw new Error('Usa un archivo CSV o Excel .xlsx.');
      if(rows.length<2||rows.length>1001) throw new Error('El archivo debe contener de 1 a 1000 filas y una cabecera.');
      const normal=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
      const mapping:Record<string,string>={};
      CAMPOS_IMPORTACION[tipo].forEach(([k,label])=>{
        const aliases:Record<string,string[]>={id:['codigo'],residente_id:['codigo'],porcentaje_final:['comido','porcentajecomido'],bebida_final:['bebida','porcentajebebida']};
        const index=(rows[0]??[]).findIndex(h=>[normal(k),normal(label),...(aliases[k]??[])].includes(normal(h)));
        mapping[k]=index<0?'':String(index);
      });
      setMapa(mapping);setTabla(rows);
    }catch(e){setMensaje(e instanceof Error?e.message:'No se ha podido abrir el archivo.');} finally {setOcupado(false);}
  }
  async function importar(){
    if(!revision.length||errores.length) return;
    setOcupado(true);setMensaje('');
    try {
      const {error}=await guardarDemo(tipo,revision.map(r=>r.data));
      if(error) throw error;
      await qc.invalidateQueries();setMensaje(`Importadas ${revision.length} filas. Las coincidencias por código o por código, fecha y comida se han actualizado.`);setTabla([]);
    }catch{setMensaje('No se ha importado ninguna fila. Revisa los datos y la conexión.');}finally{setOcupado(false);}
  }
  function plantilla(){
    if(tipo==='residentes') descargarCSV('racion-plantilla-residentes.csv',[['Código','Nombre abreviado','Habitación','Dieta'],['R-11','Ejemplo F.','16','basal']]);
    else descargarCSV('racion-plantilla-registros.csv',[['Código','Fecha','Comida','% comido','% bebida'],['R-01',hoy(),'cena',80,75]]);
  }
  async function exportar(formato:'csv'|'json') {
    if(!desde||!hasta||desde>hasta) {setMensaje('Revisa el rango de fechas.');return;}
    setOcupado(true);setMensaje('');
    try {
      const {data,error}=await supabase.rpc('demo_exportar',{tipo:formato,desde,hasta,...(residente ? {residente} : {})});
      if(error) throw error;
      const rows=data as unknown as RegistroExportado[];
      const name=`racion-${residente||'todos'}-${desde}-${hasta}.${formato}`;
      if(formato==='csv') descargarCSV(name,[['Código','Fecha','Comida','% comido','% bebida','Compartida o caída'],...rows.map(r=>[r.residente_id,r.fecha,r.comida,r.porcentaje_final,r.bebida_final,r.compartida?'Sí':'No'])]);
      else descargarBlob(new Blob([JSON.stringify(nutritionJSON(rows,desde,hasta),null,2)],{type:'application/json'}),name);
      await qc.invalidateQueries({queryKey:['exportaciones']});setMensaje(`Exportados ${rows.length} registros. Exportación registrada.`);
    }catch{setMensaje('No se ha podido exportar. Revisa la conexión y el rango de fechas.');}finally{setOcupado(false);}
  }
  return <div className="space-y-8">
    <section className="space-y-3 border-y py-5" id="importar">
      <h2 className="text-xl font-semibold">Importar residentes o registros</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="font-semibold">Contenido<select className="field mt-1" value={tipo} onChange={e=>{setTipo(e.target.value as TipoImportacion);setTabla([]);setMensaje('');}}><option value="residentes">Residentes</option><option value="registros">Registros</option></select></label>
        <Button variant="outline" className="min-h-12" onClick={plantilla}><Download/>Plantilla de {tipo}</Button>
        <Button className="min-h-12" disabled={ocupado} onClick={()=>input.current?.click()}><Upload/>Subir CSV o Excel</Button>
        <input ref={input} aria-label="Archivo para importar" type="file" accept=".csv,.xlsx" className="hidden" onChange={e=>{const file=e.target.files?.[0];if(file) abrir(file);e.target.value='';}}/>
      </div>
      {tabla.length>0&&<>
        <p className="font-semibold">{archivo} · {revision.length} filas · {errores.length} con errores</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{CAMPOS_IMPORTACION[tipo].map(([k,label])=><label key={k}>{label}<select aria-label={`Columna: ${label}`} className="field mt-1" value={mapa[k]??''} onChange={e=>setMapa({...mapa,[k]:e.target.value})}><option value="">Sin columna</option>{cabeceras.map((h,i)=><option key={i} value={i}>{h||`Columna ${i+1}`}</option>)}</select></label>)}</div>
        <p className="text-sm text-muted-foreground">Las coincidencias se actualizarán por código de residente o por código, fecha y comida. La importación es completa: una fila con errores impide guardar el archivo.</p>
        <div className="max-h-96 overflow-auto border"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Fila</th>{CAMPOS_IMPORTACION[tipo].map(([k,label])=><th className="p-2" key={k}>{label}</th>)}<th className="p-2">Validación</th></tr></thead><tbody>{revision.map(r=><tr key={r.fila} className="border-t"><td className="p-2">{r.fila}</td>{CAMPOS_IMPORTACION[tipo].map(([k])=><td className="p-2" key={k}>{String(r.data[k]??'—')}</td>)}<td className={r.errores.length?'p-2 text-alert':'p-2 text-ok-ink'}>{r.errores.join(' · ')||'Correcta'}</td></tr>)}</tbody></table></div>
        <Button className="min-h-12" disabled={ocupado||!!errores.length||!revision.length} onClick={importar}><Upload/>Importar {revision.length} filas</Button>
      </>}
    </section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">Conectar con tu programa de gestión</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[
      ['ResiPlus','Sincronizaría residentes y registros del centro.'],['GdR','Intercambiaría residentes y seguimiento con el programa del centro.'],['Excel/CSV','Importación y exportación disponibles hoy.'],['API REST','Permitiría intercambiar registros con otras aplicaciones.'],['HL7 FHIR','Permitiría interoperar con sistemas sanitarios.'],
    ].map(([name,description])=><article key={name} className="border rounded-lg p-4 space-y-2">{name==='Excel/CSV'?<FileSpreadsheet className="text-primary"/>:<Plug className="text-muted-foreground"/>}<h3 className="font-semibold">{name}</h3><span className="text-sm font-semibold text-primary">{name==='Excel/CSV'?'Disponible hoy':'Disponible en el piloto'}</span><p className="text-sm text-muted-foreground">{description}</p>{name==='Excel/CSV'&&<Button variant="outline" onClick={()=>document.getElementById('importar')?.scrollIntoView({behavior:'smooth'})}>Importar archivo</Button>}</article>)}</div></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">Exportar registros</h2><label className="block max-w-md">Residente<select aria-label="Residente para exportar" className="field mt-1" value={residente} onChange={e=>setResidente(e.target.value)}><option value="">Todos los residentes</option>{residentes.map(r=><option key={r.id} value={r.id}>{r.id} · {r.nombre}</option>)}</select></label><p className="text-sm text-muted-foreground">Del {desde} al {hasta}. Incluye código, fecha, comida, porcentajes confirmados y exclusión por comida compartida o caída. El JSON se inspira en NutritionIntake de HL7 FHIR; no es un recurso FHIR validado.</p><div className="flex flex-wrap gap-3"><Button disabled={ocupado} onClick={()=>exportar('csv')}><Download/>Descargar registros CSV</Button><Button variant="outline" disabled={ocupado} onClick={()=>exportar('json')}><Download/>Descargar registros JSON</Button></div></section>
    {mensaje&&<p role="status" className="border-l-4 border-primary pl-3">{mensaje}</p>}
    <section className="space-y-3"><h2 className="text-xl font-semibold">Historial de exportaciones</h2>{historial.isError?<Button variant="outline" onClick={()=>historial.refetch()}>Reintentar historial</Button>:historial.data?.length?<div className="overflow-auto"><table className="w-full text-left"><thead><tr>{['Fecha','Tipo','Rango','Residente'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead><tbody>{historial.data.map(x=><tr key={x.id} className="border-t"><td className="p-2">{new Date(x.fecha).toLocaleString('es-ES',{timeZone:'Europe/Madrid'})}</td><td className="p-2">{x.tipo.toUpperCase()}</td><td className="p-2">{x.desde} — {x.hasta}</td><td className="p-2">{x.residente_id??'Todos'}</td></tr>)}</tbody></table></div>:<p className="text-muted-foreground">Todavía no hay exportaciones.</p>}</section>
  </div>;
}