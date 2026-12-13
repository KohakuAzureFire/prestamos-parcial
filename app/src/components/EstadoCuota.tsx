import type {CuotaVisible} from '@/lib/examenFinal';
import {fechaCorta} from '@/lib/operaciones';

const estados: Record<string,string> = {
  morosa:'Morosa', vence_hoy:'Vence hoy', vence_semana:'Vence esta semana',
  pagada:'Cuota pagada', vigente:'Vigente',
};

export default function EstadoCuota({cuota,parcial,judicial}:{
  cuota:CuotaVisible; parcial?:boolean; judicial?:boolean;
}) {
  return <>
    <span className={'cuota-status status-'+cuota.color}>{estados[cuota.estado] ?? cuota.estado}</span>
    {parcial && <small>Pago parcial</small>}
    {judicial && <small>Préstamo judicial · Mora detenida</small>}
    {cuota.pausa_hasta && <small>Mora suspendida hasta {fechaCorta(cuota.pausa_hasta)}</small>}
  </>;
}
