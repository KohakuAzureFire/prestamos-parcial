// Transferencia por banca en línea mediante Mercado Pago (PagoEfectivo).
// La clave conserva el canal al recargar la caja: QR usa v4, tarjeta v7, Yape v8 y transferencia v6.
export const esTransferencia = (clave?: string) => clave?.[14] === "6";
export function claveTransferencia() {
  const u = crypto.randomUUID();
  return u.slice(0, 14) + "6" + u.slice(15);
}

// Solo medios que el cliente paga desde su banco. PayCash (ticket) es efectivo en tiendas.
const tiposBanca = new Set(["atm", "bank_transfer"]);

type Metodo = {
  id?: string;
  payment_type_id?: string;
  status?: string;
  min_allowed_amount?: number | string;
  max_allowed_amount?: number | string;
};

export function filtrosTransferencia(catalogo: unknown, monto: number) {
  if (!Array.isArray(catalogo))
    return { filtros: null, aviso: "No se pudo leer el catálogo de Mercado Pago." };
  const excluir = new Set(["account_money"]);
  const banca: Metodo[] = [];
  for (const metodo of catalogo as Metodo[]) {
    const tipo = metodo?.payment_type_id;
    if (typeof tipo !== "string" || !tipo) continue;
    if (tiposBanca.has(tipo)) {
      if (metodo.status === "active") banca.push(metodo);
    } else excluir.add(tipo === "digital_wallet" ? "wallet" : tipo);
  }
  if (!banca.length)
    return {
      filtros: null,
      aviso: "Mercado Pago no ofrece transferencia por banca en línea para esta cuenta.",
    };
  const minimos = banca.map((m) => Number(m.min_allowed_amount) || 0);
  const disponible = banca.some(
    (m) =>
      !(Number(m.min_allowed_amount) > monto) &&
      !(Number(m.max_allowed_amount) > 0 && Number(m.max_allowed_amount) < monto),
  );
  if (!disponible) {
    const min = Math.min(...minimos);
    return {
      filtros: null,
      aviso:
        min > monto
          ? "El mínimo de la transferencia por banca en línea es S/ " +
            min.toFixed(2) +
            ". Cambia el importe o el medio."
          : "El importe supera el máximo de la transferencia por banca en línea.",
    };
  }
  return {
    filtros: { not_allowed_types: [...excluir].sort(), not_allowed_ids: ["yape"] },
    aviso: null,
  };
}

type PagoMP = {
  status?: string;
  status_detail?: string;
  payment_method?: { id?: string; type?: string };
};
// El abono solo se registra como transferencia si el pago acreditado vino de la banca.
export function pagoPorBanca(o: { transactions?: { payments?: PagoMP[] } }) {
  const pagados = (o.transactions?.payments ?? []).filter(
    (p) => p.status === "processed" && p.status_detail === "accredited",
  );
  const medio = pagados[0]?.payment_method;
  return (
    pagados.length === 1 &&
    (tiposBanca.has(medio?.type ?? "") || !!medio?.id?.startsWith("pagoefectivo"))
  );
}
