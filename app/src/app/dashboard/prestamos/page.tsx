export const dynamic='force-dynamic';
import Link from 'next/link';import {createClient} from '@/lib/supabase/server';
import {formatImporte as money} from '@/lib/presentacion';import {codigo,fechaCorta} from '@/lib/operaciones';
import type {FilaFinal} from '@/lib/examenFinal';
import {obtenerPanel} from '@/lib/panel';
import {estadosPrestamo, resumenPrestamo, situacionPrestamo} from '@/lib/estadoPrestamo';
import BuscarPrestamo from '@/components/BuscarPrestamo';
import ActualizarCartera from '@/components/ActualizarCartera';
export default async function Prestamos({searchParams}:{searchParams:Promise<{busqueda?:string;estado?:string;ambito?:string;tipo?:string;dni?:string;ruc?:string;id?:string}>}){
 const params=await searchParams;const busqueda=(params.busqueda||params.dni||params.ruc||(params.id?'PR-'+params.id.replace(/^PR-/i,'').slice(0,8):'')).trim();
 const s=await createClient();const [cartera,contexto]=await Promise.all([s.rpc(busqueda?'final_cartera_con_vigentes':'final_cartera_visible',{p_busqueda:busqueda}),obtenerPanel()]);
 const {data,error}=cartera;const filas=((data||[]) as FilaFinal[]).map(p=>{const r=resumenPrestamo(p.cuotas_visibles);return {...p,r,sit:situacionPrestamo(r,contexto.reloj.fecha,fechaCorta)};});
 const mes=new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'America/Lima'}).format(new Date(contexto.reloj.fecha+'T12:00:00Z'));
 return <div className="animate-fade-in"><ActualizarCartera/><div className="page-heading"><div><h1>Préstamos</h1><p>{!busqueda?'Préstamos con cuotas de '+mes+' y préstamos morosos · Tu sucursal':'Resultados de búsqueda · Fecha de consulta: '+fechaCorta(contexto.reloj.fecha)}</p></div></div>
 <section className="card final-search"><BuscarPrestamo key={busqueda} busqueda={busqueda}/><p className="page-subtitle">La búsqueda incluye préstamos pagados, morosos, vigentes y judiciales, también de otras sucursales. El detalle de cada cuota se consulta en «Ver detalle».</p></section>
 <div className="loan-color-legend" aria-label="Estados de los préstamos">{Object.values(estadosPrestamo).map(({color,leyenda})=><span key={color} className={'legend-'+color}>{leyenda}</span>)}</div>
 {error&&<p className="alert alert-error" role="alert">{error.message}</p>}
 <section className="card"><div className="table-wrapper"><table className="cartera-table cartera-prestamos"><thead><tr><th>Préstamo</th><th>Cliente</th><th>Monto prestado</th><th>Estado</th><th>Situación</th><th>Debe a la fecha</th><th>Acción</th></tr></thead>
 <tbody>{filas.map(p=><tr key={p.id} className={'loan-color-'+p.r.color}>
  <td>{codigo(p.id)}<small>{p.otra_sucursal?'Otra sucursal: ':'Sucursal: '}{p.agencia}</small>{p.judicial&&<small className="judicial-note">Judicial · Mora detenida</small>}</td>
  <td>{p.cliente}<small>{p.documento.length===8?'DNI':'RUC'} {p.documento}</small></td>
  <td>{money(p.monto)}</td>
  <td><span className={'cuota-status status-'+p.r.color}>{p.r.texto}</span></td>
  <td><strong>{p.sit.texto}</strong>{p.sit.nota&&<small>{p.sit.nota}</small>}{!p.judicial&&p.r.pausa_hasta&&<small>Mora suspendida hasta {fechaCorta(p.r.pausa_hasta)}</small>}</td>
  <td><strong>{money(p.r.saldo)}</strong>{p.r.mora>0&&<small>Incluye {money(p.r.mora)} de mora</small>}</td>
  <td><Link prefetch={false} className="btn btn-sm btn-secondary" href={'/dashboard/prestamos/'+p.id}>Ver detalle</Link></td>
 </tr>)}</tbody></table></div>{!error&&!filas.length&&<p className="empty-state">No hay préstamos que coincidan con esta vista.</p>}</section></div>;
}
