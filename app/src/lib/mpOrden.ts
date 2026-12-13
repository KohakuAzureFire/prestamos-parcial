import { createHmac, timingSafeEqual } from "node:crypto";

export function firmaValida(req: Request, id: string, secret: string) {
  const rid = req.headers.get("x-request-id");
  const parts = Object.fromEntries(
    (req.headers.get("x-signature") || "")
      .split(",")
      .map((v) => v.trim().split("=")),
  );
  if (
    !secret ||
    !rid ||
    !/^ORD[A-Z0-9]+$/i.test(id) ||
    !/^\d{10}(\d{3})?$/.test(parts.ts) ||
    !/^[a-f0-9]{64}$/i.test(parts.v1)
  )
    return false;
  const time = Number(parts.ts) * (parts.ts.length === 10 ? 1000 : 1);
  if (Math.abs(Date.now() - time) > 300000) return false;
  const manifest =
    "id:" + id.toLowerCase() + ";request-id:" + rid + ";ts:" + parts.ts + ";";
  return timingSafeEqual(
    createHmac("sha256", secret).update(manifest).digest(),
    Buffer.from(parts.v1, "hex"),
  );
}

type Pago = {
  id: string;
  amount: string;
  paid_amount?: string;
  status: string;
  status_detail: string;
  date_approved?: string;
  payment_method?: { id: string };
};
export type Orden = {
  id: string;
  external_reference: string;
  user_id: string;
  currency: string;
  total_amount: string;
  total_paid_amount?: string;
  status: string;
  status_detail: string;
  checkout_url: string;
  created_date: string;
  last_updated_date: string;
  transactions?: { payments?: Pago[]; refunds?: unknown[] };
};
const lima = (date: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(
    new Date(date),
  );
export function evaluar(o: Orden) {
  const pagos = o.transactions?.payments || [];
  const pagados = pagos.filter(
    (p) => p.status === "processed" && p.status_detail === "accredited",
  );
  if (
    ["expired", "canceled", "cancelled"].includes(o.status) &&
    !pagados.length &&
    !Number(o.total_paid_amount)
  )
    return { accion: "cancelar" };
  if (o.status !== "processed" || o.status_detail !== "accredited") return null;
  const p = pagados[0];
  if (
    !p ||
    pagados.length !== 1 ||
    !p.id ||
    !p.payment_method?.id ||
    o.currency !== "PEN" ||
    Number(p.amount) !== Number(o.total_amount) ||
    Number(p.paid_amount ?? p.amount) !== Number(o.total_amount) ||
    Number(o.total_paid_amount ?? p.amount) !== Number(o.total_amount) ||
    o.transactions?.refunds?.length
  )
    return { accion: "revisar" };
  // No inferir la fecha contable de una actualización posterior al día de creación.
  if (!p.date_approved && lima(o.created_date) !== lima(o.last_updated_date))
    return { accion: "revisar" };
  return {
    accion: "acreditar",
    transaccion: p.id,
    fecha: p.date_approved || o.last_updated_date,
    importe: o.total_amount,
    moneda: o.currency,
    vendedor: String(o.user_id),
    medio: p.payment_method.id === "yape" ? "yape" : "mercadopago",
  };
}
