import "server-only";
import { createHmac } from "node:crypto";
import { createClient as anon } from "@supabase/supabase-js";
import { createClient } from "./supabase/server";
import { evaluar, type Orden } from "./mpOrden";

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
  return data;
}

export async function mercado(path: string, body?: object, key?: string) {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw Error("Credencial ausente.");
  return fetch("https://api.mercadopago.com/v1/orders" + path, {
    method: body ? "POST" : "GET",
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
export async function verificar(id: string) {
  if (!/^ORD[A-Z0-9]+$/.test(id)) throw Error("Orden inválida.");
  const res = await mercado("/" + id);
  if (!res.ok) throw Error("Consulta pendiente.");
  const o: Orden = await res.json();
  if (o.id !== id || !o.external_reference || !o.user_id)
    throw Error("Datos incompletos.");
  if (!/^[a-f0-9-]{36}$/i.test(o.external_reference)) return null;
  const cambio = evaluar(o);
  return cambio
    ? evento({ ...cambio, orden: id, clave: o.external_reference })
    : null;
}
