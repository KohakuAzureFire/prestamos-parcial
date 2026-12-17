import { createClient } from "@/lib/supabase/server";
import { generarConstancia } from "@/lib/constanciaPdf";
import type { Constancia } from "@/components/ConstanciaPDF";

export const runtime = "nodejs";
const fallo = (status: number) => Response.json({ok:false}, {status});

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      !req.headers.get("content-type")?.startsWith("application/json")) return fallo(403);
  const key = process.env.BREVO_API_KEY;
  const from = process.env.COMPROBANTES_FROM?.trim();
  if (!key || !from || !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(from)) return fallo(503);
  const {pago,correo} = (await req.json().catch(()=>null)) ?? {};
  if (typeof pago !== "string" || !/^[a-f0-9-]{36}$/i.test(pago) ||
      typeof correo !== "string" || correo.length > 254 ||
      !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(correo)) return fallo(400);
  const db = await createClient();
  const {data,error} = await db.rpc("constancia_numerada",{p_pago:pago});
  const p = data as Constancia;
  if (error || !p?.folio || p.abierta || !p.partes || p.id !== pago) return fallo(403);
  try {
    const pdf = generarConstancia(p);
    const content = Buffer.from(pdf.output("arraybuffer")).toString("base64");
    const reserva = await db.rpc("reservar_envio",{p_pago:p.id});
    if (reserva.error || reserva.data !== true) return fallo(409);
    const respuesta = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: { email: from, name: "Agencia de Préstamos" },
        to: [{ email: correo }],
        subject: "Comprobante académico " + p.folio,
        textContent: "Adjuntamos el comprobante de tu pago. Documento académico sin valor tributario.",
        attachment: [{ name: p.folio + ".pdf", content }],
      }),
    });
    if (!respuesta.ok) return fallo(502);
    const resultado = await respuesta.json();
    return resultado?.messageId ? Response.json({ok:true}) : fallo(502);
  } catch { return fallo(502); }
}
