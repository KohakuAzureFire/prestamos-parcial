// Todas las cantidades se comparan en céntimos enteros.
export function saldoCobrable(saldo: number) {
  return saldo >= 100 || (saldo >= 0 && saldo % 10 === 0);
}

// Lo que quede tras un abono debe poder pagarse después: cero, múltiplo de S/ 0,10 (efectivo)
// o al menos S/ 1,50, el mínimo de Yape. Así no quedan saldos como S/ 1,07 sin medio posible.
export const RESTO_DIGITAL = 150;
export function restoCobrable(resto: number) {
  return resto >= 0 && (resto % 10 === 0 || resto >= RESTO_DIGITAL);
}

type LineaCaja = { medio: string; importe: string };

// Límites por medio en céntimos. El servidor vuelve a validarlos antes de crear la orden.
// - Yape: Mercado Pago rechazó al crear importes de S/ 1,00 a S/ 1,10; S/ 1,40 y S/ 1,50 se aprobaron.
//   Se adopta S/ 1,50 con margen. Máximo S/ 2 000 por pago.
// - Tarjeta y QR general: Mercado Pago publica S/ 1, pero se usa el mismo S/ 1,50 por prudencia
//   (en el QR el cliente también puede elegir Yape). Máximo S/ 30 000.
// - Transferencia (PagoEfectivo): S/ 25 a S/ 10 000.
const limites: Record<string, { min: number; max: number; nombre: string }> = {
  efectivo: { min: 10, max: Infinity, nombre: "Efectivo" },
  yape: { min: 150, max: 200000, nombre: "Yape" },
  tarjeta: { min: 150, max: 3000000, nombre: "Tarjeta" },
  mp: { min: 150, max: 3000000, nombre: "Pago mediante QR" },
  transferencia: { min: 2500, max: 1000000, nombre: "Transferencia" },
};
const limite = (medio: string) => limites[medio] ?? limites.mp;
export const minimoMedio = (medio: string) => limite(medio).min;
export const maximoMedio = (medio: string) => limite(medio).max;
export function soles(centimos: number) {
  const [entero, decimal] = (centimos / 100).toFixed(2).split(".");
  return "S/ " + entero.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + "," + decimal;
}
// Aviso de límites para un importe digital, o null si está dentro del rango.
export function fueraDeLimite(medio: string, centimos: number) {
  const { min, max, nombre } = limite(medio);
  if (centimos < min) return nombre + " admite desde " + soles(min) + ".";
  if (centimos > max) return "El máximo de " + nombre + " es " + soles(max) + " por pago.";
  return null;
}
type Problema = { fila: number; mensaje: string; sugerencias: number[] };

export function revisarCaja(saldo: number, lineas: LineaCaja[]): Problema | null {
  let pendiente = saldo;
  for (const [fila, {medio, importe}] of lineas.entries()) {
    const efectivo = medio === "efectivo";
    const { min: minimo, max: maximo, nombre } = limite(medio);
    const error = (mensaje: string, sugerencias: number[] = []) => ({fila, mensaje, sugerencias});
    if (!saldoCobrable(pendiente)) return error("El saldo actual requiere revisión antes de cobrar.");
    if (pendiente < minimo) return error(pendiente === 0
      ? "La deuda ya queda cubierta. Quita este abono."
      : "El saldo es menor a " + soles(minimo) + ", mínimo de " + nombre + ". Elige otro medio.");
    if (!importe || importe.endsWith(".")) return error("");
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(importe)) return error("Revisa el importe.");
    const monto = Math.round(Number(importe) * 100);
    if (monto < minimo) return error(efectivo ? "El mínimo es S/ 0,10." : fueraDeLimite(medio, monto)!);
    if (efectivo && monto % 10 !== 0) return error("En efectivo usa múltiplos de S/ 0,10.");
    if (monto > pendiente) return error("Supera el saldo disponible.");
    if (monto > maximo) return error(fueraDeLimite(medio, monto)! + " Divide el cobro en varios abonos.", [maximo]);
    const resto = pendiente - monto;
    if (!restoCobrable(resto)) {
      // Dejar un saldo pagable o liquidar exactamente, sin modificar la deuda.
      const parcial = efectivo
        ? Math.floor((pendiente - RESTO_DIGITAL) / 10) * 10
        : pendiente - RESTO_DIGITAL;
      const opciones = [parcial, pendiente].filter(n => n >= minimo && n <= maximo && (!efectivo || n % 10 === 0));
      return error(opciones.length
        ? "Quedaría " + soles(resto) + ", que no se puede pagar en efectivo ni con Yape (mínimo " +
          soles(RESTO_DIGITAL) + "). Deja un saldo pagable o cancela el total."
        : "Usa un medio digital para cancelar el saldo exacto.", opciones);
    }
    pendiente = resto;
  }
  return null;
}
