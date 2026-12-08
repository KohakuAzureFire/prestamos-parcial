'use client';
import {useEffect} from 'react';import {useRouter} from 'next/navigation';
export default function ActualizarCartera(){const router=useRouter();useEffect(()=>{
 // Actualiza al volver a la pestaña, sin recargar la tabla cada minuto.
 const volver=()=>{if(document.visibilityState==='visible'&&!document.activeElement?.closest('form')&&document.body.dataset.borrador!=='true')router.refresh();};
 document.addEventListener('visibilitychange',volver);return()=>document.removeEventListener('visibilitychange',volver);
},[router]);return null;}
