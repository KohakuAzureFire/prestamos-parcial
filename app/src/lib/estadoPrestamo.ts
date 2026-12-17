import type {CuotaVisible} from './examenFinal';

// El color del préstamo en la cartera es el de su cuota más urgente.
const prioridad = ['morosa', 'vence_hoy', 'vence_semana', 'vigente'] as const;

export const estadosPrestamo: Record<string, {color: string; texto: string}> = {
  morosa: {color: 'rojo', texto: 'Moroso'},
  vence_hoy: {color: 'amarillo', texto: 'Vence hoy'},
  vence_semana: {color: 'verde', texto: 'Vence esta semana'},
  vigente: {color: 'blanco', texto: 'Vigente'},
  pagada: {color: 'negro', texto: 'Pagado'},
};

const centimos = (n: number) => Math.round(Number(n) * 100);

export function resumenPrestamo(cuotas: CuotaVisible[]) {
  const pendientes = cuotas.filter(q => q.estado !== 'pagada');
  const estado = prioridad.find(e => pendientes.some(q => q.estado === e)) ?? 'pagada';
  const principal = pendientes.find(q => q.estado === estado) ?? cuotas[cuotas.length - 1];
  const cuenta = (e: string) => pendientes.filter(q => q.estado === e).length;
  const partes = [
    [cuenta('morosa'), 'morosa', 'morosas'],
    [cuenta('vence_hoy'), 'vence hoy', 'vencen hoy'],
    [cuenta('vence_semana'), 'vence esta semana', 'vencen esta semana'],
    [cuenta('vigente'), 'vigente', 'vigentes'],
  ].filter(([n]) => Number(n) > 0).map(([n, uno, varios]) => n + ' ' + (n === 1 ? uno : varios));
  const detalle = pendientes.length > 1
    ? pendientes.length + ' cuotas pendientes: ' + partes.join(', ')
    : pendientes.length === 0 ? (cuotas.length === 1 ? '1 cuota pagada' : cuotas.length + ' cuotas pagadas') : '';
  const saldo = pendientes.reduce((t, q) => t + centimos(q.pendiente), 0) / 100;
  return {
    estado,
    ...estadosPrestamo[estado],
    principal,
    detalle,
    saldo,
    pausa_hasta: estado === 'pagada' ? null : principal?.pausa_hasta ?? null,
    orden: estado === 'pagada' ? prioridad.length : prioridad.indexOf(estado),
  };
}
