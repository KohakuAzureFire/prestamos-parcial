export const dynamic='force-dynamic';
import Link from 'next/link';import {createClient} from '@/lib/supabase/server';
import {formatImporte as money} from '@/lib/presentacion';import {codigo,fechaCorta} from '@/lib/operaciones';
import type {FilaFinal} from '@/lib/examenFinal';
import {obtenerPanel} from '@/lib/panel';
import EstadoCuota, {colorCuota} from '@/components/EstadoCuota';
import BuscarPrestamo from '@/components/BuscarPrestamo';
import ActualizarCartera from '@/components/ActualizarCartera';
export default async function Prestamos({searchParams}:{searchParams:Promise<{busqueda?:string;estado?:string;ambito?:string;tipo?:string;dni?:string;ruc?:string;id?:string}>}){
 const params=await searchParams;const busqueda=(params.busqueda||params.dni||params.ruc||(params.id?'PR-'+params.id.replace(/^PR-/i,'').slice(0,8):'')).trim();
 const s=await createClient();const [cartera,contexto]=await Promise.all([s.rpc(busqueda?'final_cartera_con_vigentes':'final_cartera_visible',{p_busqueda:busqueda}),obtenerPanel()]);
 const {data,error}=cartera;const filas=(data||[]) as FilaFinal[];
 const mes=new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'America/Lima'}).format(new Date(contexto.reloj.fecha+'T12:00:00Z'));
 return <div className="animate-fade-in"><ActualizarCartera/><div className="page-heading"><div><h1>Préstamos</h1><p>{!busqueda?'Cuotas pendientes de '+mes+' y cuotas morosas anteriores · Tu sucursal':'Resultados de búsqueda · Fecha de consulta: '+fechaCorta(contexto.reloj.fecha)}</p></div></div>
 <section className="card final-search"><BuscarPrestamo key={busqueda} busqueda={busqueda}/><p className="page-subtitle">La búsqueda incluye cuotas pagadas, morosas y vigentes del mes, también de otras sucursales. Los préstamos judiciales muestran todas sus cuotas.</p></section>
 <div className="loan-color-legend" aria-label="Colores de préstamos"><span className="legend-rojo">Rojo · Moroso</span><span className="legend-amarillo">Amarillo · Vence hoy</span><span className="legend-verde">Verde · Vence esta semana</span><span className="legend-blanco">Blanco · Vigente</span><span className="legend-negro">Negro · Pagada</span></div>
 {error&&<p className="alert alert-error" role="alert">{error.message}</p>}
 <section className="card"><div className="table-wrapper"><table className="cartera-table"><thead><tr><th>Código</th><th>Documento</th><th>Cliente</th><th>Sucursal</th><th>Cuota / vencimiento</th><th>Monto prestado</th><th>Saldo de cuota</th><th>Estado</th><th>Acción</th></tr></thead>
 {filas.map(p=><tbody key={p.id}>{p.cuotas_visibles.map(q=><tr key={q.id} className={'loan-color-'+colorCuota(q)}>
  <td>{codigo(p.id)}{p.judicial&&<small className="judicial-note">Judicial · Mora detenida</small>}</td><td>{p.documento.length===8?'DNI':'RUC'} {p.documento}</td><td>{p.cliente}</td>
  <td>{p.agencia}{p.otra_sucursal&&<small>Otra sucursal</small>}</td>
  <td><strong>Cuota {q.numero_cuota}</strong><small>{fechaCorta(q.fecha_vencimiento)}</small></td>
  <td>{money(p.monto)}</td><td><strong>{money(q.pendiente)}</strong></td>
  <td><EstadoCuota cuota={q} judicial={p.judicial}/></td>
  <td><Link prefetch={false} className="btn btn-sm btn-secondary" href={'/dashboard/prestamos/'+p.id}>Ver detalle</Link></td>
 </tr>)}</tbody>)}</table></div>{!error&&!filas.length&&<p className="empty-state">No hay cuotas que coincidan con esta vista.</p>}</section></div>;
}
