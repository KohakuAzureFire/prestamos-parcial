'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useTransition, type FormEvent} from 'react';

const ruta = '/dashboard/prestamos';

export default function BuscarPrestamo({busqueda}:{busqueda:string}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();

  function buscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;
    const termino = String(new FormData(event.currentTarget).get('busqueda') ?? '').trim();
    iniciar(() => {
      if (termino === busqueda) router.refresh();
      else router.push(termino ? ruta + '?' + new URLSearchParams({busqueda:termino}) : ruta, {scroll:false});
    });
  }

  return <form method="get" action={ruta} className="simple-loan-search" onSubmit={buscar} aria-busy={pendiente}>
    <div className="form-group">
      <label className="form-label" htmlFor="buscar-final">Buscar préstamo</label>
      <input id="buscar-final" name="busqueda" className="form-input" defaultValue={busqueda}
        maxLength={11} placeholder="DNI, RUC o código del préstamo"/>
    </div>
    <div className="action-group">
      <button disabled={pendiente} className="btn btn-primary">{pendiente?'Buscando…':'Buscar'}</button>
      <button disabled={pendiente} className="btn btn-secondary" type="button"
        onClick={()=>iniciar(()=>router.refresh())}>Actualizar</button>
      {busqueda && <Link prefetch={false} className="btn btn-secondary" href={ruta}>Volver a mi cartera</Link>}
    </div>
  </form>;
}
