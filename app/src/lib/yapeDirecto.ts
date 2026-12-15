import type { Orden } from "./mpOrden";

// UUID v8 para distinguir una reserva directa de un QR v4, incluso antes
// de recibir el identificador de Mercado Pago. Conserva 122 bits aleatorios.
export const esDirecto = (clave?: string) => clave?.[14] === "8";
export function claveDirecta() {
  const id = crypto.randomUUID();
  return id.slice(0, 14) + "8" + id.slice(15);
}

export type DatosYape = { celular: string; token: string };
export function datosValidos(celular: unknown, token: unknown) {
  return (
    typeof celular === "string" &&
    /^9\d{8}$/.test(celular) &&
    typeof token === "string" &&
    /^[a-zA-Z0-9_-]{16,128}$/.test(token)
  );
}

export function ordenDirecta(
  clave: string,
  monto: string,
  email: string,
  datos: DatosYape,
) {
  return {
    type: "online",
    processing_mode: "automatic",
    external_reference: clave,
    total_amount: monto,
    payer: {
      email,
      entity_type: "individual",
      phone: { area_code: "51", number: datos.celular },
    },
    items: [{ title: "Abono de préstamo", unit_price: monto, quantity: 1 }],
    transactions: {
      payments: [
        {
          amount: monto,
          payment_method: {
            id: "yape",
            type: "debit_card",
            token: datos.token,
          },
        },
      ],
    },
  };
}

export function coincideYape(
  o: Orden & { live_mode?: boolean },
  clave: string,
  importe: number,
) {
  return (
    /^ORD[A-Z0-9]+$/.test(o.id) &&
    !o.id.startsWith("ORDTST") &&
    o.live_mode !== false &&
    !!o.user_id &&
    o.currency === "PEN" &&
    o.external_reference === clave &&
    esDirecto(clave) &&
    Number(o.total_amount) === importe
  );
}

// Las respuestas de Orders pueden incluir datos personales incluso dentro de details.
const motivos = new Map(Object.entries({
  invalid_transaction_amount: "Mercado Pago rechazó el importe de este pago con Yape. Revisa los movimientos y elige otro medio si no hubo cargo. No aumentes el abono para reintentar.",
  invalid_total_amount: "El total enviado no coincide con el importe del pago. Revisa la integración.",
  invalid_amount: "Mercado Pago no admitió el importe enviado.",
  invalid_email: "Revisa el correo del pagador.",
  invalid_payer_email: "Revisa el correo del pagador.",
  invalid_phone_number: "Revisa el celular asociado a Yape.",
  invalid_token: "Mercado Pago rechazó el token de pago. Verifica el movimiento antes de generar otro código.",
  invalid_payment_method: "Mercado Pago no admitió el medio de pago enviado.",
  invalid_credentials: "Revisa las credenciales de la integración.",
  forbidden: "Mercado Pago no autorizó esta operación para la cuenta.",
  required_properties: "Faltan datos obligatorios en la solicitud.",
  unsupported_properties: "La solicitud incluye datos que Mercado Pago no admite.",
  property_type: "Un dato de la solicitud tiene un tipo incorrecto.",
  property_value: "Mercado Pago no admite un valor de la solicitud.",
  invalid_properties: "Mercado Pago detectó datos con formato incorrecto.",
  operation_not_supported: "Mercado Pago no admite esta operación.",
  usage_quota_exceeded: "Se alcanzó el límite de solicitudes.",
  idempotency_key_already_used: "Esta solicitud ya se envió. Consulta el pago anterior.",
  failed: "Mercado Pago no pudo procesar la solicitud.",
}));

export function rechazoYape(res: Response, body: unknown) {
  const codigos = new Set<string>();
  const campos = new Set<string>();
  const revisar = (dato: unknown, nivel = 0): void => {
    if (nivel > 4 || dato == null) return;
    if (Array.isArray(dato)) {
      for (const item of dato.slice(0, 8)) revisar(item, nivel + 1);
    } else if (typeof dato === "object") {
      const obj = dato as Record<string, unknown>;
      for (const k of ["errors", "error", "cause", "code", "details", "message", "field", "path"])
        revisar(obj[k], nivel + 1);
    } else if (typeof dato === "string") {
      if (motivos.has(dato)) codigos.add(dato);
      for (const [patron, nombre] of [
        [/\bemail\b/i, "correo"],
        [/\b(phone|area_code|phone_number)\b/i, "celular"],
        [/\b(total_amount|amount|unit_price)\b/i, "importe"],
        [/\btoken\b/i, "token de pago"],
        [/\bpayment_method\b/i, "medio de pago"],
      ] as const) {
        if (patron.test(dato)) campos.add(nombre);
      }
    }
  };
  revisar(body);
  const codigo = [...codigos].find(c => c !== "failed") ?? [...codigos][0];
  const motivo = res.status === 401 || res.status === 403
    ? "Mercado Pago no autorizó la solicitud. Revisa la cuenta y sus credenciales."
    : (codigo && motivos.get(codigo)) ||
      "Mercado Pago rechazó la solicitud sin un motivo identificado. Revisa los movimientos antes de reintentar.";
  const id = res.headers.get("x-request-id") ?? "";
  const referencia = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ? id : undefined;
  console.warn("Yape: solicitud rechazada", { status: res.status, codigo, campos: [...campos], referencia });
  return motivo + (campos.size ? " Datos señalados por Mercado Pago: " + [...campos].join(", ") + "." : "") +
    " (MP " + res.status + (codigo ? " · " + codigo : "") +
    (referencia ? " · Ref. " + referencia.slice(0, 8) : "") + ")";
}
