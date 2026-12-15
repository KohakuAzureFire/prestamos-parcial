import "server-only";
import { coincideYape, esDirecto } from "./yapeDirecto";
import { esTransferencia, pagoPorBanca } from "./canalTransferencia";
import { createHmac } from "node:crypto";
import { createClient as anon } from "@supabase/supabase-js";
import { createClient } from "./supabase/server";
import { cancelable, cerradaSinDinero, diagnostico, evaluar, type Orden } from "./mpOrden";

export async function evento(datos: Record<string, unknown>, sesion = false) {
  const secret = process.env.IDENTITY_SIGNING_SECRET;
  if (!secret) throw Error("Configuración incompleta.");
  const p_texto = JSON.stringify({
    ...datos,
    ts: Math.floor(Date.now() / 1000),
  });
  const p_mac = createHmac("sha256", secret)
    .update("mp:v1:" + p_texto)
    .digest("hex");
  const db = sesion
    ? await createClient()
    : anon(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { auth: { persistSession: false } },
      );
  const { data, error } = await db.rpc("mp_evento", { p_texto, p_mac });
  if (error) throw Error(error.message);
  // Sin coincidencias, SELECT INTO puede devolver una fila con todos los campos nulos.
  if (
    datos.accion === "estado" &&
    data?.clave === null &&
    data.estado === null &&
    Object.values(data).every((valor) => valor === null)
  )
    return null;
  return data;
}

export async function mercado(path: string, body?: object, key?: string) {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw Error("Credencial ausente.");
  return fetch("https://api.mercadopago.com/v1/orders" + path, {
    method: key ? "POST" : "GET",
    cache: "no-store",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      ...(key ? { "X-Idempotency-Key": key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8500),
  });
}
async function consultar(id: string) {
  if (!/^ORD[A-Z0-9]+$/.test(id)) throw Error("Orden inválida.");
  const res = await mercado("/" + id);
  if (!res.ok) throw Error("Consulta pendiente.");
  const o: Orden = await res.json();
  if (o.id !== id || !o.external_reference || !o.user_id)
    throw Error("Datos incompletos.");
  return o;
}

type Reserva = {
  clave: string;
  vendedor: string;
  importe: number;
  orden: string;
};
function validarReserva(o: Orden, reserva: Reserva) {
  if (
    o.id !== reserva.orden ||
    o.external_reference !== reserva.clave ||
    String(o.user_id) !== reserva.vendedor ||
    o.currency !== "PEN" ||
    Number(o.total_amount) !== Number(reserva.importe)
  )
    throw Error("Orden no vinculada.");
}

// Orden en revisión: se libera solo si Mercado Pago confirma que terminó sin cobrar dinero.
// Si aún admite pago y no tiene movimiento, primero se cancela en Mercado Pago.
export async function liberar(reserva: Reserva) {
  let o = await consultar(reserva.orden);
  validarReserva(o, reserva);
  if (cancelable(o)) {
    await mercado("/" + o.id + "/cancel", undefined, "cancel-" + reserva.clave);
    o = await consultar(reserva.orden);
    validarReserva(o, reserva);
  }
  if (!cerradaSinDinero(o)) return { liberada: false, diagnostico: diagnostico(o) };
  const registro = await evento({ accion: "cancelar", orden: o.id, clave: o.external_reference });
  return { liberada: registro?.estado === "cancelada", ...registro, diagnostico: diagnostico(o) };
}

// Si el webhook ya cerró la reserva, recuperar el detalle sin volver a liquidarla.
export async function detalleCierre(reserva: Reserva) {
  const o = await consultar(reserva.orden);
  validarReserva(o, reserva);
  return diagnostico(o);
}

export async function verificar(
  id: string,
  solicitud?: {
    reserva: Reserva;
    accion: "estado" | "cancelar";
  },
  claveEsperada?: string,
) {
  let o = await consultar(id);
  if (claveEsperada && o.external_reference !== claveEsperada)
    throw Error("Referencia inválida.");
  if (solicitud) {
    const { reserva, accion } = solicitud;
    validarReserva(o, reserva);
    if (accion === "cancelar" && cancelable(o)) {
      // Clave estable distinta de la de creación. La respuesta al POST no sustituye la consulta final.
      await mercado("/" + id + "/cancel", undefined, "cancel-" + reserva.clave);
      o = await consultar(id);
      validarReserva(o, reserva);
    }
  }
  if (!/^[a-f0-9-]{36}$/i.test(o.external_reference)) return null;
  const directo = esDirecto(o.external_reference);
  if (directo) {
    if (!coincideYape(o, o.external_reference, Number(o.total_amount)))
      return null;
    // Un webhook firmado puede llegar antes del POST o tras un corte de conexión.
    // enlazar exige una reserva existente y nunca sustituye una orden distinta.
    if (!solicitud) {
      const reserva = await evento({
        accion: "enlazar",
        clave: o.external_reference,
        orden: id,
        vendedor: String(o.user_id),
      });
      if (!reserva) return null;
      validarReserva(o, reserva);
    }
  }
  let cambio = evaluar(o);
  if (
    directo &&
    cambio?.accion === "acreditar" &&
    (cambio.medio !== "yape" || o.transactions?.payments?.length !== 1)
  )
    cambio = { accion: "revisar" };
  // El canal de transferencia solo acredita pagos hechos desde la banca; otro medio queda en revisión.
  if (esTransferencia(o.external_reference) && cambio?.accion === "acreditar")
    cambio = pagoPorBanca(o) && cambio.transaccion
      ? { ...cambio, medio: "transferencia" }
      : { accion: "revisar" };
  if (!cambio) {
    if (solicitud?.accion !== "estado") return null;
    return { ...solicitud.reserva, diagnostico: diagnostico(o) };
  }
  const registro = await evento({
    ...cambio,
    orden: id,
    clave: o.external_reference,
  });
  return registro?.estado === "cancelada"
    ? { ...registro, diagnostico: diagnostico(o) }
    : registro;
}
