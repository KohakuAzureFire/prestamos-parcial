import type {CuotaVisible} from './examenFinal';

// El color del préstamo en la cartera es el de su cuota más urgente.
const prioridad = ['morosa', 'vence_hoy', 'vence_semana', 'vigente'] as const;

export const estadosPrestamo: Record<string, {color: string; texto: string; leyenda: string}> = {
  morosa: {color: 'rojo', texto: 'Moroso', leyenda: 'Moroso: tiene una cuota vencida sin pagar'},
  vence_hoy: {color: 'amarillo', texto: 'Vence hoy', leyenda: 'Vence hoy'},
  vence_semana: {color: 'verde', texto: 'Vence esta semana', leyenda: 'Vence esta semana'},
  vigente: {color: 'blanco', texto: 'Vigente', leyenda: 'Vigente: vence más adelante'},
  pagada: {color: 'negro', texto: 'Pagado', leyenda: 'Pagado'},
};

const centimos = (n: number) => Math.round(Number(n) * 100);

export function resumenPrestamo(cuotas: CuotaVisible[]) {
  const pendientes = cuotas.filter(q => q.estado !== 'pagada');
  const estado = prioridad.find(e => pendientes.some(q => q.estado === e)) ?? 'pagada';
  const principal = pendientes.find(q => q.estado === estado) ?? cuotas[cuotas.length - 1];
  const saldo = pendientes.reduce((t, q) => t + centimos(q.pendiente), 0) / 100;
  const mora = pendientes.reduce((t, q) => t + centimos(q.mora_pendiente ?? 0), 0) / 100;
  return {
    estado,
    ...estadosPrestamo[estado],
    principal,
    saldo,
    mora,
    pausa_hasta: estado === 'pagada' ? null : principal?.pausa_hasta ?? null,
  };
}

const dia = 86_400_000;
const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta + 'T00:00:00Z') - Date.parse(desde + 'T00:00:00Z')) / dia);

// Explica en palabras por qué el préstamo tiene su color.
export function situacionPrestamo(r: ReturnType<typeof resumenPrestamo>, hoy: string, fecha: (f: string) => string) {
  const q = r.principal;
  if (r.estado === 'pagada' || !q) return {texto: 'Sin deuda a la fecha', nota: ''};
  const venc = q.fecha_vencimiento.slice(0, 10);
  const n = 'Cuota ' + q.numero_cuota;
  if (r.estado === 'morosa') {
    const d = diasEntre(venc, hoy);
    return {texto: n + ' vencida el ' + fecha(venc), nota: d === 1 ? '1 día de atraso' : d + ' días de atraso'};
  }
  if (r.estado === 'vence_hoy') return {texto: n + ' vence hoy', nota: ''};
  const d = diasEntre(hoy, venc);
  return {texto: n + ' vence el ' + fecha(venc), nota: d === 1 ? 'Falta 1 día' : 'Faltan ' + d + ' días'};
}
