// PostgreSQL aislado: nunca modifica el proyecto real.
import assert from 'node:assert/strict';
import fs from 'node:fs';
process.argv.push('--serve-fechas');
await import('./fechas-prueba.test.mjs');
const {db,users,rpc}=await import('./operaciones.test.mjs');
try {
 const context=()=>rpc('final_contexto_fecha',{},users.trujillo);
 const move=async fecha=>rpc('final_configurar_fecha',{p_fecha:fecha,p_revision:(await context()).revision},users.trujillo);
 const snapshot=async()=> (await db.query(`select md5(jsonb_build_object(
 'pagos',(select jsonb_agg(p order by id) from public.pagos p),
 'abonos',(select jsonb_agg(a order by id) from public.abonos_cuota a),
 'cuotas',(select jsonb_agg(c order by id) from public.cuotas c),
 'prestamos',(select jsonb_agg(p order by id) from public.prestamos p))::text) h`)).rows[0].h;
 const before=await snapshot();
 const payment=(await db.query("select id,prestamo_id from public.pagos where fecha_operacion='2031-01-08' and modo_final limit 1")).rows[0];
 const receipt=await rpc('final_constancia',{p_pago:payment.id},users.chimbote);
 await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261209031338_fechas_prueba_retroceso_libre.sql',import.meta.url),'utf8'));
 assert.equal((await move('2031-01-07')).fecha,'2031-01-07','Retrocede antes del pago confirmado');
 const prior=await rpc('final_detalle',{p_id:payment.prestamo_id},users.trujillo);
 assert.equal(prior.resumen.deuda_pendiente,1044.53,'El abono futuro todavía no reduce el saldo');
 assert.equal((await move(null)).simulado,false,'Vuelve a fecha real aunque sea anterior al pago');
 assert.equal((await context()).fecha,'2030-01-01');
 assert.equal((await move('2000-01-01')).fecha,'2000-01-01');
 assert.equal((await move('2100-12-31')).fecha,'2100-12-31');
 await assert.rejects(move('2101-01-01'),/entre 2000/);
 await assert.rejects(move('1999-12-31'),/entre 2000/);
 await assert.rejects(move('infinity'),/entre 2000/);
 await move('2031-01-08');
 const paid=await rpc('final_detalle',{p_id:payment.prestamo_id},users.trujillo);
 assert.ok(paid.resumen.capital_pendiente<prior.resumen.capital_pendiente,'El abono vuelve a contar en su fecha');
 const stale=paid.cotizacion;
 await move('2031-01-07');await move('2031-01-08');
 assert.notEqual((await rpc('final_detalle',{p_id:payment.prestamo_id},users.trujillo)).cotizacion,stale);
 const clock=await context();
 await assert.rejects(rpc('final_configurar_fecha',{p_fecha:null,p_revision:clock.revision-1},users.trujillo),/Otra sesión/);
 assert.deepEqual(await rpc('final_contexto_fecha',{},users.chimbote),clock);
 assert.deepEqual(await rpc('final_constancia',{p_pago:payment.id},users.chimbote),receipt);
 assert.equal(await snapshot(),before,'Cambiar fecha y migrar conserva todos los registros de negocio');
 assert.equal((await db.query("select has_function_privilege('anon','public.final_configurar_fecha(date,bigint)','EXECUTE') ok")).rows[0].ok,false);
 console.log('PASS: retroceso libre, regreso a fecha real tras pagos futuros, saldos históricos, constancias intactas, límites, revisión concurrente y autorización.');
} finally {await db.close();}
