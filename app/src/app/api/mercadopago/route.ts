import { esTarjeta, filtrosTarjeta } from "@/lib/canalTarjeta";
import { esTransferencia, filtrosTransferencia } from "@/lib/canalTransferencia";
import { fueraDeLimite } from "@/lib/reglasCaja";
import { detalleCierre, evento, liberar, mercado, verificar } from "@/lib/mpServidor";
import {
  coincideYape,
  esDirecto,
  datosValidos,
  ordenDirecta,
  rechazoYape,
} from "@/lib/yapeDirecto";
import { limiteYape } from "@/lib/mpOrden";
import type { Orden } from "@/lib/mpOrden";

const error = (mensaje: string, status = 409) =>
  Response.json({ error: mensaje }, { status });
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return error("Origen no válido.", 403);
  try {
    const {
      accion,
      prestamo,
      clave,
      importe,
      distribucion,
      email,
      grupo,
      cotizacion,
      celular,
      token,
    } = await req.json();
    if (
      typeof prestamo !== "string" ||
      !uuid.test(prestamo) ||
      (clave && !uuid.test(clave))
    )
      return error("Solicitud no válida.");
    if (accion === "cancelar") {
      if (!uuid.test(clave)) return error("Orden inválida.");
      const actual = await evento({ accion: "estado", prestamo, clave }, true);
      if (!actual || actual.clave !== clave || actual.prestamo !== prestamo)
        return error("Actualiza el préstamo para ver la orden vigente.");
      if (actual.estado !== "pendiente") return Response.json(actual);
      if (!actual.orden) return error("Recupera la orden antes de cancelarla.");
      const final = await verificar(actual.orden, { reserva: actual, accion });
      if (final?.clave === clave) return Response.json(final);
      return error(
        "Mercado Pago no confirmó la cancelación. Consulta el pago antes de volver a cobrar.",
      );
    }
    if (accion === "liberar") {
      if (!uuid.test(clave)) return error("Orden inválida.");
      const actual = await evento({ accion: "estado", prestamo, clave }, true);
      if (!actual || actual.clave !== clave || actual.prestamo !== prestamo)
        return error("Actualiza el préstamo para ver la orden vigente.");
      if (actual.estado !== "revisar") return Response.json(actual);
      if (!actual.orden)
        return error("La orden no tiene referencia de Mercado Pago. Revisa el historial antes de cobrar.");
      const final = await liberar(actual);
      if (final.liberada) return Response.json(final);
      return error(
        "Mercado Pago no confirma un cierre sin dinero (" + final.diagnostico.orden +
          "). Revisa el movimiento en tu panel antes de volver a cobrar.",
      );
    }
    if (accion === "estado") {
      const current = await evento({ accion, prestamo, clave }, true);
      if (current?.estado === "pendiente" && current.orden) {
        const updated = await verificar(current.orden, {
          reserva: current,
          accion,
        });
        if (updated?.clave === current.clave) return Response.json(updated);
      }
      if (
        current?.estado === "cancelada" &&
        current.orden &&
        current.clave === clave
      ) {
        const diagnostico = await detalleCierre(current).catch(() => undefined);
        return Response.json({ ...current, diagnostico });
      }
      return Response.json(current);
    }
    if (distribucion != null)
      return error("La aplicación de cuotas ahora es automática. Actualiza el préstamo.");
    const consulta = accion === "disponibilidad";
    const directo = accion === "yape" || consulta;
    if (
      directo &&
      (!process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY ||
        process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY.startsWith("TEST-") ||
        process.env.MERCADOPAGO_ACCESS_TOKEN?.startsWith("TEST-") ||
        process.env.MERCADOPAGO_ACCESS_TOKEN ===
          process.env.MP_YAPE_TEST_ACCESS_TOKEN)
    )
      return error("Revisa las credenciales de producción de Mercado Pago.");
    if (
      (!directo && accion !== "crear") ||
      typeof clave !== "string" ||
      esDirecto(clave) !== directo ||
      (accion === "yape" && !datosValidos(celular, token)) ||
      !uuid.test(clave) ||
      typeof grupo !== "string" ||
      !uuid.test(grupo) ||
      (typeof importe !== "string" && typeof importe !== "number") ||
      !/^\d{1,10}(\.\d{1,2})?$/.test(String(importe)) ||
      !(Number(importe) > 0) ||
      typeof email !== "string" ||
      email.length > 254 ||
      !/^\S+@\S+\.\S+$/.test(email)
    )
      return error("Revisa el monto y correo.");
    if (
      !process.env.MERCADOPAGO_ACCESS_TOKEN ||
      !process.env.MERCADOPAGO_WEBHOOK_SECRET
    )
      return error("Configuración pendiente.");
    const monto = Number(importe).toFixed(2);
    // Comprobar límites solo en la primera creación; un reintento incierto no libera la reserva.
    const previa = await evento({ accion: "estado", prestamo, clave }, true);
    // Límites por medio. Solo en la primera creación: un reintento conserva la reserva existente.
    const canal = directo ? "yape" : esTarjeta(clave) ? "tarjeta" : esTransferencia(clave) ? "transferencia" : "mp";
    const limite = fueraDeLimite(canal, Math.round(Number(importe) * 100));
    if (!previa && limite) return error(limite);
    if (consulta && previa)
      return error("Actualiza el préstamo para consultar el cobro anterior.");
    if (directo && previa) {
      if (previa.clave !== clave || previa.prestamo !== prestamo)
        return error("Ya existe otra orden. Actualiza el préstamo.");
      return Response.json(previa);
    }
    const tarjeta = esTarjeta(clave);
    const transferencia = esTransferencia(clave);
    // Tarjeta y transferencia restringen los medios de Checkout; un reintento reutiliza la misma orden.
    const filtrado = tarjeta || transferencia;
    let filtros: ReturnType<typeof filtrosTarjeta> = null;
    if (filtrado && previa) {
      if (previa.clave !== clave || previa.prestamo !== prestamo || Number(previa.importe) !== Number(monto))
        return error("Actualiza el préstamo para revisar la orden anterior.");
      if (previa.orden || previa.estado !== "pendiente") return Response.json(previa);
    }
    if (filtrado || (directo && !previa)) {
      const respuesta = await fetch(
        "https://api.mercadopago.com/v1/payment_methods",
        {
          headers: {
            Authorization: "Bearer " + process.env.MERCADOPAGO_ACCESS_TOKEN,
          },
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.timeout(3500),
        },
      ).catch(() => null);
      if (!respuesta?.ok)
        return error(
          "No se pudo consultar la disponibilidad del medio. Revisa la orden antes de reintentar.",
        );
      const medios = await respuesta.json();
      if (tarjeta) {
        filtros = filtrosTarjeta(medios, Number(monto));
        if (!filtros) return error("No hay tarjetas disponibles para este importe. Revisa el monto o elige otro medio.");
      } else if (transferencia) {
        const banca = filtrosTransferencia(medios, Number(monto));
        if (!banca.filtros) return error(banca.aviso);
        filtros = banca.filtros;
      } else {
        if (
          !Array.isArray(medios) ||
          !medios.some((m) => m?.id === "yape" && m.status === "active")
        )
          return error(
            "Mercado Pago no confirma que Yape esté activo para esta cuenta.",
          );
        const aviso = limiteYape(medios, Number(monto));
        if (aviso) return error(aviso);
      }
    }
    if (consulta) return Response.json({ disponible: true });
    const actual = await evento(
      { accion: "crear", prestamo, clave, importe, grupo, cotizacion },
      true,
    );
    if (actual.orden || actual.estado !== "pendiente")
      return Response.json(actual);
    const res = await mercado(
      "",
      directo
        ? ordenDirecta(clave, monto, email, { celular, token })
        : {
            type: "online",
            processing_mode: "manual",
            external_reference: clave,
            total_amount: monto,
            config: {
              payment_method: filtros ?? { not_allowed_types: ["account_money"] },
            },
            payer: { email },
            items: [
              { title: "Abono de préstamo", unit_price: monto, quantity: 1 },
            ],
          },
      clave,
    );
    if (directo) {
      const o = await res.json().catch(() => null);
      // Incluso un rechazo puede incluir una orden. Confirmar con GET autenticado.
      if (
        typeof o?.id === "string" &&
        /^ORD[A-Z0-9]+$/.test(o.id) &&
        !o.id.startsWith("ORDTST") &&
        o.live_mode !== false
      ) {
        if (coincideYape(o, clave, Number(monto))) {
          // Guardar el ID antes de la consulta. Si la red falla, la caja puede volver a leerlo.
          const reserva = await evento({
            accion: "enlazar",
            clave,
            orden: o.id,
            vendedor: String(o.user_id),
          });
          const estado = await verificar(o.id, { reserva, accion: "estado" });
          return Response.json(estado ?? reserva);
        }
        const final = await verificar(o.id, undefined, clave);
        if (final?.clave === clave) return Response.json(final);
        return Response.json(
          await evento({ accion: "estado", prestamo, clave }, true),
        );
      }
      if ([400, 401, 403, 422].includes(res.status) && !o?.id && o) {
        await evento({ accion: "fallo", clave });
        return error(rechazoYape(res, o));
      }
      return Response.json(actual);
    }
    if (!res.ok) {
      if ([400, 401, 403, 422].includes(res.status))
        await evento({ accion: "fallo", clave });
      return error(
        "Mercado Pago no confirmó la creación. Revisa la orden antes de reintentar.",
      );
    }
    const o: Orden = await res.json();
    const url = new URL(o.checkout_url);
    if (
      !/^ORD[A-Z0-9]+$/.test(o.id) ||
      o.id.startsWith("ORDTST") ||
      !o.user_id ||
      o.currency !== "PEN" ||
      Number(o.total_amount) !== Number(importe) ||
      o.external_reference !== clave ||
      url.protocol !== "https:" ||
      !["www.mercadopago.com.pe", "mercadopago.com.pe"].includes(url.hostname)
    )
      return error("Orden no verificable. No cobres todavía.");
    return Response.json(
      await evento({
        accion: "enlazar",
        clave,
        orden: o.id,
        vendedor: String(o.user_id),
        enlace: url.href,
      }),
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (
      /^(El mínimo digital|Saldo insuficiente|Préstamo en cobranza judicial|Atención cerrada|Reparto|Otra atención|Ya existe|Para un cobro|Saldo o importe|Sesión no disponible)/.test(
        msg,
      )
    )
      return error(msg);
    return error(
      "No se pudo verificar la orden. Consulta el historial antes de volver a cobrar.",
      503,
    );
  }
}
