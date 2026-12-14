import { createRequire } from "node:module";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { generarConstancia } from "@/lib/constanciaPdf";
import type { Constancia } from "@/components/ConstanciaPDF";

export const runtime = "nodejs";
const fallo = (status: number) => Response.json({ok:false}, {status});

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      !req.headers.get("content-type")?.startsWith("application/json")) return fallo(403);
  const key = process.env.RESEND_API_KEY;
  const from = process.env.COMPROBANTES_FROM;
  if (!key || !from) return fallo(503);
  const {pago,correo} = (await req.json().catch(()=>null)) ?? {};
  if (typeof pago !== "string" || !/^[a-f0-9-]{36}$/i.test(pago) ||
      typeof correo !== "string" || correo.length > 254 ||
      !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(correo)) return fallo(400);
  const db = await createClient();
  const {data,error} = await db.rpc("constancia_numerada",{p_pago:pago});
  const p = data as Constancia;
  if (error || !p?.folio || p.abierta || !p.partes || p.id !== pago) return fallo(403);
  try {
    // El QR y el renderizador deben usar la misma instancia de React en Node.
    const cargar = createRequire(process.cwd()+"/package.json");
    const {createElement} = cargar("react") as typeof import("react");
    const {QRCodeSVG} = cargar("qrcode.react") as typeof import("qrcode.react");
    const {renderToStaticMarkup} = cargar("react-dom/server") as typeof import("react-dom/server");
    const svg = renderToStaticMarkup(createElement(QRCodeSVG,{
      value:"https://prestamos-parcial.vercel.app/dashboard/pagos/"+p.id,
      marginSize:4,size:384
    }));
    const qr = await sharp(Buffer.from(svg)).png().toBuffer();
    const pdf = generarConstancia(p,"data:image/png;base64,"+qr.toString("base64"));
    const content = Buffer.from(pdf.output("arraybuffer")).toString("base64");
    const reserva = await db.rpc("reservar_envio",{p_pago:p.id});
    if (reserva.error || reserva.data !== true) return fallo(409);
    const respuesta = await fetch("https://api.resend.com/emails",{
      method:"POST",signal:AbortSignal.timeout(12000),
      headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"recibo/"+p.id},
      body:JSON.stringify({from,to:[correo],subject:"Comprobante académico "+p.folio,
        text:"Adjuntamos el comprobante de tu pago. Documento académico sin valor tributario.",
        attachments:[{filename:p.folio+".pdf",content}]})
    });
    return respuesta.ok ? Response.json({ok:true}) : fallo(502);
  } catch { return fallo(502); }
}
