import { createClient } from "@/lib/supabase/server";
import { diagnostico } from "@/lib/mpOrden";
import { intentoValido, probarYape } from "@/lib/yapePrueba";

const error = (error: string, status: number) =>
  Response.json({ error }, { status });

export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return error("Origen no válido.", 403);
  try {
    const d = await req.json().catch(() => null);
    if (!intentoValido(d, Number.MAX_SAFE_INTEGER))
      return error("Revisa el importe y el caso de prueba.", 400);
    // La misma consulta autorizada que usa la ficha. No ejecutar operaciones de caja.
    const db = await createClient();
    const { data, error: fallo } = await db.rpc("final_detalle_web", {
      p_id: d.prestamo,
    });
    if (fallo || !data?.id || !data.caja || !data.conciliado)
      return error("No tienes acceso a esta caja.", 403);
    const saldo = Number(data.resumen.deuda_pendiente);
    if (data.orden || !intentoValido(d, saldo))
      return error("Actualiza la deuda o termina el cobro pendiente.", 409);
    const resultado = await probarYape(d, saldo);
    if (!resultado.orden) return error(resultado.error, 422);
    const { orden, aprobada } = resultado;
    const info = diagnostico(orden);
    return Response.json(
      {
        aprobada,
        id: orden.id,
        mensaje: aprobada
          ? "Pago de prueba aprobado."
          : "Sin acreditación. " + [info.orden, ...info.intentos].join(" · "),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return error("No se pudo confirmar la prueba con Mercado Pago.", 503);
  }
}
