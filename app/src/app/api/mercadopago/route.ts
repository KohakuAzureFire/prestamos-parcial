import { evento, mercado, verificar } from "@/lib/mpServidor";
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
    const { accion, prestamo, clave, importe, email, grupo, cotizacion } =
      await req.json();
    if (!uuid.test(prestamo) || (clave && !uuid.test(clave)))
      return error("Solicitud no válida.");
    if (accion === "estado") {
      const current = await evento({ accion, prestamo, clave }, true);
      if (current?.estado === "pendiente" && current.orden) {
        const updated = await verificar(current.orden);
        if (updated?.clave === current.clave) return Response.json(updated);
      }
      return Response.json(current);
    }
    if (
      accion !== "crear" ||
      !uuid.test(clave) ||
      !uuid.test(grupo) ||
      !/^\d{1,10}(\.\d{1,2})?$/.test(importe) ||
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
    const actual = await evento(
      { accion, prestamo, clave, importe, grupo, cotizacion },
      true,
    );
    if (actual.orden || actual.estado !== "pendiente")
      return Response.json(actual);
    const monto = Number(importe).toFixed(2);
    const res = await mercado(
      "",
      {
        type: "online",
        processing_mode: "manual",
        external_reference: clave,
        total_amount: monto,
        payer: { email },
        items: [{ title: "Abono de préstamo", unit_price: monto, quantity: 1 }],
      },
      clave,
    );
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
    return error(
      /^(Otra atención|Ya existe|Para un cobro|Saldo o importe|Sesión no disponible)/.test(
        msg,
      )
        ? msg
        : "No se pudo verificar la orden. Consulta el historial antes de volver a cobrar.",
      503,
    );
  }
}
