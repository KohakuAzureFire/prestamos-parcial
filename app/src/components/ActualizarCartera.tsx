'use client';
import {useEffect} from 'react';import {useRouter} from 'next/navigation';
export default function ActualizarCartera(){const router=useRouter();useEffect(()=>{const tick=()=>{if(document.visibilityState==='visible'&&!document.activeElement?.closest('form')&&document.body.dataset.borrador!=='true')router.refresh();};const id=setInterval(tick,60000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(id);document.removeEventListener('visibilitychange',tick);};},[router]);return null;}
