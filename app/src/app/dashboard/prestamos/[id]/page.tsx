export const dynamic='force-dynamic';
import Link from 'next/link';import {notFound} from 'next/navigation';import {createClient} from '@/lib/supabase/server';
import {formatImporte as money} from '@/lib/presentacion';import {fechaCorta,codigo} from '@/lib/operaciones';import {etiquetasFinal,type ResumenFinal} from '@/lib/examenFinal';
import EstadoCuota from '@/components/EstadoCuota';
import Anterior from '@/components/AbonoAnterior';
import CobranzaJudicial from '@/components/CobranzaJudicial';
import AbonoPrestamo from '@/components/AbonoPrestamo';
import type {Prestamo,Cliente,Agencia} from '@/types/database';
type DetalleFinal=Prestamo&{caja?:boolean;cliente_judicial?:boolean;permiso_legal?:boolean;estado_cliente:string;orden:React.ComponentProps<typeof AbonoPrestamo>['orden'];simulado:boolean;historial_cuotas:Record<string,{abonado:number;mora_pagada:number}>;clientes:Cliente;agencias:Agencia;asesores:{nombre_completo:string};resumen:ResumenFinal;cotizacion:string;conciliado:boolean;otra_sucursal:boolean;identidad_contrato?:{representante?:{nombre:string;dni:string};origen?:string;fecha_simulada?:boolean};pagos:{id:string;recibo:string;abierta:boolean;importe:number;created_at:string;fecha_operacion:string;fecha_simulada:boolean;medio_pago:string;agencia:string;puede_ver:boolean}[]};
export default async function Detalle({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{nuevo?:string}>}){
 const {id}=await params;const {nuevo}=await searchParams;if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))notFound();
 const {data,error}=await (await createClient()).rpc('final_detalle_web',{p_id:id});if(error||!data?.id)notFound();const p=data as DetalleFinal;
 const judicial=p.resumen.estado==='judicial';
 const nombre=p.clientes.razon_social||[p.clientes.nombres,p.clientes.apellidos].filter(Boolean).join(' ');
 return <div className="loan-detail-page animate-fade-in"><Link prefetch={false} className="breadcrumb" href="/dashboard/prestamos">← Volver a préstamos</Link><div className="page-heading"><div><h1>{codigo(p.id)}</h1><p>{nombre} · {p.agencias.nombre}</p><p>Estado del cliente · <strong>{p.estado_cliente}</strong></p></div><a className="btn btn-secondary" href={"/api/prestamos/"+p.id+"/cronograma"} target="_blank" rel="noopener noreferrer">Imprimir cronograma</a></div>
 {p.identidad_contrato?.fecha_simulada&&<p className="alert alert-info">Préstamo registrado con fechas de prueba.</p>}{nuevo&&<p className="alert alert-success">Préstamo confirmado. Datos y cronograma guardados.</p>}{p.otra_sucursal&&<p className="alert alert-info">Préstamo de otra sucursal. Su origen se conserva al consultar o cobrar.</p>}
 <section className={'card loan-color-'+p.resumen.color}><h2>{judicial ? <>Judicial <span className="cuota-status status-rojo">Mora detenida</span></> : etiquetasFinal[p.resumen.estado]}</h2><dl className="loan-meta"><div><dt>Documento</dt><dd>{p.clientes.ruc||p.clientes.dni}</dd></div><div><dt>Monto original</dt><dd>{money(p.monto)}</dd></div><div><dt>Fecha del préstamo</dt><dd>{fechaCorta(p.fecha_prestamo)}</dd></div><div><dt>Plazo</dt><dd>{p.plazo_meses} cuotas de 30 días</dd></div><div><dt>TEA / TEM</dt><dd>30 % / 2,210445 %</dd></div><div><dt>Asesor de origen</dt><dd>{p.asesores.nombre_completo}</dd></div>{p.identidad_contrato?.representante&&<div><dt>Representante al confirmar</dt><dd>{p.identidad_contrato.representante.nombre}<small>DNI {p.identidad_contrato.representante.dni}</small></dd></div>}</dl></section>
 {p.resumen.mora_detenida_judicial&&p.resumen.fecha_judicial&&<p className="alert alert-info">Mora detenida desde el pase a judicial del {fechaCorta(p.resumen.fecha_judicial)}. La deuda y la mora acumuladas siguen pendientes de pago.</p>}
 <div className="summary-grid">{[['Capital pendiente',p.resumen.capital_pendiente],['Mora pendiente',p.resumen.mora_pendiente],['Deuda total',p.resumen.deuda_pendiente]].map(([label,v])=><div className="stat-card capital-card" key={label}><div><span className="stat-label">{label}</span><strong className="stat-value">{money(Number(v))}</strong></div></div>)}</div>
 <section className="card schedule-card final-schedule">
  <div className="section-heading"><h2>Cuotas y pagos</h2><span className="badge badge-info">Cada 30 días</span></div>
  <div className="table-wrapper"><table className="installments">
   <thead><tr><th>Cuota</th><th>Vencimiento</th><th>Importe original</th><th>Mora generada</th><th className="paid-total">Total abonado</th><th>Saldo a pagar</th><th>Estado</th></tr></thead>
   <tbody>{p.resumen.cuotas.map(q=>{
    const historial=p.historial_cuotas[q.id];
    // Sumar los importes liquidados y lo que sigue pendiente evita diferencias de redondeo entre abonos.
    const mora=historial.mora_pagada+q.mora_pendiente;
    return <tr key={q.id}>
     <td>{q.numero_cuota}</td><td>{fechaCorta(q.fecha_vencimiento)}</td>
     <td>{money(q.cuota_total)}</td><td>{mora ? money(mora) : '—'}</td>
     <td className="paid-total">{historial.abonado ? money(historial.abonado) : '—'}</td><td className="due-total"><strong>{money(q.pendiente)}</strong></td>
     <td><EstadoCuota cuota={q} judicial={judicial} parcial={!q.pagada && historial.abonado>0}/></td>
    </tr>;
   })}</tbody>
  </table></div>
  <p className="page-subtitle">La mora generada incluye la que ya se pagó. Saldo a pagar = importe original + mora generada − total abonado.</p>
 </section>
 {p.resumen.deuda_pendiente>0&&(judicial?
  <CobranzaJudicial key={p.id+p.cotizacion} prestamo={p.id} cotizacion={p.cotizacion}
    autorizado={!!p.permiso_legal && p.conciliado} deuda={Number(p.resumen.deuda_pendiente)} orden={p.orden}/>
  :p.caja?<AbonoPrestamo correoActivo={!!(process.env.RESEND_API_KEY && process.env.COMPROBANTES_FROM)} judicial={!!p.cliente_judicial} cuotas={p.resumen.cuotas} orden={p.orden} simulado={p.simulado} key={p.id+p.cotizacion} prestamo={p.id} cotizacion={p.cotizacion} pendiente={Number(p.resumen.deuda_pendiente)} conciliado={p.conciliado} fecha={p.resumen.fecha_cotizacion}/>:<Anterior key={p.id+p.cotizacion} prestamo={p.id} cotizacion={p.cotizacion} pendiente={Number(p.resumen.deuda_pendiente)} conciliado={p.conciliado} fecha={p.resumen.fecha_cotizacion}/>)}
 <section className="card"><h2>Historial de cobros</h2>{p.pagos.length?<div className="receipt-list">{p.pagos.map((pa,i)=><article key={pa.id}><strong>{money(pa.importe)}</strong><p>{fechaCorta(pa.fecha_operacion)}{pa.fecha_simulada?' · Fecha de prueba':''} · {etiquetasFinal[pa.medio_pago]||pa.medio_pago} · {pa.agencia}</p><small>Registro real: {new Date(pa.created_at).toLocaleString('es-PE',{timeZone:'America/Lima'})}</small>{pa.puede_ver&&p.pagos.findIndex(x=>x.recibo===pa.recibo)===i&&<Link prefetch={false} className="text-link" href={'/dashboard/pagos/'+(pa.recibo||pa.id)}>{pa.abierta?'Revisar atención':'Ver comprobante'}</Link>}</article>)}</div>:<p className="empty-state">Aún no hay cobros registrados.</p>}</section></div>;
}
