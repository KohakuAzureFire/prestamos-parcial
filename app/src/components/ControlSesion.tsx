'use client';
import {useEffect} from 'react';
import {cerrarSesion} from '@/lib/sesion';
export interface SesionPanel {ok:boolean;vence:string;servidor:string;motivo?:string}

// Sin reloj por segundo ni sondeos permanentes. Solo se envía actividad real.
export default function ControlSesion({usuario,sesion}:{usuario:string;sesion:SesionPanel}){
 useEffect(()=>{
  let activo=true,pendiente=false,enviando=false,saliendo=false;
  let limite=Date.now()+Math.max(0,Date.parse(sesion.vence)-Date.parse(sesion.servidor));
  let expiracion:ReturnType<typeof setTimeout>;
  const terminar=(motivo:string)=>{if(!saliendo&&activo){saliendo=true;void cerrarSesion(motivo);}};
  const programar=()=>{clearTimeout(expiracion);expiracion=setTimeout(()=>void consultar(),Math.max(0,limite-Date.now())+100);};
  const consultar=async()=>{
   if(enviando||saliendo||!activo)return;
   enviando=true;const renovar=pendiente;
   try{
    const response=await fetch('/api/sesion',renovar?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accion:'actividad'}),signal:AbortSignal.timeout(6000)}:{cache:'no-store',signal:AbortSignal.timeout(6000)});
    const estado=await response.json() as SesionPanel;
    if(!activo)return;
    if(response.status===401){terminar(estado.motivo||'invalida');return;}
    if(!response.ok)throw new Error('sesion');
    if(renovar)pendiente=false;
    limite=Date.now()+Math.max(0,Date.parse(estado.vence)-Date.parse(estado.servidor));programar();
   }catch{if(activo){clearTimeout(expiracion);expiracion=setTimeout(()=>void consultar(),15000);}}
   finally{enviando=false;}
  };
  const actividad=(event:Event)=>{if(event.isTrusted)pendiente=true;};
  const volver=()=>{if(document.visibilityState==='visible'&&Date.now()>=limite)void consultar();};
  const eventos=['pointerdown','keydown','scroll','touchstart'];
  eventos.forEach(e=>window.addEventListener(e,actividad,{passive:true,capture:true}));
  document.addEventListener('visibilitychange',volver);
  programar();
  const latido=setInterval(()=>{if(pendiente&&document.visibilityState==='visible')void consultar();},60000);
  return()=>{activo=false;clearTimeout(expiracion);clearInterval(latido);eventos.forEach(e=>window.removeEventListener(e,actividad,true));document.removeEventListener('visibilitychange',volver);};
 },[usuario,sesion.vence,sesion.servidor]);
 return null;
}
