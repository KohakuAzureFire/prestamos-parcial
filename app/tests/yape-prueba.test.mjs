import assert from "node:assert/strict";
import { probarYape, intentoValido } from "../src/lib/yapePrueba.ts";

const d = {
  prestamo: crypto.randomUUID(),
  clave: crypto.randomUUID(),
  celular: "111111111",
  importe: "9.90",
};
for (const datos of [
  null,
  { ...d, celular: "987654321" },
  { ...d, importe: "0.00" },
  { ...d, importe: "0.99" },
  { ...d, importe: "9.01" },
  { ...d, importe: "10.01" },
  { ...d, importe: "1.999" },
  { ...d, clave: "otra" },
])
  assert.equal(intentoValido(datos, 10), false);
process.env.MERCADOPAGO_ACCESS_TOKEN = "real";
process.env.MP_YAPE_TEST_PUBLIC_KEY = "prueba";
process.env.MP_YAPE_TEST_ACCESS_TOKEN = "real";
assert.ok((await probarYape(d, 10, assert.fail)).error);
process.env.MP_YAPE_TEST_ACCESS_TOKEN = "privada";
const estado = { status: "processed", status_detail: "accredited" };
const pago = {
  ...estado,
  id: "PAY01",
  amount: "9.90",
  paid_amount: "9.90",
  payment_method: { id: "yape" },
};
const orden = {
  ...estado,
  id: "ORD01",
  currency: "PEN",
  total_amount: "9.90",
  total_paid_amount: "9.90",
  transactions: { payments: [pago] },
};
async function prueba(cambios, status = 200) {
  const pasos = [];
  const r = await probarYape(d, 10, async (url, req) => {
    pasos.push(url);
    const body = JSON.parse(req.body);
    assert.equal(req.redirect, "error");
    if (pasos.length === 1) {
      assert.equal(
        url,
        "https://api.mercadopago.com/platforms/pci/yape/v1/payment?public_key=prueba",
      );
      assert.equal(body.phoneNumber, d.celular);
      assert.equal(body.otp, "123456");
      assert.equal(req.headers.Authorization, undefined);
      return Response.json({ id: "ficticio" });
    }
    assert.equal(url, "https://api.mercadopago.com/v1/orders");
    assert.equal(req.headers.Authorization, "Bearer privada");
    assert.equal(req.headers["X-Idempotency-Key"], "test-" + d.clave.replaceAll("-", ""));
    assert.equal(body.external_reference, "test-" + d.clave.replaceAll("-", ""));
    assert.equal(
      body.transactions.payments[0].payment_method.token,
      "ficticio",
    );
    assert.equal(body.total_amount, d.importe);
    assert.ok(!req.body.includes(d.prestamo));
    return Response.json({ ...orden, ...cambios }, { status });
  });
  assert.equal(pasos.length, 2);
  return r;
}
assert.equal((await prueba({})).aprobada, true);
for (const cambio of [
  { currency: "USD" },
  { total_amount: "8" },
  { total_paid_amount: "1" },
  { external_reference: "otra" },
  { status: "processing" },
  { status_detail: "pending" },
  { transactions: { payments: [pago, pago] } },
  { transactions: { refunds: [{}], payments: [pago] } },
  ...[
    { paid_amount: "8.00" },
    { status: "failed" },
    { payment_method: { id: "visa" } },
  ].map((c) => ({ transactions: { payments: [{ ...pago, ...c }] } })),
])
  assert.ok(!(await prueba(cambio)).aprobada);
assert.equal(
  (
    await prueba(
      { status: "failed", status_detail: "insufficient_amount" },
      402,
    )
  ).aprobada,
  false,
);
assert.ok((await prueba({}, 401)).error);
console.log(
  "PASS: Yape de prueba, credenciales separadas, importes, rechazo y orden parcial",
);
