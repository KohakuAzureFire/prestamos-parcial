import type {CuotaVisible} from '@/lib/examenFinal';
import {fechaCorta} from '@/lib/operaciones';

const estados: Record<string,string> = {
  morosa:'Morosa', vence_hoy:'Vence hoy', vence_semana:'Vence esta semana',
  pagada:'Cuota pagada', vigente:'Vigente',
};

// La base devuelve negro tanto para vigentes como para pagadas.
export function colorCuota(cuota:CuotaVisible) {
  return cuota.estado==='vigente' ? 'blanco' : cuota.color;
}

export default function EstadoCuota({cuota,parcial,judicial}:{
  cuota:CuotaVisible; parcial?:boolean; judicial?:boolean;
}) {
  const estado=judicial && cuota.estado==='morosa' ? 'Moroso' : estados[cuota.estado] ?? cuota.estado;
  return <>
    <span className={'cuota-status status-'+colorCuota(cuota)}>{estado}</span>
    {parcial && <small>Pago parcial</small>}
    {judicial && <small className="judicial-note">Judicial · Mora detenida</small>}
    {!judicial && cuota.pausa_hasta && <small>Mora suspendida hasta {fechaCorta(cuota.pausa_hasta)}</small>}
  </>;
}
