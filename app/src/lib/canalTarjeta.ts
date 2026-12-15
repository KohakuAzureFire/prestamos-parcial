// Una reserva conserva su canal al recargar la caja. QR usa v4 y Yape v8.
// UUIDv7: 48 bits de tiempo en ms, versión 7 y 74 bits aleatorios.
export const esTarjeta = (clave?: string) => clave?.[14] === "7";
export function claveTarjeta() {
  const tiempo = Date.now().toString(16).padStart(12, "0");
  return tiempo.slice(0, 8) + "-" + tiempo.slice(8) + "-7" + crypto.randomUUID().slice(15);
}

export function filtrosTarjeta(catalogo: unknown, monto: number) {
  if (!Array.isArray(catalogo)) return null;
  const excluir = new Set(["account_money"]);
  const ids = new Set<string>();
  let disponible = false;
  for (const metodo of catalogo) {
    const tipo = metodo?.payment_type_id;
    if (metodo?.id === "yape") {
      // Yape puede figurar como debit_card.
      ids.add("yape");
    } else if (tipo === "credit_card" || tipo === "debit_card") {
      if (metodo.status === "active" &&
          !(Number(metodo.min_allowed_amount) > monto) &&
          !(Number(metodo.max_allowed_amount) > 0 && Number(metodo.max_allowed_amount) < monto))
        disponible = true;
    } else if (typeof tipo === "string" && tipo) {
      excluir.add(tipo === "digital_wallet" ? "wallet" : tipo);
    }
  }
  if (!disponible) return null;
  return {
    not_allowed_types: [...excluir].sort(),
    ...(ids.size ? { not_allowed_ids: [...ids] } : {}),
  };
}
