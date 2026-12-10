'use client';

import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {clienteAcciones} from '@/lib/clienteAcciones';
import {fechaCorta} from '@/lib/operaciones';
import type {RelojPruebas} from '@/lib/examenFinal';

export default function FechasPrueba({reloj}:{reloj:RelojPruebas}) {
 const router=useRouter();
 const [fecha,setFecha]=useState(reloj.fecha);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const enviando=useRef(false);
 const dialogo=useRef<HTMLDialogElement>(null);
 const [confirmacion,setConfirmacion]=useState('');
 const [resultado,setResultado]=useState('');
 async function limpiar() {
  if(enviando.current||confirmacion!=='LIMPIAR')return;
  if(document.body.dataset.borrador==='true'){setError('Termina o descarta el formulario antes de limpiar.');return;}
  enviando.current=true;setBusy(true);setError('');setResultado('');
  try {
   const {error}=await (await clienteAcciones()).rpc('final_limpiar_pruebas',{p_confirmacion:confirmacion,p_revision:reloj.revision});
   if(error)throw error;
   dialogo.current?.close();setConfirmacion('');
   setResultado('Se eliminaron los datos de prueba de las cinco agencias. Las cuentas y la configuración se conservaron.');
   router.replace('/dashboard/prestamos');router.refresh();
  } catch(e){setError((e as Error).message||'No se pudieron limpiar los datos.');}
  finally{enviando.current=false;setBusy(false);}
 }
 async function cambiar(nueva:string|null) {
  if(enviando.current)return;
  if(document.body.dataset.borrador==='true') {
   setError('Termina o descarta el formulario antes de cambiar la fecha.');return;
  }
  if(!confirm(nueva ? 'Usar '+fechaCorta(nueva)+' como fecha de pruebas para las cinco sucursales?' : 'Volver a la fecha real para las cinco sucursales?'))return;
  enviando.current=true;setBusy(true);setError('');
  try {
   const {error}=await (await clienteAcciones()).rpc('final_configurar_fecha',{p_fecha:nueva,p_revision:reloj.revision});
   if(error)throw error;
   router.refresh();
  } catch(e) {setError((e as Error).message||'No se pudo cambiar la fecha.');}
  finally {enviando.current=false;setBusy(false);}
 }
 return <div className="topbar-tests">
  <details className={'test-clock'+(reloj.simulado?' test-clock-active':'')}><summary>{reloj.simulado?'Pruebas: '+fechaCorta(reloj.fecha):'Control de pruebas'}</summary><div className="test-clock-popover">
  <div className="test-clock-status"><strong>Fecha de trabajo: {fechaCorta(reloj.fecha)}</strong><span>Fecha real: {fechaCorta(reloj.fecha_real)}</span></div>
  <form onSubmit={e=>{e.preventDefault();void cambiar(fecha);}} className="test-clock-form">
   <div className="form-group"><label htmlFor="fecha-simulada" className="form-label">Fecha actual de la prueba</label><input id="fecha-simulada" className="form-input" type="date" min="2000-01-01" max="2100-12-31" value={fecha} onChange={e=>setFecha(e.target.value)} required disabled={busy}/></div>
   <div className="action-group"><button className="btn btn-secondary" disabled={busy||!fecha}>{busy?'Aplicando…':'Aplicar fecha de prueba'}</button>{reloj.simulado&&<button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>void cambiar(null)}>Volver a fecha real</button>}</div>
   <p className="page-subtitle">Compartida por las cinco sucursales. Cartera, mora y cobros usan esta fecha.</p>
   <p className="page-subtitle">Puedes avanzar, retroceder o volver a la fecha real. Los pagos se conservan; el saldo se calcula a la fecha elegida. Si existen pagos posteriores, vuelve a esa fecha para registrar nuevos cobros.</p>
  </form>{error&&<p className="form-error" role="alert">{error}</p>}</div></details>
  <button type="button" className="btn btn-sm btn-secondary" disabled={busy} onClick={()=>{setConfirmacion('');setError('');dialogo.current?.showModal();}}>Limpiar datos de prueba</button>
  <dialog ref={dialogo} className="cleanup-dialog" aria-labelledby="cleanup-title" onCancel={e=>{if(busy)e.preventDefault();}}>
   <form onSubmit={e=>{e.preventDefault();void limpiar();}}>
    <h2 id="cleanup-title">Limpiar las cinco agencias</h2>
    <p>Se eliminarán todos los clientes, préstamos, cuotas y pagos, junto con sus historiales y verificaciones asociados. Esta acción no se puede deshacer.</p>
    <p>Se conservarán las cuentas, las agencias, sus permisos y la configuración, incluida la fecha de prueba.</p>
    <label htmlFor="cleanup-confirmation" className="form-label">Escribe LIMPIAR para confirmar</label>
    <input id="cleanup-confirmation" className="form-input" value={confirmacion} onChange={e=>setConfirmacion(e.target.value)} autoComplete="off" disabled={busy}/>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="action-group"><button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>dialogo.current?.close()}>Cancelar</button><button className="btn btn-danger" disabled={busy||confirmacion!=='LIMPIAR'}>{busy?'Limpiando…':'Eliminar datos de las cinco agencias'}</button></div>
   </form>
  </dialog>{resultado&&<p className="cleanup-result" role="status">{resultado}</p>}
 </div>;
}
