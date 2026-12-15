import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import {
  claveDirecta,
  datosValidos,
  coincideYape,
} from "../src/lib/yapeDirecto.ts";
import * as tarjeta from "../src/lib/canalTarjeta.ts";
import * as banca from "../src/lib/canalTransferencia.ts";
import * as reglas from "../src/lib/reglasCaja.ts";
import * as yape from "../src/lib/yapeDirecto.ts";
import * as orden from "../src/lib/mpOrden.ts";
import * as crypto from "node:crypto";

// Ejecuta la ruta y el verificador reales con transporte y RPC aislados.
const cargar = (archivo, dependencias, fetch) => {
  const source = readFileSync(
    new URL("../src/" + archivo, import.meta.url),
    "utf8",
  );
  const js = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const exports = {};
  const env = {
    NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY: "publica",
    IDENTITY_SIGNING_SECRET: "prueba",
    MERCADOPAGO_ACCESS_TOKEN: "privada",
    MERCADOPAGO_WEBHOOK_SECRET: "local",
  };
  new Function("exports", "require", "fetch", "process", js)(
    exports,
    (n) => {
      assert.ok(n in dependencias, n);
      return dependencias[n];
    },
    fetch,
    { env },
  );
  return exports;
};
const prestamo = crypto.randomUUID(),
  grupo = crypto.randomUUID();
const base = {
  accion: "yape",
  clave: claveDirecta(),
  prestamo,
  grupo,
  importe: "9.90",
  email: "test@example.org",
  celular: "999888777",
  token: "a".repeat(32),
  cotizacion: "test",
};
const estado = { status: "processed", status_detail: "accredited" };
const pago = {
  ...estado,
  id: "PAY01",
  amount: "9.90",
  paid_amount: "9.90",
  payment_method: { id: "yape" },
};
const fecha = new Date().toISOString();
const o = {
  ...estado,
  id: "ORDPE01",
  external_reference: base.clave,
  user_id: 123,
  currency: "PEN",
  total_amount: "9.90",
  created_date: fecha,
  last_updated_date: fecha,
  transactions: { payments: [pago] },
};
assert.equal(datosValidos("111111111", base.token), false);
for (const cambios of [
  { live_mode: false },
  { id: "ORDTST01" },
  { total_amount: "10" },
  { currency: "USD" },
  { external_reference: grupo },
])
  assert.equal(coincideYape({ ...o, ...cambios }, base.clave, 9.9), false);
let reserva = null,
  creaciones = 0,
  acreditaciones = 0,
  actual = o,
  modo = "ok";
const db = {
  rpc: async (nombre, { p_texto }) => {
    assert.equal(nombre, "mp_evento");
    const d = JSON.parse(p_texto);
    for (const campo of ["celular", "token", "otp", "email"])
      assert.ok(!(campo in d));
    if (d.accion === "crear") reserva = { ...d, estado: "pendiente" };
    if (d.accion === "enlazar")
      Object.assign(reserva, { orden: d.orden, vendedor: d.vendedor });
    if (d.accion === "acreditar" && !reserva.pago) {
      assert.equal(d.medio, modo === "checkout" ? "mercadopago" : modo === "transferencia" ? "transferencia" : "yape");
      acreditaciones++;
      Object.assign(reserva, { estado: "pagada", pago: "recibo" });
    }
    if (d.accion === "cancelar" || d.accion === "fallo")
      reserva.estado = "cancelada";
    if (d.accion === "revisar") reserva.estado = "revisar";
    // SELECT INTO sin coincidencias y to_jsonb devuelven un registro vacío.
    if (d.accion === "estado" && !reserva)
      return { data: { clave: null, estado: null, orden: null, pago: null, prestamo: null } };
    return { data: reserva && { ...reserva } };
  },
};
const red = async (url, req) => {
  if (url.endsWith("/payment_methods"))
    return Response.json([
      { id: "yape", status: "active", min_allowed_amount: 1, payment_type_id:"debit_card" },
      { id: "visa", status: "active", payment_type_id:"credit_card", min_allowed_amount:1 },
      { id: "pagoefectivo_atm", status: "active", payment_type_id:"atm" },
      { id: "paycash", status: "active", payment_type_id:"ticket" },
    ]);
  if (req.method === "GET") return Response.json(actual);
  if (modo === "checkout" || modo === "transferencia") {
    const body = JSON.parse(req.body);
    assert.equal(body.processing_mode, "manual");
    assert.deepEqual(body.config.payment_method,tarjeta.esTarjeta(body.external_reference)
      ? {not_allowed_types:["account_money","atm","ticket"],not_allowed_ids:["yape"]}
      : banca.esTransferencia(body.external_reference)
      ? {not_allowed_types:["account_money","credit_card","debit_card","ticket"],not_allowed_ids:["yape"]}
      : {not_allowed_types:["account_money"]});
    assert.equal(body.external_reference, actual.external_reference);
    assert.equal(body.total_amount, actual.total_amount);
    return Response.json(actual);
  }
  creaciones++;
  assert.equal(req.headers["X-Idempotency-Key"], base.clave);
  const body = JSON.parse(req.body);
  assert.equal(body.processing_mode, "automatic");
  assert.equal(body.transactions.payments[0].payment_method.token, base.token);
  assert.equal(body.payer.phone.number, base.celular);
  if (modo === "error-api") return Response.json(actual.body, { status: actual.status, headers: {"x-request-id": grupo} });
  if (modo === "timeout") throw Error("timeout");
  if (modo === "webhook") await servidor.verificar(o.id);
  return Response.json(actual);
};
const servidor = cargar(
  "lib/mpServidor.ts",
  {
    "node:crypto": crypto,
    "server-only": {},
    "./yapeDirecto": yape,
    "./canalTransferencia": banca,
    "./mpOrden": orden,
    "./supabase/server": { createClient: async () => db },
    "@supabase/supabase-js": { createClient: () => db },
  },
  red,
);
const ruta = cargar(
  "app/api/mercadopago/route.ts",
  {
    "@/lib/mpOrden": orden,
    "@/lib/mpServidor": servidor,
    "@/lib/canalTarjeta": tarjeta,
    "@/lib/canalTransferencia": banca,
    "@/lib/reglasCaja": reglas,
    "@/lib/yapeDirecto": yape,
  },
  red,
);
const enviar = (datos = {}) =>
  ruta.POST(
    new Request("https://example.org/api/mercadopago", {
      method: "POST",
      headers: {
        Origin: "https://example.org",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...base, ...datos }),
    }),
  );
for (const d of [
  { token: "" },
  { clave: grupo },
  { accion: "crear" },
  { importe: "0.10" },
  { celular: "111111111" },
])
  assert.equal((await enviar(d)).status, 409);
assert.equal(
  (
    await (
      await enviar({
        accion: "disponibilidad",
        token: undefined,
        celular: undefined,
      })
    ).json()
  ).disponible,
  true,
);
assert.equal(reserva, null);
assert.equal(await (await enviar({ accion: "estado" })).json(), null);
reserva = { clave: crypto.randomUUID(), prestamo, estado: "pendiente", orden: null };
assert.equal((await enviar({ accion: "disponibilidad" })).status, 409);
assert.equal((await enviar()).status, 409);
reserva = null;
assert.equal(creaciones, 0);
modo = "webhook";
assert.equal((await (await enviar()).json()).pago, "recibo");
assert.equal((await (await enviar()).json()).pago, "recibo");
assert.equal(creaciones, 1);
assert.equal(acreditaciones, 1);
reserva = null;
modo = "timeout";
assert.equal((await enviar()).status, 503);
assert.equal((await (await enviar()).json()).estado, "pendiente");
assert.equal(creaciones, 2);
await servidor.verificar(o.id);
assert.equal(reserva.pago, "recibo");
modo = "ok";
reserva = null;
actual = {
  ...o,
  transactions: { payments: [{ ...pago, payment_method: { id: "visa" } }] },
};
assert.equal((await (await enviar()).json()).estado, "revisar");
reserva = null;
const fallo = { status: "failed", status_detail: "insufficient_amount" };
actual = {
  ...o,
  ...fallo,
  transactions: { payments: [{ ...pago, ...fallo, paid_amount: "0" }] },
};
const rechazo = await (await enviar()).json();
assert.equal(rechazo.estado, "cancelada");
assert.match(rechazo.diagnostico.intentos[0], /Fondos insuficientes/);
assert.equal(acreditaciones, 2);
console.log(
  "PASS: Yape directo, rechazo, límite, duplicado, timeout y webhook anticipado",
);

// Un código emitido o una autorización pendiente jamás constituyen un abono.
modo = "checkout";
for (const [id, type, etiqueta, soloTarjeta] of [
  ["visa", "credit_card", "Tarjeta de crédito"],
  ["visa", "credit_card", "Tarjeta de crédito",true],
  ["debvisa", "debit_card", "Tarjeta de débito"],
  ["pagoefectivo_atm", "atm", "PagoEfectivo"],
  ["paycash", "ticket", "PayCash"],
  ["transfer", "bank_transfer", "Transferencia"],
]) {
  const previo = acreditaciones;
  reserva = null;
  const clave = soloTarjeta || type==="debit_card" ? tarjeta.claveTarjeta() : crypto.randomUUID();
  const importe = "1.00";
  const operacion = { ...pago, amount: importe, paid_amount: importe, payment_method: {id,type} };
  actual = {
    ...o, external_reference: clave, total_amount: importe, status: "action_required",
    checkout_url: "https://www.mercadopago.com.pe/checkout",
    transactions: { payments: [{ ...operacion, status: "processing", paid_amount: "0", status_detail: "in_process" }] },
  };
  const solicitud = { clave, importe, celular: undefined, token: undefined };
  assert.equal((await enviar({...solicitud, importe:"0.99", accion:"crear"})).status,409);
  assert.equal((await (await enviar({...solicitud, accion:"crear"})).json()).estado,"pendiente");
  const pendiente = await (await enviar({...solicitud, accion:"estado"})).json();
  assert.ok(pendiente.diagnostico.intentos[0].startsWith(etiqueta));
  assert.equal(acreditaciones, previo);
  actual = { ...actual, ...estado, transactions: { payments: [operacion] } };
  await servidor.verificar(o.id);
  await servidor.verificar(o.id);
  assert.equal(acreditaciones, previo+1);
  assert.equal(reserva.estado, "pagada");
}
console.log("PASS: tarjeta y banca por código, importe independiente de Yape, confirmación única");

assert.equal(tarjeta.filtrosTarjeta([{id:"yape",payment_type_id:"debit_card",status:"active"}],5),null);
assert.equal(tarjeta.filtrosTarjeta([{id:"visa",payment_type_id:"credit_card",status:"active",min_allowed_amount:10}],5),null);
console.log("PASS tarjeta en PC, filtro del catálogo, QR abierto y confirmación única");

modo = "error-api";
const antes = acreditaciones;
const secreto = [base.email, base.token, base.celular, "654321"];
const avisos = [];
const warn = console.warn;
try {
  console.warn = (...args) => avisos.push(args);
  for (const [status, body, esperado] of [
    [400, {errors: [{code: "property_value", details: ["payer.email " + base.email]}]}, /correo.*MP 400 · property_value/],
    [422, {error: "invalid_properties", cause: [{field: "payer.phone.number"}]}, /celular.*MP 422/],
    [400, {errors: [{code: "invalid_transaction_amount", message: "Invalid value for transaction_amount."}]}, /rechazó el importe.*MP 400 · invalid_transaction_amount/],
    [400, {code: "invalid_total_amount"}, /total enviado/],
    [401, {message: "Unauthorized"}, /credenciales/],
    [403, {error: "forbidden"}, /credenciales/],
    [422, {errors: [{code: base.token, message: secreto.join(" ")}]}, /sin un motivo identificado/],
  ]) {
    reserva = null;
    actual = {status, body};
    const {error} = await (await enviar()).json();
    assert.match(error, esperado);
    assert.ok(error.includes(grupo.slice(0, 8)));
    assert.equal(reserva.estado, "cancelada");
    assert.equal(acreditaciones, antes);
    for (const dato of secreto) assert.ok(!JSON.stringify([error, avisos]).includes(dato));
  }
} finally {
  console.warn = warn;
}
assert.equal(avisos.length, 7);
console.log("PASS: errores de Orders sin datos personales ni acreditaciones");

// Transferencia: solo banca en línea, abono registrado como transferencia y otro medio en revisión.
modo = "transferencia";
for (const [id, type, acredita] of [
  ["pagoefectivo_atm", "atm", true],
  ["transfer", "bank_transfer", true],
  ["visa", "credit_card", false],
  ["paycash", "ticket", false],
]) {
  const previo = acreditaciones;
  reserva = null;
  const clave = banca.claveTransferencia();
  assert.ok(banca.esTransferencia(clave) && !tarjeta.esTarjeta(clave) && !yape.esDirecto(clave));
  assert.match(clave, /^[0-9a-f]{8}-[0-9a-f]{4}-6[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  const importe = "25.00";
  const operacion = { ...pago, amount: importe, paid_amount: importe, payment_method: {id,type} };
  actual = {
    ...o, external_reference: clave, total_amount: importe, status: "action_required",
    checkout_url: "https://www.mercadopago.com.pe/checkout",
    transactions: { payments: [{ ...operacion, status: "action_required", paid_amount: "0", status_detail: "waiting_transfer" }] },
  };
  const solicitud = { clave, importe, celular: undefined, token: undefined, accion: "crear" };
  assert.equal((await (await enviar(solicitud)).json()).estado, "pendiente");
  // Un CIP emitido pero sin pagar no genera abono.
  await servidor.verificar(o.id);
  assert.equal(acreditaciones, previo);
  actual = { ...actual, ...estado, transactions: { payments: [operacion] } };
  await servidor.verificar(o.id);
  await servidor.verificar(o.id);
  assert.equal(acreditaciones, previo + (acredita ? 1 : 0));
  assert.equal(reserva.estado, acredita ? "pagada" : "revisar");
}
const catalogo = [
  { id: "visa", payment_type_id: "credit_card", status: "active" },
  { id: "pagoefectivo_atm", payment_type_id: "atm", status: "active", min_allowed_amount: 25, max_allowed_amount: 10000 },
];
assert.match(banca.filtrosTransferencia(catalogo, 24.99).aviso, /mínimo.*25\.00/);
assert.match(banca.filtrosTransferencia(catalogo, 10000.01).aviso, /máximo/);
assert.deepEqual(banca.filtrosTransferencia(catalogo, 25).filtros,
  { not_allowed_types: ["account_money", "credit_card"], not_allowed_ids: ["yape"] });
assert.match(banca.filtrosTransferencia([{ id: "paycash", payment_type_id: "ticket", status: "active" }], 30).aviso, /no ofrece/);
assert.match(banca.filtrosTransferencia([{ ...catalogo[1], status: "inactive" }], 30).aviso, /no ofrece/);
console.log("PASS transferencia: filtro de banca, CIP pendiente sin abono, acreditación única y otro medio en revisión");

// Límites por medio en el servidor: Yape desde S/ 1,50, aunque el catálogo diga S/ 1.
reserva = null;
modo = "ok";
const yapeBajo = await enviar({ clave: claveDirecta(), importe: "1.10" });
assert.equal(yapeBajo.status, 409);
assert.match((await yapeBajo.json()).error, /Yape admite desde S\/ 1,50/);
assert.match((await (await enviar({ clave: claveDirecta(), importe: "2000.01" })).json()).error, /máximo de Yape/);
assert.match((await (await enviar({ clave: banca.claveTransferencia(), importe: "24.99", accion: "crear", celular: undefined, token: undefined })).json()).error, /desde S\/ 25,00/);
assert.equal(reserva, null);
console.log("PASS límites por medio en el servidor antes de reservar");

// Liberar una orden en revisión solo si Mercado Pago confirma que terminó sin cobro.
const enRevision = (orden) => {
  reserva = { clave: orden.external_reference, prestamo, estado: "revisar", orden: orden.id,
    vendedor: String(orden.user_id), importe: Number(orden.total_amount) };
  actual = orden;
};
const claveRevision = claveDirecta();
const rechazada = { ...o, external_reference: claveRevision, total_amount: "1.30", status: "failed",
  status_detail: "failed", total_paid_amount: "0.00",
  transactions: { payments: [{ ...pago, amount: "1.30", paid_amount: "1.30", status: "failed", status_detail: "high_risk" }] } };
const liberar = (clave) => enviar({ accion: "liberar", clave, celular: undefined, token: undefined });
const previasLib = acreditaciones;
enRevision(rechazada);
const libre = await (await liberar(claveRevision)).json();
assert.equal(libre.estado, "cancelada");
assert.match(libre.diagnostico.intentos[0], /seguridad/);
// Ya cerrada: repetir no cambia nada.
assert.equal((await (await liberar(claveRevision)).json()).estado, "cancelada");
// Con dinero cobrado, reintentos abiertos o pago en curso, la orden sigue en revisión.
for (const cambio of [
  { status: "processed", status_detail: "accredited", total_paid_amount: "1.30", transactions: { payments: [{ ...pago, amount: "1.30", paid_amount: "1.30" }] } },
  { config: { online: { retries: { allowed: true } } } },
  { transactions: { payments: [{ ...pago, amount: "1.30", status: "processing", status_detail: "in_process" }] } },
  { total_paid_amount: "1.30" },
  { transactions: { ...rechazada.transactions, refunds: [{ id: "R1" }] } },
]) {
  enRevision({ ...rechazada, ...cambio });
  const r = await liberar(claveRevision);
  assert.equal(r.status, 409);
  assert.match((await r.json()).error, /no confirma un cierre sin dinero/);
  assert.equal(reserva.estado, "revisar");
}
// Otra orden o un préstamo distinto no se liberan.
enRevision(rechazada);
assert.equal((await liberar(claveDirecta())).status, 409);
assert.equal(reserva.estado, "revisar");
assert.equal(acreditaciones, previasLib);
console.log("PASS liberar orden en revisión: solo cierre sin dinero confirmado por Mercado Pago, sin abonos");
