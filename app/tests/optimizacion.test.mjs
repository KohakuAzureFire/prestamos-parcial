// Comparación funcional y tamaño de respuestas sobre PostgreSQL aislado.
import assert from 'node:assert/strict';import fs from 'node:fs';import {randomUUID} from 'node:crypto';import {performance} from 'node:perf_hooks';
process.argv.push('--serve-fechas');await import('./fechas-prueba.test.mjs');
const {db,users,rpc,asUser}=await import('./operaciones.test.mjs');
try {
 const revision=(await rpc('final_contexto_fecha',{},users.trujillo)).revision;
 for(let i=0;i<20;i++)await rpc('final_confirmar_prestamo',{p_datos:{tipo:'dni',documento:'99000300',nombres:'CLIENTE',apellidos:'MEDICION CARTERA',fecha_prestamo:'2031-01-02',reloj_revision:revision},p_monto:100,p_meses:60,p_clave:randomUUID()},users.trujillo);
 const scenarios=[{}, {estado:'todos'}, {estado:'vigente'}, {estado:'moroso'}, {estado:'judicial'}, {estado:'pagado'},
  {busqueda:'99000300'}, {busqueda:'99000300',ambito:'otras'}, {busqueda:'99000300',ambito:'todas'}, {tipo:'empresas'}];
 const original=[];for(const filters of scenarios)original.push(await rpc('final_cartera',{p_filtros:filters},users.trujillo));
 const samples=async name=>{const values=[];for(let i=0;i<3;i++){const start=performance.now();await rpc(name,{p_filtros:{busqueda:'99000300'}},users.trujillo);values.push(performance.now()-start);}return values.sort((a,b)=>a-b)[1];};
 const beforeMs=await samples('final_cartera');const originalDetail=await rpc('final_detalle',{p_id:original[6][0].id},users.trujillo);
 const normalize=p=>{const {cuotas,...resumen}=p.resumen;return {id:p.id,cliente_id:p.cliente_id,fecha_prestamo:p.fecha_prestamo,monto:p.monto,plazo_meses:p.plazo_meses,cliente:p.cliente,documento:p.documento,agencia:p.agencia,otra_sucursal:p.otra_sucursal,resumen,proxima_fecha:cuotas.find(q=>!q.pagada)?.fecha_vencimiento||null};};
 await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261208222753_optimizar_cartera_y_contexto_panel.sql',import.meta.url),'utf8'));
 for(let i=0;i<scenarios.length;i++)assert.deepEqual(await rpc('final_cartera_ligera',{p_filtros:scenarios[i]},users.trujillo),original[i].map(normalize),'Resultados iguales: '+JSON.stringify(scenarios[i]));
 assert.deepEqual(await rpc('final_detalle',{p_id:original[6][0].id},users.trujillo),originalDetail,'Detalle y cotización idénticos al reutilizar el resumen');
 const afterMs=await samples('final_cartera_ligera');
 const optimized=await rpc('final_cartera_ligera',{p_filtros:{busqueda:'99000300'}},users.trujillo);
 const beforeBytes=Buffer.byteLength(JSON.stringify(original[6])),afterBytes=Buffer.byteLength(JSON.stringify(optimized));
 assert.ok(afterBytes<beforeBytes*.2,'La lista debe omitir cuotas y copias contractuales que solo necesita el detalle');
 const other=await rpc('final_cartera_ligera',{p_filtros:{busqueda:'99000300',ambito:'otras'}},users.chimbote);assert.equal(other.length,20);assert.ok(other.every(p=>p.otra_sucursal));
 await assert.rejects(rpc('final_cartera_ligera',{p_filtros:{ambito:'todas'}},users.chimbote),/Ingresa/);
 await assert.rejects(rpc('final_cartera_ligera',{p_filtros:{busqueda:'123'}},users.trujillo),/exacto/);
 const panel=await rpc('final_panel',{},users.trujillo);assert.equal(panel.asesor.id,users.trujillo);assert.equal(panel.agencia,'Trujillo');assert.deepEqual(panel.reloj,await rpc('final_contexto_fecha',{},users.trujillo));
 assert.equal((await rpc('final_panel',{},users.chimbote)).asesor.id,users.chimbote,'No mezcla datos de asesores');
 await assert.rejects(rpc('final_panel',{},randomUUID()),/autorización/);
 assert.equal((await asUser(users.chimbote,tx=>tx.query('select count(*)::int n from public.prestamos where id=$1',[optimized[0].id]))).rows[0].n,0,'Búsqueda explícita mantiene RLS');
 assert.equal((await db.query("select has_function_privilege('anon','public.final_panel()','EXECUTE') or has_function_privilege('anon','public.final_cartera_ligera(jsonb)','EXECUTE') exposed")).rows[0].exposed,false);
 await db.exec(`create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
grant execute on function auth.jwt() to authenticated;`);
 await db.exec(fs.readFileSync(new URL('../scripts/control_sesiones.sql',import.meta.url),'utf8'));
 const sid=randomUUID();await db.query('insert into auth.sessions values($1,$2,clock_timestamp())',[sid,users.trujillo]);
 await rpc('control_sesion',{p_accion:'iniciar'},users.trujillo,sid);
 await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261208225500_simplificar_sesion_panel_examen.sql',import.meta.url),'utf8'));
 const guarded=await rpc('final_panel',{},users.trujillo,sid);assert.equal(guarded.sesion.ok,true);assert.ok(Date.parse(guarded.sesion.vence)>Date.parse(guarded.sesion.servidor));
 const sinSesion={...guarded};delete sinSesion.sesion;assert.deepEqual(sinSesion,panel,'El panel solo añade el vencimiento de sesión');
 await assert.rejects(rpc('final_panel',{},users.trujillo),/Sesión/);
 await db.query("update private.sesiones_asesor set ultima_actividad=clock_timestamp()-interval '16 minutes'");
 for(const name of ['final_panel','final_cartera_ligera'])await assert.rejects(rpc(name,{},users.trujillo,sid),/inactividad/);
 console.log('PASS: panel con vencimiento real, JWT y sesión obligatoria; cartera rechaza inactividad sin depender del proxy.');
 console.log('MEDICION CARTERA: '+JSON.stringify({loans:20,installmentsPerLoan:60,beforeBytes,afterBytes,beforeMs,afterMs}));
 console.log('PASS: OPTIMIZACIÓN — resultados, colores, búsquedas, saldos, RLS y reloj equivalentes; respuesta reducida y panel por asesor.');
} finally {await db.close();}
