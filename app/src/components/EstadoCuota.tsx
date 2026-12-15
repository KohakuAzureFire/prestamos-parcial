import type {CuotaVisible} from '@/lib/examenFinal';
import {fechaCorta} from '@/lib/operaciones';

const estados: Record<string, {color: string; texto: string}> = {
  morosa: {color: 'rojo', texto: 'Rojo · Moroso'},
  vence_hoy: {color: 'amarillo', texto: 'Amarillo · Vence hoy'},
  vence_semana: {color: 'verde', texto: 'Verde · Vence esta semana'},
  vigente: {color: 'blanco', texto: 'Blanco · Vigente'},
  pagada: {color: 'negro', texto: 'Negro · Pagada'},
};

export function LeyendaCuotas() {
  return <div className="loan-color-legend" aria-label="Colores de préstamos">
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
