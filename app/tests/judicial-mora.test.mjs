// Esta instancia PostgreSQL vive en memoria y no conecta al proyecto remoto.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
process.argv.push('--serve-fechas');
await import('./fechas-prueba.test.mjs');
const {db,users,rpc}=await import('./operaciones.test.mjs');
const sql=name=>fs.readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
try {
 for(const n of ['20261208222753_optimizar_cartera_y_contexto_panel.sql','20261208231937_alcance_final_sin_cupo_y_fecha_manual.sql','20261209031338_fechas_prueba_retroceso_libre.sql','20261210192934_aclaraciones_profesor_cuotas_mora_compuesta.sql'])await db.exec(sql(n));
 await db.exec(`create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
 create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 grant execute on function auth.jwt() to authenticated;`);
 await db.exec(fs.readFileSync(new URL('../scripts/control_sesiones.sql',import.meta.url),'utf8'));
 for(const n of ['20261210200116_controles_prueba_y_sesion_sin_inactividad.sql','20261210231920_busqueda_cuotas_hasta_mes_activo.sql'])await db.exec(sql(n));
 // Se descartan solo los datos ficticios de las suites históricas, nunca datos reales.
 await db.exec('truncate public.clientes,public.prestamos,public.cuotas,public.pagos restart identity cascade');
 const sessions={};
 for(const uid of [users.trujillo,users.chimbote]){
  sessions[uid]=randomUUID();await db.query('insert into auth.sessions values($1,$2,clock_timestamp())',[sessions[uid],uid]);
  await rpc('control_sesion',{p_accion:'iniciar'},uid,sessions[uid]);
 }
 const call=(name,args={},uid=users.trujillo)=>rpc(name,args,uid,sessions[uid]);
 const move=async date=>call('final_configurar_fecha',{p_fecha:date,p_revision:(await call('final_contexto_fecha')).revision});
 const make=async(documento,date='2026-12-10',n=50)=>call('final_confirmar_prestamo',{
  p_datos:{tipo:'dni',documento,nombres:'CLIENTE',apellidos:'JUDICIAL DE PRUEBA',fecha_prestamo:date,reloj_revision:(await call('final_contexto_fecha')).revision},
  p_monto:1000,p_meses:n,p_clave:randomUUID()});
 const detail=id=>call('final_detalle',{p_id:id});
 const pay=async(id,importe,uid=users.trujillo)=>{const d=await detail(id);return call('final_registrar_abono',{p_prestamo:id,p_importe:importe,p_cotizacion:d.cotizacion,p_clave:randomUUID()},uid);};
 const search=(doc,uid=users.trujillo)=>call('final_cartera_ligera',{p_filtros:{busqueda:doc,ambito:'todas',estado:'todos'}},uid);
 const cents=n=>Math.round(n*100);
 const generation=d=>d.resumen.cuotas.reduce((total,q)=>total+cents(q.mora_generada),0);
 await move('2028-01-08');
 const loan=await make('99770001'),paidFirst=await make('99770002'),settled=await make('99770003'),partial=await make('99770004');
 const prior=await detail(loan);
 assert.equal(prior.resumen.cuotas[0].fecha_vencimiento,'2027-01-09');
 assert.equal(prior.resumen.cuotas.length,50);assert.equal(prior.resumen.estado,'moroso');
 const snapshot=async()=> (await db.query(`select md5(jsonb_build_object('clientes',(select jsonb_agg(t order by id) from public.clientes t),'prestamos',(select jsonb_agg(t order by id) from public.prestamos t),'cuotas',(select jsonb_agg(t order by id) from public.cuotas t),'pagos',(select jsonb_agg(t order by id) from public.pagos t),'abonos',(select jsonb_agg(t order by id) from public.abonos_cuota t),'reloj',(select to_jsonb(t) from private.reloj_pruebas t))::text) h`)).rows[0].h;
 const before=await snapshot();
 await db.exec(sql('20261211014905_detener_mora_al_pasar_a_judicial.sql'));
 assert.equal(await snapshot(),before,'La migración no modifica datos ni el reloj');
 let d=await detail(loan);
 for(const k of ['capital_pendiente','deuda_pendiente','mora_pendiente','estado','atraso_desde'])assert.equal(d.resumen[k],prior.resumen[k],'Antes del corte se conserva '+k);
 assert.equal(d.resumen.fecha_judicial,null);assert.equal(d.resumen.mora_detenida_judicial,false);
 await assert.rejects(call('final_registrar_abono',{p_prestamo:loan,p_importe:.01,p_cotizacion:prior.cotizacion,p_clave:randomUUID()}),/cambió/,'Cotización anterior al cambio no permite cobrar con datos obsoletos');
 assert.equal(await snapshot(),before);
 await pay(paidFirst,(await detail(paidFirst)).resumen.cuotas[0].pendiente);
 await pay(settled,(await detail(settled)).resumen.deuda_pendiente);
 await pay(partial,.01);assert.ok((await detail(partial)).resumen.cuotas[0].pausa_hasta);
 await move('2028-01-09');
 d=await detail(loan);assert.equal(d.resumen.estado,'judicial');assert.equal(d.resumen.fecha_judicial,'2028-01-09');
 assert.equal(d.resumen.mora_detenida_judicial,true);
 assert.equal(d.resumen.mora_pendiente,prior.resumen.mora_pendiente,'No se genera mora desde el día del pase');
 assert.equal(d.resumen.capital_pendiente,1000,'No se perdona el capital');
 const frozen=d.resumen.mora_pendiente,generated=generation(d),debt=d.resumen.deuda_pendiente;
 assert.ok(frozen>0);assert.ok(debt>1000);
 assert.ok(d.resumen.cuotas.filter(q=>q.fecha_vencimiento>='2028-01-09').every(q=>q.mora_pendiente===0),'Las cuotas futuras no generan mora después del pase');
 assert.equal((await call('final_cartera_ligera')).some(p=>p.id===loan),false);
 assert.equal((await search('99770001'))[0].resumen.estado,'judicial');
 assert.ok((await search('99770001',users.chimbote))[0].otra_sucursal,'Judicial disponible en búsqueda explícita desde otra sucursal');
 assert.equal((await detail(paidFirst)).resumen.estado,'moroso','Cuota cancelada antes del aniversario no provoca el pase');
 assert.equal((await detail(settled)).resumen.estado,'pagado');assert.equal((await detail(settled)).resumen.fecha_judicial,null);
 assert.equal((await detail(partial)).resumen.estado,'judicial','Una pausa de mora no cancela el atraso');
 assert.equal((await detail(partial)).resumen.cuotas[0].pausa_hasta,null,'La detención judicial reemplaza la pausa temporal');
 const q=d.resumen.cuotas[0];
 const direct=(await db.query('select private.final_cuota($1,$2::date) cuota',[q.id,'2028-01-09'])).rows[0].cuota;
 assert.deepEqual(direct,q,'Cálculo individual y resumen coinciden');
 await move('2028-02-07');d=await detail(loan);assert.equal(d.resumen.mora_pendiente,frozen);assert.equal(d.resumen.deuda_pendiente,debt);
 assert.equal((await detail(paidFirst)).resumen.estado,'moroso');
 await move('2028-02-08');assert.equal((await detail(paidFirst)).resumen.fecha_judicial,'2028-02-08','Siguiente cuota impaga cumple su propio aniversario');
 await pay(loan,.01,users.chimbote);
 d=await detail(loan);assert.equal(d.resumen.estado,'judicial');assert.equal(d.resumen.fecha_judicial,'2028-01-09');
 assert.equal(cents(d.resumen.deuda_pendiente),cents(debt)-1);
 assert.equal(generation(d),generated,'El abono posterior no crea nueva mora');
 await pay(loan,d.resumen.cuotas[0].pendiente);
 d=await detail(loan);assert.equal(d.resumen.cuotas[0].pagada,true);assert.equal(d.resumen.estado,'judicial','Pagar la primera cuota después del pase no reactiva el préstamo');
 assert.equal(d.resumen.fecha_judicial,'2028-01-09');
 const afterPayment=d.resumen.deuda_pendiente,afterFee=d.resumen.mora_pendiente;
 await move('2032-02-01');d=await detail(loan);
 assert.equal(d.resumen.deuda_pendiente,afterPayment);assert.equal(d.resumen.mora_pendiente,afterFee);
 assert.equal(generation(d),generated);assert.equal(d.resumen.cuotas.length,50);
 assert.equal((await call('final_cartera_ligera')).some(p=>p.id===loan),false);
 assert.equal((await search('99770001'))[0].cuotas_visibles.length,50,'La búsqueda conserva el cronograma cuando todas las cuotas son anteriores al mes activo');
 const pago=await pay(loan,d.resumen.deuda_pendiente);
 const receipt=await call('final_constancia',{p_pago:pago});
 d=await detail(loan);assert.equal(d.resumen.estado,'pagado');assert.equal(d.resumen.deuda_pendiente,0);assert.equal(d.resumen.mora_detenida_judicial,false);
 await move('2033-02-01');assert.equal((await detail(loan)).resumen.deuda_pendiente,0);assert.deepEqual(await call('final_constancia',{p_pago:pago}),receipt,'Constancia inmutable');
 await move('2028-02-28');
 const leap=await make('99770005','2028-01-30',2);
 assert.equal((await detail(leap)).resumen.cuotas[0].fecha_vencimiento,'2028-02-29');
 await move('2029-02-27');const leapBefore=await detail(leap);assert.equal(leapBefore.resumen.estado,'moroso');
 await move('2029-02-28');const leapAfter=await detail(leap);assert.equal(leapAfter.resumen.fecha_judicial,'2029-02-28');assert.equal(leapAfter.resumen.mora_pendiente,leapBefore.resumen.mora_pendiente,'Doce meses calendario, incluso año bisiesto');
 await move('2028-01-08');assert.equal((await detail(loan)).resumen.estado,'moroso','Retroceso de pruebas conserva la vista histórica anterior al pase');
 assert.equal((await detail(loan)).resumen.mora_pendiente,prior.resumen.mora_pendiente);
 for(const fn of ['private.final_fecha_judicial(uuid,date)','private.final_cuota_calculo(uuid,date,date)']){
  assert.equal((await db.query("select has_function_privilege('authenticated',$1,'execute') permiso",[fn])).rows[0].permiso,false);
  assert.equal((await db.query("select has_function_privilege('anon',$1,'execute') permiso",[fn])).rows[0].permiso,false);
 }
 await assert.rejects(rpc('final_cartera_ligera',{},users.trujillo),/Sesión/);
 console.log('PASS: 50 cuotas; pase exacto a los doce meses; mora congelada para todo el préstamo y cuotas futuras; abonos posteriores sin reactivación; pago anterior al aniversario; cancelación total; judicial oculto y buscable; bisiesto; retroceso histórico; cotización, constancia y datos preservados; funciones internas sin acceso público.');
} finally {await db.close();}
