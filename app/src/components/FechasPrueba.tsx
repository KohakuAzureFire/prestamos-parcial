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
 const puedeVolver=!reloj.fecha_minima||reloj.fecha_real>=reloj.fecha_minima;
 return <section className={'test-clock'+(reloj.simulado?' test-clock-active':'')} aria-label="Control de fechas de prueba">
  <div className="test-clock-status"><strong>{reloj.simulado?'Modo de pruebas · '+fechaCorta(reloj.fecha):'Fecha del sistema · '+fechaCorta(reloj.fecha)}</strong>{reloj.simulado&&<span>Fecha real: {fechaCorta(reloj.fecha_real)}</span>}</div>
  <details><summary>Controlar fechas para pruebas</summary><form onSubmit={e=>{e.preventDefault();void cambiar(fecha);}} className="test-clock-form">
   <div className="form-group"><label htmlFor="fecha-simulada" className="form-label">Fecha actual de la prueba</label><input id="fecha-simulada" className="form-input" type="date" min={reloj.fecha_minima||'2000-01-01'} max="2100-12-31" value={fecha} onChange={e=>setFecha(e.target.value)} required disabled={busy}/></div>
   <div className="action-group"><button className="btn btn-secondary" disabled={busy||!fecha}>{busy?'Aplicando…':'Aplicar fecha de prueba'}</button>{reloj.simulado&&<button type="button" className="btn btn-secondary" disabled={busy||!puedeVolver} onClick={()=>void cambiar(null)}>Volver a fecha real</button>}</div>
   <p className="page-subtitle">Compartida por las cinco sucursales. Cartera, mora y cobros usan esta fecha; la seguridad de la sesión conserva la hora real.</p>
   {reloj.fecha_minima&&<p className="page-subtitle">Último pago confirmado: {fechaCorta(reloj.fecha_minima)}. No se puede retroceder antes de ese día.{!puedeVolver&&' La fecha real es anterior a ese pago; todavía no se puede volver a ella.'}</p>}
  </form></details>{error&&<p className="form-error" role="alert">{error}</p>}
 </section>;
}
