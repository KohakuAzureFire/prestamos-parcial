import type {CuotaVisible} from '@/lib/examenFinal';
import {fechaCorta} from '@/lib/operaciones';

const estados: Record<string, {color: string; texto: string}> = {
  morosa: {color: 'rojo', texto: 'Moroso'},
  vence_hoy: {color: 'amarillo', texto: 'Vence hoy'},
  vence_semana: {color: 'verde', texto: 'Vence esta semana'},
  vigente: {color: 'blanco', texto: 'Vigente'},
  pagada: {color: 'negro', texto: 'Pagada'},
};

export function LeyendaCuotas() {
  return <div className="loan-color-legend" aria-label="Estados de las cuotas">
    {Object.values(estados).map(({color, texto}) => (
      <span key={color} className={'legend-'+color}>{texto}</span>
    ))}
  </div>;
}

export function colorCuota(cuota:CuotaVisible) {
  return estados[cuota.estado]?.color ?? cuota.color;
}

export default function EstadoCuota({cuota,parcial,judicial}:{
  cuota:CuotaVisible; parcial?:boolean; judicial?:boolean;
}) {
  const estado=estados[cuota.estado]?.texto ?? cuota.estado;
  return <>
    <span className={'cuota-status status-'+colorCuota(cuota)}>{estado}</span>
    {parcial && <small>Pago parcial</small>}
    {!judicial && cuota.pausa_hasta && <small>Mora suspendida hasta {fechaCorta(cuota.pausa_hasta)}</small>}
  </>;
}
