import type { Orden } from "./mpOrden";

export type Intento = {
  prestamo: string;
  importe: string;
  celular: string;
  clave: string;
};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function intentoValido(d: Intento, saldo: number) {
  return (
    typeof d?.clave === "string" &&
    uuid.test(d.clave) &&
    typeof d.prestamo === "string" &&
    uuid.test(d.prestamo) &&
    typeof d.celular === "string" &&
    /^11111111[1-8]$/.test(d.celular) &&
    typeof d.importe === "string" &&
    /^\d{1,10}\.\d{2}$/.test(d.importe) &&
    Number(d.importe) >= 1 &&
    Number(d.importe) <= saldo &&
    (saldo - Number(d.importe) >= 1 || (Math.round(saldo*100)-Math.round(Number(d.importe)*100)) % 10 === 0)
  );
}

// Solo datos de prueba publicados por Mercado Pago. Nunca recibir un OTP del navegador.
export async function probarYape(d: Intento, saldo: number, enviar = fetch) {
  if (!intentoValido(d, saldo)) throw Error("Solicitud inválida");
  const pk = process.env.MP_YAPE_TEST_PUBLIC_KEY?.trim();
  const token = process.env.MP_YAPE_TEST_ACCESS_TOKEN?.trim();
  if (!pk || !token || token === process.env.MERCADOPAGO_ACCESS_TOKEN?.trim())
    return {
      error: "Faltan credenciales independientes de prueba de Mercado Pago.",
    };

  const post = (
    path: string,
    body: object,
    headers: Record<string, string> = {},
  ) =>
    enviar("https://api.mercadopago.com" + path, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8500),
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
  const res = await post(
    "/platforms/pci/yape/v1/payment?public_key=" + encodeURIComponent(pk),
    { phoneNumber: d.celular, otp: "123456", requestId: crypto.randomUUID() },
  );
  if (!res.ok)
    return {
      error:
        "No se pudo generar el token de prueba de Yape (HTTP " +
        res.status +
        ").",
    };
  const { id } = await res.json();
  if (typeof id !== "string" || !id) throw Error("Token ausente");
  // La referencia no puede coincidir con una reserva de caja (UUID).
  const ref = "test-" + d.clave.replaceAll("-", "");
  const respuesta = await post(
    "/v1/orders",
    {
      type: "online",
      processing_mode: "automatic",
      external_reference: ref,
      total_amount: d.importe,
      payer: {
        email: "test_payer@example.com",
        entity_type: "individual",
        phone: { area_code: "51", number: d.celular },
      },
      transactions: {
        payments: [
          {
            amount: d.importe,
            payment_method: { id: "yape", type: "debit_card", token: id },
          },
        ],
      },
    },
    { Authorization: "Bearer " + token, "X-Idempotency-Key": ref },
  );
  if (!respuesta.ok && respuesta.status !== 402)
    return {
      error:
        "Mercado Pago no aceptó la orden de prueba (HTTP " +
        respuesta.status +
        ").",
    };
  const o: Orden = await respuesta.json();
  const pagos = o.transactions?.payments;
  const p = pagos?.[0];
  const importe = Number(d.importe);
  if (
    !/^ORD[A-Z0-9]+$/.test(o.id) ||
    o.currency !== "PEN" ||
    (o.external_reference !== undefined && o.external_reference !== ref) ||
    Number(o.total_amount) !== importe ||
    pagos?.length !== 1 ||
    !p?.id ||
    p.payment_method?.id !== "yape" ||
    Number(p.amount) !== importe
  )
    return { error: "La orden de prueba no coincide con la solicitud." };
  const aprobada =
    respuesta.ok &&
    o.status === "processed" &&
    o.status_detail === "accredited" &&
    p.status === "processed" &&
    p.status_detail === "accredited" &&
    Number(o.total_paid_amount) === importe &&
    Number(p.paid_amount) === importe &&
    !o.transactions?.refunds?.length;
  return { orden: o, aprobada };
}
