import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const local = createRequire(import.meta.url);
const id = "00000000-0000-4000-8000-000000000001";
const env = { BREVO_API_KEY: "simulada", COMPROBANTES_FROM: "demo@example.invalid" };
const recibo = {
  id, prestamo_id:id, cliente:"Prueba", folio:"B001-00000001", comprobante:"Boleta",
  medio_pago:"efectivo", agencia_origen:"A", agencia_cobro:"A", asesor:"Demo",
  created_at:"2026-12-14T12:00:00Z", importe:3, partes:[{medio:"efectivo",importe:3}],
  cuotas:[{numero:1,capital:2,interes:1,importe:3}]
};
let permitir = true, envios = 0;
const db = { rpc: async nombre => {
  if (nombre === "constancia_numerada") return {data:recibo};
  assert.equal(nombre,"reservar_envio");
  return {data:permitir};
}};
const transporte = async (url, opciones) => {
  assert.equal(url,"https://api.brevo.com/v3/smtp/email");
  assert.equal(opciones.headers["api-key"],env.BREVO_API_KEY);
  const body = JSON.parse(opciones.body);
  assert.equal(body.sender.email,env.COMPROBANTES_FROM);
  assert.deepEqual(body.to,[{email:"cliente@example.invalid"}]);
  assert.equal(body.attachment[0].name,recibo.folio+".pdf");
  const pdf = Buffer.from(body.attachment[0].content,"base64");
  assert.equal(pdf.subarray(0,5).toString(),"%PDF-");
  envios++;
  return Response.json({messageId:"prueba"},{status:201});
};
function cargar(archivo) {
  const source = readFileSync(new URL("../src/"+archivo+".ts",import.meta.url),"utf8");
  const js = ts.transpileModule(source,{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true
  }}).outputText;
  const exp = {};
  new Function("exports","require","fetch","process",js)(exp,n=>{
    if(n==="@/lib/supabase/server") return {createClient:async()=>db};
    if(n==="@/lib/constanciaPdf") return cargar("lib/constanciaPdf");
    if(n.startsWith("./")) return cargar("lib/"+n.slice(2));
    return local(n);
  },transporte,{env,cwd:()=>fileURLToPath(new URL("../",import.meta.url))});
  return exp;
}
const { POST } = cargar("app/api/comprobante/route");
const enviar = async ()=> (await POST(new Request("https://local.invalid/api/comprobante",{
  method:"POST",headers:{origin:"https://local.invalid","content-type":"application/json"},
  body:JSON.stringify({pago:id,correo:"cliente@example.invalid"})
}))).status;
assert.equal(await enviar(),200);
permitir=false;
assert.equal(await enviar(),409);
recibo.abierta=true;
assert.equal(await enviar(),403);
env.BREVO_API_KEY="";
assert.equal(await enviar(),503);
assert.equal(envios,1);
console.log("PASS Brevo simulado, PDF real, validación de cierre, reserva y configuración");
