'use client';

import {useEffect} from 'react';
import {useRouter} from 'next/navigation';

export default function ActualizarCartera(){
  const router=useRouter();
  useEffect(()=>{
    // Agrupar cambios rápidos de pestaña, conservando la última actualización.
    let timer: ReturnType<typeof setTimeout>;
    function volver(){
      clearTimeout(timer);
      if (document.visibilityState!=='visible') return;
      timer=setTimeout(()=>{
        if (!document.activeElement?.closest('form') && document.body.dataset.borrador!=='true'
            && !document.querySelector('.simple-loan-search[aria-busy="true"]')) router.refresh();
      },150);
    }
    document.addEventListener('visibilitychange',volver);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',volver);
    };
  },[router]);
  return null;
}
