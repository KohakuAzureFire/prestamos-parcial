// Todas las cantidades se comparan en céntimos enteros.
export function saldoCobrable(saldo: number) {
  return saldo >= 100 || (saldo >= 0 && saldo % 10 === 0);
}

type LineaCaja = { medio: string; importe: string };
type Problema = { fila: number; mensaje: string; sugerencias: number[] };

export function revisarCaja(saldo: number, lineas: LineaCaja[]): Problema | null {
  let pendiente = saldo;
  for (const [fila, {medio, importe}] of lineas.entries()) {
    const efectivo = medio === "efectivo";
    const minimo = efectivo ? 10 : 100;
    const error = (mensaje: string, sugerencias: number[] = []) => ({fila, mensaje, sugerencias});
    if (!saldoCobrable(pendiente)) return error("El saldo actual requiere revisión antes de cobrar.");
    if (pendiente < minimo) return error(pendiente === 0
      ? "La deuda ya queda cubierta. Quita este abono."
      : "El saldo es menor a S/ 1,00. Elige efectivo.");
    if (!importe || importe.endsWith(".")) return error("");
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(importe)) return error("Revisa el importe.");
    const monto = Math.round(Number(importe) * 100);
    if (monto < minimo) return error(efectivo ? "El mínimo es S/ 0,10." : "El mínimo es S/ 1,00.");
    if (efectivo && monto % 10 !== 0) return error("En efectivo usa múltiplos de S/ 0,10.");
    if (monto > pendiente) return error("Supera el saldo disponible.");
    const resto = pendiente - monto;
    if (!saldoCobrable(resto)) {
      // Dejar al menos un sol o liquidar exactamente, sin modificar la deuda.
      const parcial = efectivo ? Math.floor((pendiente - 100) / 10) * 10 : pendiente - 100;
      const opciones = [parcial, pendiente].filter(n => n >= minimo && (!efectivo || n % 10 === 0));
      return error(opciones.length
        ? "El saldo quedaría por debajo de S/ 1,00 y no se podría pagar en efectivo."
        : "Usa un medio digital para cancelar el saldo exacto.", opciones);
    }
    pendiente = resto;
  }
  return null;
}
