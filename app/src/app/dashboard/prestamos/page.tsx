export const dynamic='force-dynamic';
import Link from 'next/link';import {createClient} from '@/lib/supabase/server';
import {formatImporte as money} from '@/lib/presentacion';import {codigo,fechaCorta} from '@/lib/operaciones';
import type {FilaFinal} from '@/lib/examenFinal';
import {obtenerPanel} from '@/lib/panel';
import {estadosPrestamo, resumenPrestamo} from '@/lib/estadoPrestamo';
import BuscarPrestamo from '@/components/BuscarPrestamo';
import ActualizarCartera from '@/components/ActualizarCartera';
export default async function Prestamos({searchParams}:{searchParams:Promise<{busqueda?:string;estado?:string;ambito?:string;tipo?:string;dni?:string;ruc?:string;id?:string}>}){
 const params=await searchParams;const busqueda=(params.busqueda||params.dni||params.ruc||(params.id?'PR-'+params.id.replace(/^PR-/i,'').slice(0,8):'')).trim();
 const s=await createClient();const [cartera,contexto]=await Promise.all([s.rpc(busqueda?'final_cartera_con_vigentes':'final_cartera_visible',{p_busqueda:busqueda}),obtenerPanel()]);
 const {data,error}=cartera;const filas=((data||[]) as FilaFinal[]).map(p=>({...p,r:resumenPrestamo(p.cuotas_visibles)})).sort((a,b)=>a.r.orden-b.r.orden);
 const mes=new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'America/Lima'}).format(new Date(contexto.reloj.fecha+'T12:00:00Z'));
 return <div className="animate-fade-in"><ActualizarCartera/><div className="page-heading"><div><h1>Préstamos</h1><p>{!busqueda?'Préstamos con cuotas pendientes de '+mes+' y préstamos morosos · Tu sucursal':'Resultados de búsqueda · Fecha de consulta: '+fechaCorta(contexto.reloj.fecha)}</p></div></div>
 <section className="card final-search"><BuscarPrestamo key={busqueda} busqueda={busqueda}/><p className="page-subtitle">La búsqueda incluye préstamos pagados, morosos, vigentes y judiciales, también de otras sucursales. El detalle de cada cuota se consulta en «Ver detalle».</p></section>
 <div className="loan-color-legend" aria-label="Estados de los préstamos">{Object.values(estadosPrestamo).map(({color,texto})=><span key={color} className={'legend-'+color}>{texto}</span>)}</div>
 {error&&<p className="alert alert-error" role="alert">{error.message}</p>}
 <section className="card"><div className="table-wrapper"><table className="cartera-table"><thead><tr><th>Código</th><th>Documento</th><th>Cliente</th><th>Sucursal</th><th>Cuotas</th><th>Monto prestado</th><th>Saldo pendiente</th><th>Estado</th><th>Acción</th></tr></thead>
 <tbody>{filas.map(p=><tr key={p.id} className={'loan-color-'+p.r.color}>
  <td>{codigo(p.id)}{p.judicial&&<small className="judicial-note">Judicial · Mora detenida</small>}</td><td>{p.documento.length===8?'DNI':'RUC'} {p.documento}</td><td>{p.cliente}</td>
  <td>{p.agencia}{p.otra_sucursal&&<small>Otra sucursal</small>}</td>
  <td>{p.r.principal&&<strong>Cuota {p.r.principal.numero_cuota} · {fechaCorta(p.r.principal.fecha_vencimiento)}</strong>}{p.r.detalle&&<small>{p.r.detalle}</small>}</td>
  <td>{money(p.monto)}</td><td><strong>{money(p.r.saldo)}</strong></td>
  <td><span className={'cuota-status status-'+p.r.color}>{p.r.texto}</span>{!p.judicial&&p.r.pausa_hasta&&<small>Mora suspendida hasta {fechaCorta(p.r.pausa_hasta)}</small>}</td>
  <td><Link prefetch={false} className="btn btn-sm btn-secondary" href={'/dashboard/prestamos/'+p.id}>Ver detalle</Link></td>
 </tr>)}</tbody></table></div>{!error&&!filas.length&&<p className="empty-state">No hay préstamos que coincidan con esta vista.</p>}</section></div>;
}
