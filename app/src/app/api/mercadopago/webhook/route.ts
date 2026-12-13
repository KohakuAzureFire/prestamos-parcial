import { firmaValida } from "@/lib/mpOrden";
import { verificar } from "@/lib/mpServidor";
export async function POST(req: Request) {
  const id = new URL(req.url).searchParams.get("data.id") || "";
  if (!firmaValida(req, id, process.env.MERCADOPAGO_WEBHOOK_SECRET || ""))
    return new Response(null, { status: 401 });
  // El cuerpo del aviso nunca autoriza un pago; consultar siempre al proveedor.
  try {
    await verificar(id.toUpperCase());
    return Response.json({ ok: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
