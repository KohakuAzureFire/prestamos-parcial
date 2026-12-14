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
