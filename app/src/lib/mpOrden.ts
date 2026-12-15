import { createHmac, timingSafeEqual } from "node:crypto";

export function firmaValida(req: Request, id: string, secret: string) {
  const rid = req.headers.get("x-request-id");
  const parts = Object.fromEntries(
    (req.headers.get("x-signature") || "")
      .split(",")
      .map((v) => v.trim().split("=")),
  );
  if (
    !secret ||
    !rid ||
    !/^ORD[A-Z0-9]+$/i.test(id) ||
    !/^\d{10}(\d{3})?$/.test(parts.ts) ||
    !/^[a-f0-9]{64}$/i.test(parts.v1)
  )
    return false;
  const time = Number(parts.ts) * (parts.ts.length === 10 ? 1000 : 1);
  if (Math.abs(Date.now() - time) > 300000) return false;
  const manifest =
    "id:" + id.toLowerCase() + ";request-id:" + rid + ";ts:" + parts.ts + ";";
  return timingSafeEqual(
    createHmac("sha256", secret).update(manifest).digest(),
    Buffer.from(parts.v1, "hex"),
  );
}

type Pago = {
  id: string;
  amount: string;
  paid_amount?: string;
  status: string;
  status_detail: string;
  date_approved?: string;
  payment_method?: { id: string; type?: string };
};
export type Orden = {
  config?: { online?: { retries?: { allowed?: boolean } } };
  id: string;
  external_reference: string;
  user_id: string;
  currency: string;
  total_amount: string;
  total_paid_amount?: string;
  status: string;
  status_detail: string;
  checkout_url: string;
  created_date: string;
  last_updated_date: string;
  transactions?: { payments?: Pago[]; refunds?: unknown[] };
};
const lima = (date: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(
    new Date(date),
  );
function sinMovimiento(o: Orden) {
  return (
    Number(o.total_paid_amount ?? 0) === 0 &&
    !o.transactions?.refunds?.length &&
    (o.transactions?.payments ?? []).every(
      (p) =>
        Number(p.paid_amount ?? 0) === 0 &&
        [
          "created",
          "action_required",
          "expired",
          "failed",
          "rejected",
          "canceled",
          "cancelled",
        ].includes(p.status),
    )
  );
}

export function cancelable(o: Orden) {
  return ["created", "action_required"].includes(o.status) && sinMovimiento(o);
}

// Para liberar una orden en revisión: Mercado Pago debe informar un cierre definitivo,
// sin importe cobrado, sin pagos aprobados o en curso y sin reembolsos.
const finales = ["failed", "rejected", "expired", "canceled", "cancelled"];
export function cerradaSinDinero(o: Orden) {
  const pagos = o.transactions?.payments ?? [];
  return (
    finales.includes(o.status) &&
    !(o.status === "failed" && o.config?.online?.retries?.allowed) &&
    Number(o.total_paid_amount ?? 0) === 0 &&
    !o.transactions?.refunds?.length &&
    pagos.every((p) => finales.includes(p.status) && p.status_detail !== "accredited")
  );
}

export function evaluar(o: Orden) {
  const pagos = o.transactions?.payments || [];
  const pagados = pagos.filter(
    (p) => p.status === "processed" && p.status_detail === "accredited",
  );
  // Un intento rechazado no basta si la orden sigue abierta a reintentos.
  if (
    ["expired", "canceled", "cancelled"].includes(o.status) ||
    (o.status === "failed" &&
      !o.config?.online?.retries?.allowed &&
      pagos.every((p) =>
        ["failed", "rejected", "expired", "canceled", "cancelled"].includes(
          p.status,
        ),
      ))
  ) {
    return { accion: sinMovimiento(o) ? "cancelar" : "revisar" };
  }
  if (o.status !== "processed" || o.status_detail !== "accredited") return null;
  const p = pagados[0];
  if (
    !p ||
    pagados.length !== 1 ||
    !p.id ||
    !p.payment_method?.id ||
    o.currency !== "PEN" ||
    Number(p.amount) !== Number(o.total_amount) ||
    Number(p.paid_amount ?? p.amount) !== Number(o.total_amount) ||
    Number(o.total_paid_amount ?? p.amount) !== Number(o.total_amount) ||
    o.transactions?.refunds?.length
  )
    return { accion: "revisar" };
  // No inferir la fecha contable de una actualización posterior al día de creación.
  if (!p.date_approved && lima(o.created_date) !== lima(o.last_updated_date))
    return { accion: "revisar" };
  return {
    accion: "acreditar",
    transaccion: p.id,
    fecha: p.date_approved || o.last_updated_date,
    importe: o.total_amount,
    moneda: o.currency,
    vendedor: String(o.user_id),
    medio: p.payment_method.id === "yape" ? "yape" : "mercadopago",
  };
}

// El catálogo de la cuenta puede omitir medios que sí ofrece Checkout Pro.
export function limiteYape(medios: unknown, importe: number) {
  if (!Array.isArray(medios)) return null;
  const yape = medios.find((m) => m?.id === "yape");
  if (!yape) return null;
  if (yape.status === "inactive")
    return "Yape no está activo para esta cuenta.";
  const min = Number(yape.min_allowed_amount),
    max = Number(yape.max_allowed_amount);
  if (min > 0 && importe < min)
    return (
      "El mínimo de Yape para esta cuenta es S/ " +
      min.toFixed(2) +
      ". Cambia el importe o el medio."
    );
  if (max > 0 && importe > max)
    return "El máximo de Yape para esta cuenta es S/ " + max.toFixed(2) + ".";
  return null;
}

const detalles = new Map(Object.entries({
  bad_filled_card_data: "Datos de tarjeta incorrectos",
  invalid_card_token: "Token de tarjeta inválido o vencido",
  high_risk: "Rechazo por seguridad",
  rejected_by_issuer: "Rechazo del emisor",
  required_call_for_authorize: "El banco requiere autorización",
  max_attempts_exceeded: "Se alcanzó el límite de intentos",
  card_disabled: "Tarjeta deshabilitada",
  insufficient_amount: "Fondos insuficientes",
  amount_limit_exceeded: "El importe supera el límite permitido",
  invalid_installments: "Configuración de cuotas inválida",
  processing_error: "Error de procesamiento",
  pending_waiting_payment: "Pendiente de pago",
  pending_waiting_transfer: "Esperando la transferencia",
  pending_review_manual: "En revisión por Mercado Pago",
  in_process: "Esperando confirmación",
  waiting_capture: "Autorizado, pendiente de captura",
  partially_refunded: "Reembolso parcial",
}));

function describir({ status, status_detail }: Pick<Orden, "status" | "status_detail">) {
  const estado = new Map(Object.entries({
    created: "Creada",
    processing: "En proceso",
    processed: "Procesada",
    action_required: "Requiere acción",
    rejected: "Rechazada",
    failed: "Fallida",
    canceled: "Cancelada",
    cancelled: "Cancelada",
    expired: "Vencida",
    refunded: "Reembolsada",
  })).get(status) ?? "Estado sin identificar";
  const texto = detalles.get(status_detail);
  if (texto) return estado + " · " + texto + " (" + status_detail + ")";
  return ["failed", "rejected"].includes(status)
    ? estado + " · Motivo no especificado"
    : estado;
}

function etiquetaMedio(medio: Pago["payment_method"]) {
  if (medio?.id === "yape") return "Yape · ";
  if (medio?.id === "pagoefectivo_atm") return "PagoEfectivo · ";
  if (medio?.id === "paycash") return "PayCash · ";
  if (medio?.type === "debit_card") return "Tarjeta de débito · ";
  if (medio?.type === "credit_card") return "Tarjeta de crédito · ";
  if (medio?.type === "bank_transfer") return "Transferencia · ";
  return "";
}

// Solo etiquetas conocidas: el objeto del proveedor puede incluir datos del pagador.
export function diagnostico(o: Orden) {
  return {
    orden: describir(o),
    intentos: (o.transactions?.payments ?? []).map((p) =>
      etiquetaMedio(p.payment_method) + describir(p)
    ),
  };
}
