'use client';
import {useState} from 'react';
import {validarRuc} from '@/lib/ruc';
import type {DatosManuales,RelojPruebas} from '@/lib/examenFinal';
import FormularioPrestamo from './FormularioPrestamo';
import {useBorradorGuard} from '@/lib/useBorradorGuard';
const inicial:DatosManuales={tipo:'dni',documento:'',nombres:'',apellidos:'',razon_social:'',representante_dni:''};
export default function PrestamoManual({reloj}:{reloj:RelojPruebas}){
 const [datos,setDatos]=useState<DatosManuales>(inicial),[condicionesActivas,setCondicionesActivas]=useState(false),[error,setError]=useState(''),[condiciones,setCondiciones]=useState({monto:'',plazo:'0',fecha:reloj.fecha});
 const empresa=datos.tipo==='ruc20';
 useBorradorGuard(!condicionesActivas&&Object.entries(datos).some(([k,v])=>k!=='tipo'&&!!v),!condicionesActivas);
 const documentoValido=datos.tipo==='dni'?/^\d{8}$/.test(datos.documento):validarRuc(datos.documento)&&datos.documento.startsWith(datos.tipo==='ruc10'?'10':'20');
 function cambiar(campo:keyof DatosManuales,valor:string){setDatos(d=>({...d,[campo]:valor}));setError('');}
 function continuar(){setError('');
  if(!documentoValido){setError('Revisa el DNI o RUC y su dígito verificador.');return;}
  if(!/\p{L}/u.test(datos.nombres)||!/\p{L}/u.test(datos.apellidos)||!/^[\p{L} .'-]{2,100}$/u.test(datos.nombres.trim())||!/^[\p{L} .'-]{2,120}$/u.test(datos.apellidos.trim())){setError('Completa nombres y apellidos con letras.');return;}
  if(empresa&&(!/^\d{8}$/.test(datos.representante_dni)||datos.razon_social.trim().length<2)){setError('Completa razón social y DNI del representante.');return;}
  setCondicionesActivas(true);
 }
 if(condicionesActivas)return <FormularioPrestamo cliente={{id:'',dni:empresa?null:datos.tipo==='dni'?datos.documento:datos.documento.slice(2,10),nombres:empresa?datos.razon_social:datos.nombres,apellidos:empresa?'':datos.apellidos}} datosManuales={datos} reloj={reloj} condicionesIniciales={condiciones} onCondicionesCambio={c=>setCondiciones({...c,fecha:c.fecha||reloj.fecha})} onRevisarCliente={()=>setCondicionesActivas(false)}/>;
 return <div className="loan-page animate-fade-in"><div className="page-heading"><div><h1>Registrar nuevo préstamo</h1><p>Datos del cliente</p></div></div><ol className="loan-stepper" aria-label="Pasos del préstamo">{['Cliente','Condiciones','Cronograma'].map((v,i)=><li key={v} className={i===0?'current':''} aria-current={i===0?'step':undefined}><span>{i+1}</span><div>{v}</div></li>)}</ol>
 <form onSubmit={e=>{e.preventDefault();void continuar();}}><section className="card"><h2>Identificación</h2><div className="loan-fields-grid"><div className="form-group"><label htmlFor="manual-tipo" className="form-label">Tipo de documento</label><select id="manual-tipo" className="form-input" value={datos.tipo} onChange={e=>{setDatos({...inicial,tipo:e.target.value as DatosManuales['tipo']});setError('');}}><option value="dni">Persona · DNI</option><option value="ruc10">Negocio · RUC 10</option><option value="ruc20">Empresa · RUC 20</option></select></div><div className="form-group"><label htmlFor="manual-documento" className="form-label">{datos.tipo==='dni'?'DNI':'RUC'}</label><input id="manual-documento" className="form-input" inputMode="numeric" maxLength={datos.tipo==='dni'?8:11} value={datos.documento} onChange={e=>{if(/^\d*$/.test(e.target.value))cambiar('documento',e.target.value);}} required/></div></div></section>
 <section className="card"><h2>{empresa?'Empresa y representante':'Datos personales'}</h2><div className="loan-fields-grid">{empresa&&<><div className="form-group"><label htmlFor="manual-razon" className="form-label">Razón social</label><input id="manual-razon" className="form-input" value={datos.razon_social} maxLength={200} onChange={e=>cambiar('razon_social',e.target.value)} required/></div><div className="form-group"><label htmlFor="manual-representante" className="form-label">DNI del representante</label><input id="manual-representante" className="form-input" inputMode="numeric" maxLength={8} value={datos.representante_dni} onChange={e=>{if(/^\d*$/.test(e.target.value))cambiar('representante_dni',e.target.value);}} required/></div></>}
 <div className="form-group"><label htmlFor="manual-nombres" className="form-label">{empresa?'Nombres del representante':'Nombres'}</label><input id="manual-nombres" className="form-input" value={datos.nombres} maxLength={100} onChange={e=>cambiar('nombres',e.target.value)} required/></div><div className="form-group"><label htmlFor="manual-apellidos" className="form-label">{empresa?'Apellidos del representante':'Apellidos'}</label><input id="manual-apellidos" className="form-input" value={datos.apellidos} maxLength={120} onChange={e=>cambiar('apellidos',e.target.value)} required/></div></div><p className="page-subtitle">Registro manual. Los datos se guardan al confirmar el préstamo.</p></section>
 {error&&<p role="alert" className="alert alert-error">{error}</p>}<div className="loan-actions loan-actions-end"><button className="btn btn-primary">Continuar a condiciones</button></div></form></div>;
}
