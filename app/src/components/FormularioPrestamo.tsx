'use client';
import {useState,useMemo,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {createClient} from '@/lib/supabase/client';
import {useBorradorGuard} from '@/lib/useBorradorGuard';
import {generarCronograma,formatFecha} from '@/lib/financiero';
import {formatImporte as money} from '@/lib/presentacion';
import {errorMonto} from '@/lib/monto';
import type {Situacion} from '@/lib/operaciones';
import type {DatosManuales,RelojPruebas} from '@/lib/examenFinal';
import type {Cliente} from '@/types/database';
import MontoInput from './MontoInput';import PlazoInput from './PlazoInput';
interface Props {cliente:Pick<Cliente,'id'|'dni'|'nombres'|'apellidos'>;situacion:Situacion;agencia:string;asesor:string;datosManuales:DatosManuales;reloj:RelojPruebas;condicionesIniciales?:{monto:string;plazo:string;fecha?:string};onCondicionesCambio:(c:{monto:string;plazo:string;fecha?:string})=>void;onRevisarCliente:()=>void}
export default function FormularioPrestamo({cliente,situacion,agencia,asesor,datosManuales,reloj,condicionesIniciales,onCondicionesCambio,onRevisarCliente}:Props){
 const router=useRouter();const [monto,setMonto]=useState(condicionesIniciales?.monto||''),[plazo,setPlazo]=useState(condicionesIniciales?.plazo||'0'),[fecha,setFecha]=useState(condicionesIniciales?.fecha||reloj.fecha),[revisar,setRevisar]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [clave]=useState(()=>crypto.randomUUID());const enviando=useRef(false);useBorradorGuard(!busy);
 const disponible=Number(situacion.capital_disponible);
 const cuotas=useMemo(()=>Number(monto)>0&&Number.isInteger(Number(plazo))&&Number(plazo)>=1&&Number(plazo)<=60&&/^\d{4}-\d{2}-\d{2}$/.test(fecha)?generarCronograma(Number(monto),Number(plazo),fecha):[],[monto,plazo,fecha]);
 const validar=()=>!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||fecha<'2000-01-01'||fecha>reloj.fecha?'Revisa la fecha del préstamo.':!situacion.elegible?'No se puede otorgar el préstamo: revisa los atrasos y el capital disponible.':errorMonto(monto,disponible)||(!Number.isInteger(Number(plazo))||Number(plazo)<1||Number(plazo)>60?'El plazo debe ser de 1 a 60 cuotas.':'');
 const cambiar=(campo:'monto'|'plazo'|'fecha',valor:string)=>{if(campo==='monto')setMonto(valor);else if(campo==='plazo')setPlazo(valor);else setFecha(valor);onCondicionesCambio({monto,plazo,fecha,[campo]:valor});setError('');};
 async function confirmar(){if(enviando.current)return;const mensaje=validar();if(mensaje){setError(mensaje);return;}enviando.current=true;setBusy(true);setError('');
  try{const {data,error}=await createClient().rpc('final_confirmar_prestamo',{p_datos:{...datosManuales,fecha_prestamo:fecha,reloj_revision:reloj.revision},p_monto:Number(monto),p_meses:Number(plazo),p_clave:clave});if(error)throw error;document.body.dataset.borrador='false';router.push('/dashboard/prestamos/'+data+'?nuevo=1');}
  catch(e){setError((e as Error).message||'No se pudo confirmar. Puedes reintentar sin duplicar el préstamo.');setBusy(false);enviando.current=false;}
 }
 return <div className="loan-page"><div className="page-heading"><div><h1>{revisar?'Revisar y confirmar préstamo':'Nuevo préstamo'}</h1><p>{cliente.nombres} {cliente.apellidos} · {datosManuales.tipo==='dni'?'DNI':'RUC'} {datosManuales.documento}</p></div></div>
 <ol className="loan-stepper" aria-label="Pasos del préstamo">{['Cliente','Condiciones','Cronograma'].map((label,i)=><li key={label} className={i===(revisar?2:1)?'current':''} aria-current={i===(revisar?2:1)?'step':undefined}><span>{i+1}</span><div>{label}</div></li>)}</ol>
 {error&&<p className="alert alert-error" role="alert">{error}</p>}
 {!revisar?<><section className="card"><h2>Condiciones del préstamo</h2><div className="loan-fields-grid">
 <div className="form-group"><label htmlFor="fecha-prestamo" className="form-label">Fecha del préstamo</label><input id="fecha-prestamo" className="form-input" type="date" min="2000-01-01" max={reloj.fecha} value={fecha} readOnly={!reloj.simulado} onChange={e=>cambiar('fecha',e.target.value)}/></div>
 <div className="form-group"><label htmlFor="monto" className="form-label">Monto solicitado (S/)</label><MontoInput valor={monto} disponible={disponible} error={monto?errorMonto(monto,disponible):''} onChange={v=>cambiar('monto',v)}/></div>
 <div className="form-group"><label htmlFor="plazo" className="form-label">Plazo (cuotas)</label><PlazoInput valor={plazo} onChange={v=>cambiar('plazo',v)}/></div>
 <div className="form-group"><span className="form-label">Capital disponible</span><strong>{money(disponible)}</strong></div></div>
 <p className="page-subtitle">TEA: 30 % · Cuotas cada 30 días · {agencia} · {asesor}</p></section>
 {datosManuales.tipo==='ruc20'&&<p className="page-subtitle">Representante: {datosManuales.nombres} {datosManuales.apellidos} · DNI {datosManuales.representante_dni}</p>}
 {!situacion.elegible&&<p className="alert alert-warning">No se puede otorgar un nuevo préstamo por atrasos, historial pendiente o capital insuficiente.</p>}
 <div className="loan-actions"><button className="btn btn-secondary" onClick={onRevisarCliente}>Volver</button><button className="btn btn-primary" disabled={!!validar()} onClick={()=>{const mensaje=validar();if(mensaje)setError(mensaje);else{setError('');setRevisar(true);}}}>Ver cronograma →</button></div></>:
 <><section className="card"><h2>Resumen del préstamo</h2><dl className="loan-meta"><div><dt>Monto</dt><dd>{money(Number(monto))}</dd></div><div><dt>Plazo</dt><dd>{plazo} cuotas de 30 días</dd></div><div><dt>Fecha</dt><dd>{fecha.split('-').reverse().join('/')}</dd></div><div><dt>Capital después del préstamo</dt><dd>{money(Number(situacion.capital_pendiente)+Number(monto))}</dd></div></dl></section>
 <section className="card schedule-card"><h2>Cronograma de pagos</h2><div className="table-wrapper"><table><thead><tr><th>N.º</th><th>Vencimiento</th><th>Cuota</th><th>Interés</th><th>Capital</th><th>Saldo</th></tr></thead><tbody>{cuotas.map(c=><tr key={c.numero_cuota}><td>{c.numero_cuota}</td><td>{formatFecha(c.fecha_vencimiento)}</td><td>{money(c.cuota_total)}</td><td>{money(c.interes)}</td><td>{money(c.amortizacion)}</td><td>{money(c.saldo)}</td></tr>)}</tbody><tfoot><tr><td colSpan={2}>Total</td><td>{money(cuotas.reduce((s,c)=>s+c.cuota_total,0))}</td><td>{money(cuotas.reduce((s,c)=>s+c.interes,0))}</td><td>{money(cuotas.reduce((s,c)=>s+c.amortizacion,0))}</td><td>{money(0)}</td></tr></tfoot></table></div>
 <div className="loan-actions"><button className="btn btn-secondary" disabled={busy} onClick={()=>setRevisar(false)}>Volver para corregir</button><button id="btn-confirmar-prestamo" className="btn btn-primary" disabled={busy||!!validar()} onClick={()=>void confirmar()}>{busy?'Guardando…':'Confirmar préstamo'}</button></div></section></>}
 </div>;
}
