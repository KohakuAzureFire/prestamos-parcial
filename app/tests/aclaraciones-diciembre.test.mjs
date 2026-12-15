// Esta instancia PostgreSQL vive en memoria y no conecta al proyecto remoto.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID,createHmac} from 'node:crypto';
process.argv.push('--serve-fechas');
await import('./fechas-prueba.test.mjs');
const {db,users,rpc,secret}=await import('./operaciones.test.mjs');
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

 const snapshot=async()=> (await db.query(`select md5(jsonb_build_object('clientes',(select jsonb_agg(t order by id) from public.clientes t),'prestamos',(select jsonb_agg(t order by id) from public.prestamos t),'cuotas',(select jsonb_agg(t order by id) from public.cuotas t),'pagos',(select jsonb_agg(t order by id) from public.pagos t),'abonos',(select jsonb_agg(t order by id) from public.abonos_cuota t),'reloj',(select to_jsonb(t) from private.reloj_pruebas t))::text) h`)).rows[0].h;
 await db.exec(sql('20261211014905_detener_mora_al_pasar_a_judicial.sql'));
 await move('2028-01-03');
 const loan=await make('99771001'),lastDay=await make('99771002'),partial=await make('99771003');
 const legacy=await make('99771012','2026-12-10',1);
 const legacyPayment=await pay(legacy,(await detail(legacy)).resumen.deuda_pendiente);
 const legacyReceipt=await call('final_constancia',{p_pago:legacyPayment});
 const before=await snapshot(),oldQuote=(await detail(loan)).cotizacion;
 for(const n of ['20261212010000_aclaraciones_mora_precision_judicial_360.sql','20261212011000_cartera_pagadas_y_busqueda_judicial.sql'])await db.exec(sql(n));
 assert.equal(await snapshot(),before,'Migraciones no alteran registros ni reloj');
 assert.deepEqual(await call('final_constancia',{p_pago:legacyPayment}),legacyReceipt,'La migración conserva comprobantes ya emitidos');
 assert.equal((await detail(legacy)).resumen.estado,'pagado','Cobro histórico no deja deuda residual');
 await assert.rejects(call('final_registrar_abono',{p_prestamo:loan,p_importe:.01,p_cotizacion:oldQuote,p_clave:randomUUID()}),/cambió/);
 let d=await detail(loan);
 assert.equal(d.resumen.cuotas[0].fecha_vencimiento,'2027-01-09');
 assert.equal(d.resumen.estado,'moroso','Día 359');
 await move('2028-01-04');
 assert.equal((await detail(loan)).resumen.estado,'moroso','Día 360 todavía permite pago');
 await pay(lastDay,(await detail(lastDay)).resumen.cuotas[0].pendiente);
 await pay(partial,.01);
 const at360=await detail(loan);
 await move('2028-01-05');
 d=await detail(loan);
 assert.equal(d.resumen.estado,'judicial');assert.equal(d.resumen.fecha_judicial,'2028-01-05');
 assert.equal(d.resumen.mora_pendiente,at360.resumen.mora_pendiente,'No cobra mora desde el día 361');
 assert.equal((await detail(partial)).resumen.estado,'judicial','Abono parcial no reinicia plazo');
 assert.equal((await detail(lastDay)).resumen.estado,'moroso','Cancelar el día 360 evita el pase por esa cuota');
 assert.equal((await call('final_cartera_ligera')).some(p=>p.id===loan),false);
 assert.equal((await search('99771001'))[0].cuotas_visibles.length,50,'Judicial buscado incluye futuras');
 assert.equal((await search('99771001',users.chimbote))[0].otra_sucursal,true);
 const frozen=d.resumen.mora_pendiente;
 await pay(loan,d.resumen.cuotas[0].pendiente);
 await move('2028-02-03');assert.equal((await detail(lastDay)).resumen.estado,'moroso','Segunda cuota: aún día 360');
 await move('2028-02-04');assert.equal((await detail(lastDay)).resumen.fecha_judicial,'2028-02-04');
 d=await detail(loan);assert.equal(d.resumen.fecha_judicial,'2028-01-05','Pago posterior conserva corte histórico');
 const remaining=d.resumen.mora_pendiente;
 assert.ok(remaining<frozen);
 await move('2028-12-31');assert.equal((await detail(loan)).resumen.mora_pendiente,remaining);
 await pay(loan,(await detail(loan)).resumen.deuda_pendiente);
 assert.equal((await detail(loan)).resumen.estado,'pagado');
 // Bisiesto: 360 días exactos, sin aniversario de meses calendario.
 const leap=await make('99771004','2028-01-30',2);
 assert.equal((await detail(leap)).resumen.cuotas[0].fecha_vencimiento,'2028-02-29');
 await move('2029-02-23');assert.equal((await detail(leap)).resumen.estado,'moroso');
 await move('2029-02-24');assert.equal((await detail(leap)).resumen.fecha_judicial,'2029-02-24');
 // Decimales: dos días sin redondeo diario; las consultas no cambian el resultado.
 await move('2030-01-03');
 const exact=await make('99771005','2029-12-02',1),paused=await make('99771006','2029-12-02',1);
 for(const id of [exact,paused])await db.query('update public.cuotas set amortizacion=100,interes=.50,cuota_total=100.50 where prestamo_id=$1',[id]);
 assert.equal((await detail(exact)).resumen.deuda_pendiente,102.52);
 assert.equal((await detail(exact)).resumen.deuda_pendiente,102.52);
 const receiptId=await pay(exact,102.52),receipt=await call('final_constancia',{p_pago:receiptId});
 assert.equal((await detail(exact)).resumen.deuda_pendiente,0,'Liquidación no deja fracciones invisibles');
 await pay(paused,.01);await pay(paused,.01);
 assert.equal((await detail(paused)).resumen.deuda_pendiente,102.50);
 assert.equal((await detail(paused)).resumen.cuotas[0].pausa_hasta,'2030-01-31','Última cuota prolonga ciclo, sin nueva cuota');
 // Inicio mantiene cuotas futuras del mes, búsqueda no judicial llega a hoy.
 const visible=await make('99771007','2029-12-02',3);
 let row=(await call('final_cartera_ligera')).find(p=>p.id===visible);
 assert.deepEqual(row.cuotas_visibles.map(q=>q.fecha_vencimiento),['2030-01-01','2030-01-31']);
 assert.deepEqual((await search('99771007'))[0].cuotas_visibles.map(q=>q.fecha_vencimiento),['2030-01-01']);
 await pay(visible,(await detail(visible)).resumen.cuotas[0].pendiente);
 row=(await call('final_cartera_ligera')).find(p=>p.id===visible);
 assert.deepEqual(row.cuotas_visibles.map(q=>q.fecha_vencimiento),['2030-01-31'],'Pagada del mes desaparece de inicio');
 assert.equal((await search('99771007'))[0].cuotas_visibles[0].estado,'pagada','Pagada conserva consulta histórica');
 const future=await make('99771008','2030-01-03',1);
 assert.deepEqual(await search('99771008'),[],'Sin resultados vacíos antes del primer vencimiento');
 await move('2030-01-31');assert.equal((await detail(paused)).resumen.deuda_pendiente,102.50);
 await move('2030-02-01');assert.equal((await detail(paused)).resumen.deuda_pendiente,103.53,'Reanuda con mora anterior incluida');
 assert.equal((await detail(exact)).resumen.deuda_pendiente,0);
 assert.deepEqual(await call('final_constancia',{p_pago:receiptId}),receipt,'Constancia no cambia al avanzar fecha');
 // Ciclos independientes: un céntimo mantiene rojo y solo pausa su cuota.
 await move('2032-01-15');
 const independent=await make('99771009','2031-12-12',3);
 const independentIds=(await detail(independent)).resumen.cuotas.map(q=>q.id);
 for(let i=0;i<independentIds.length;i++)await db.query('update public.cuotas set amortizacion=$1,interes=.50,cuota_total=$1+.50 where id=$2',[(i+1)*100,independentIds[i]]);
 await pay(independent,.01);
 let parts=(await detail(independent)).resumen.cuotas;
 const pausedBalance=parts[0].pendiente;
 assert.equal(parts[0].estado,'morosa');assert.equal(parts[0].color,'rojo');
 assert.equal(parts[0].pausa_hasta,'2032-02-10');
 // Abonar en la fecha que cierra la pausa extiende al siguiente ciclo.
 await move('2032-02-10');
 parts=(await detail(independent)).resumen.cuotas;
 assert.equal(parts[0].pendiente,pausedBalance);
 assert.equal(parts[1].estado,'vence_hoy');assert.equal(parts[1].color,'amarillo');
 await pay(independent,.01);
 parts=(await detail(independent)).resumen.cuotas;
 assert.equal(parts[0].pausa_hasta,'2032-03-11');
 const pausedAgain=parts[0].pendiente;
 await move('2032-02-11');
 parts=(await detail(independent)).resumen.cuotas;
 assert.equal(parts[0].pendiente,pausedAgain);
 assert.equal(parts[1].pendiente,202.51,'La segunda cuota genera mora aunque la primera esté suspendida');
 assert.equal(parts[2].color,'negro','Cuota futura fuera de semana');
 await move('2032-02-20');
 parts=(await detail(independent)).resumen.cuotas;
 assert.equal(parts[0].pendiente,pausedAgain);
 await pay(independent,Math.round((parts[0].pendiente+parts[1].mora_pendiente+.01)*100)/100);
 parts=(await detail(independent)).resumen.cuotas;
 assert.equal(parts[0].pagada,true);
 assert.equal(parts[1].pausa_hasta,'2032-03-11');
 assert.equal(parts[1].pendiente,200.49);
 assert.equal(parts[2].pausa_hasta,null);
 await move('2032-03-11');
 assert.equal((await detail(independent)).resumen.cuotas[1].pendiente,200.49);
 await move('2032-03-12');
 parts=(await detail(independent)).resumen.cuotas;
 assert.equal(parts[1].pendiente,202.49);
 assert.equal(parts[2].pendiente,303.51);
 // Adelantos conservan importes, fechas e intereses; sobrepago rechazado.
 const advance=await make('99771010','2032-03-12',3);
 let advanceDetail=await detail(advance);
 const schedule=q=>q.map(({fecha_vencimiento,cuota_total,interes,amortizacion})=>({fecha_vencimiento,cuota_total,interes,amortizacion}));
 const originalSchedule=schedule(advanceDetail.resumen.cuotas);
 await assert.rejects(pay(advance,Math.round((advanceDetail.resumen.deuda_pendiente+.01)*100)/100),/supera/);
 const advanceReceipt=await pay(advance,advanceDetail.resumen.cuotas[0].pendiente+50);
 advanceDetail=await detail(advance);
 assert.deepEqual(schedule(advanceDetail.resumen.cuotas),originalSchedule);
 assert.equal(advanceDetail.resumen.cuotas[0].pagada,true);
 assert.equal(advanceDetail.resumen.cuotas[1].pendiente,originalSchedule[1].cuota_total-50);
 assert.equal(advanceDetail.resumen.cuotas[1].pausa_hasta,null,'Adelanto no suspende un atraso futuro');
 const advanceProof=await call('final_constancia',{p_pago:advanceReceipt});
 const advanced=advanceDetail.resumen.cuotas[1].pendiente;
 await move('2032-05-12');
 assert.equal((await detail(advance)).resumen.cuotas[1].pendiente,Math.round(advanced*1.01*100)/100);
 assert.deepEqual(await call('final_constancia',{p_pago:advanceReceipt}),advanceProof);
 // Semana de lunes a domingo: amarillo prevalece; no cruza el filtro mensual.
 await move('2032-12-27');
 const boundary=await make('99771011','2032-12-02',2);
 assert.equal((await detail(boundary)).resumen.cuotas[0].color,'verde');
 assert.equal((await call('final_cartera_ligera')).some(p=>p.id===boundary),false,'Enero no entra en la cartera de diciembre aunque sea la misma semana');
 assert.deepEqual(await search('99771011'),[]);
 await move('2033-01-01');
 assert.equal((await detail(boundary)).resumen.cuotas[0].color,'amarillo','Feriado no desplaza vencimiento');
 await move('2033-01-02');
 assert.equal((await detail(boundary)).resumen.cuotas[0].color,'rojo');
 await pay(boundary,(await detail(boundary)).resumen.cuotas[0].pendiente);
 const boundaryRows=(await call('final_cartera_ligera')).find(p=>p.id===boundary).cuotas_visibles;
 assert.deepEqual(boundaryRows.map(q=>q.numero_cuota),[2],'Cuota pagada oculta y cuota futura del mismo mes visible');
 assert.equal(boundaryRows[0].color,'negro');
 assert.equal((await search('99771011'))[0].cuotas_visibles[0].estado,'pagada');
 // Detalle completo y funciones auxiliares protegidas.
 assert.equal((await detail(visible)).resumen.cuotas.length,3);
 assert.equal((await detail(future)).resumen.cuotas.length,1);
 for(const fn of ['private.final_fecha_judicial(uuid,date)','private.final_cuota_calculo(uuid,date,date)','private.final_mora_compuesta(numeric,integer)']){
  for(const role of ['authenticated','anon'])assert.equal((await db.query('select has_function_privilege($1,$2,\'execute\') ok',[role,fn])).rows[0].ok,false);
 }
 await assert.rejects(rpc('final_cartera_ligera',{},users.trujillo),/Sesión/);
 await move('2028-01-04');assert.equal((await detail(loan)).resumen.estado,'moroso','Retroceso histórico anterior a judicial');
 const prev=await snapshot();
 await db.exec(sql('20261213153004_cartera_visible_y_detalle_compacto.sql'));
 assert.equal(await snapshot(),prev);
 const listar=(doc='',uid=users.trujillo)=>call('final_cartera_visible',{p_busqueda:doc},uid);
 const comparar=async(doc='',uid=users.trujillo)=>{
  const anterior=doc?await search(doc,uid):await call('final_cartera_ligera',{},uid);
  const esperado=anterior.map(({id,monto,cliente,documento,agencia,otra_sucursal,resumen,cuotas_visibles})=>({
   id,monto,cliente,documento,agencia,otra_sucursal,judicial:resumen.estado==='judicial',
   cuotas_visibles:cuotas_visibles.map(({cuota_total,...q})=>{assert.ok(cuota_total>=0);return q;})
  }));
  assert.deepEqual(await listar(doc,uid),esperado);
 };
 for(const fecha of ['2026-12-31','2027-01-01','2027-01-09','2027-01-10','2028-01-04','2028-01-05','2032-01-01']){
  await move(fecha);
  await comparar();await comparar('',users.chimbote);
  await comparar('99771001',users.chimbote);await comparar('99771012');
  await comparar('PR-'+loan.slice(0,8));await comparar('99771003');
 }
 await db.exec(sql('20261214030000_busqueda_con_vigentes.sql'));
 const ampliar=doc=>call('final_cartera_con_vigentes',{p_busqueda:doc},users.chimbote);
 await move('2027-01-01');
 assert.deepEqual(await listar('99771001'),[]);
 assert.deepEqual((await ampliar('99771001'))[0].cuotas_visibles.map(q=>q.numero_cuota),[1]);
 await comparar();
 await move('2027-02-01');
 await comparar('99771001');
 assert.deepEqual((await ampliar('PR-'+loan.slice(0,8)))[0].cuotas_visibles.map(q=>q.numero_cuota),[1,2]);
 await move('2028-01-05');
 assert.deepEqual(await ampliar('99771001'),await listar('99771001',users.chimbote));
 await move('2032-01-01');
 const {cuotas,...web}=await detail(loan);
 assert.equal(cuotas.length,web.resumen.cuotas.length);
 assert.deepEqual(await call('final_detalle_web',{p_id:loan}),web);
 await assert.rejects(listar('123'),/exacto/);
 await assert.rejects(rpc('final_cartera_visible',{},users.trujillo),/Sesión/);
 for(const fn of ['public.final_cartera_visible(text)','private.final_cartera_visible(text)','public.final_detalle_web(uuid)'])
  assert.equal((await db.query("select has_function_privilege('anon',$1,'execute') ok",[fn])).rows[0].ok,false);
 const registros=await snapshot();
 await db.exec(sql('20261213163000_historial_por_cuota.sql'));
 assert.equal(await snapshot(),registros);
 const consultar=async(id,uid=users.trujillo)=>{
  const {historial_cuotas,...actual}=await call('final_detalle_web',{p_id:id},uid);
  const original=await call('final_detalle',{p_id:id},uid);
  delete original.cuotas;
  assert.deepEqual(actual,original,'La cotización y el resumen permanecen intactos');
  return actual.resumen.cuotas.map(q=>{
   const h=historial_cuotas[q.id];
   assert.equal(Math.round((q.cuota_total+h.mora_pagada+q.mora_pendiente-h.abonado)*100),Math.round(q.pendiente*100));
   return h;
  });
 };
 await move('2030-01-02');
 assert.equal((await consultar(exact))[0].abonado,0,'El retroceso no anticipa pagos');
 await move('2030-01-03');
 assert.deepEqual((await consultar(exact))[0],{abonado:102.52,mora_pagada:2.02});
 assert.deepEqual((await consultar(paused,users.chimbote))[0],{abonado:.02,mora_pagada:.02});
 await move('2032-05-12');
 assert.equal((await consultar(advance))[1].abonado,50);
 await consultar(independent);
 await assert.rejects(rpc('final_detalle_web',{p_id:loan},users.trujillo),/Sesión/);
 await move('2027-01-09');
 const medir=async fn=>{
  const tiempos=[];
  for(let i=0;i<7;i++){const t=performance.now();await fn();tiempos.push(performance.now()-t);}
  return tiempos.sort((a,b)=>a-b)[3].toFixed(2);
 };
 console.log('Cartera local, mediana de 7 (ms), anterior / nueva:',await medir(()=>call('final_cartera_ligera')),await medir(()=>listar()));
 console.log('PASS: aclaraciones 11/12; días 359/360/361 y bisiesto; último día pagable; parcial no reinicia; corte histórico; búsqueda judicial futura y ordinaria hasta hoy; pagadas ocultas; acumulado preciso; abonos repetidos y en fecha de vencimiento; última cuota y reanudación con mora anterior; cuotas independientes; adelantos sin recálculo ni sobrepago; colores y semana entre meses; feriado; saldo cero; constancias inmutables; datos, permisos y sesiones.');
 await db.exec(sql('20261213221500_cobros_orders.sql'));
 await move('2035-01-01');
 const cuenta=await make('98765001','2035-01-01',4);
 const args={p_prestamo:cuenta,p_grupo:randomUUID(),p_cotizacion:(await detail(cuenta)).cotizacion,p_lineas:JSON.stringify([{medio:'efectivo',importe:10,clave:randomUUID()},{medio:'transferencia',importe:15,clave:randomUUID(),referencia:'BCP-1234'}])};
 const ids=await call('caja',args);
 assert.equal(ids.length,2);assert.deepEqual(ids,await call('caja',args));
 assert.equal((await call('final_constancia',{p_pago:ids[0]})).comprobante,'Boleta');
 const post=await detail(cuenta);
 await assert.rejects(call('caja',{...args,p_cotizacion:post.cotizacion,p_lineas:JSON.stringify([{medio:'efectivo',importe:10,clave:randomUUID()},{medio:'transferencia',importe:15,clave:randomUUID(),referencia:'bcp-1234'}])}),/ya registrada/);
 assert.equal((await detail(cuenta)).cotizacion,post.cotizacion);
 const varias=await make('98765006','2035-01-01',3);
 const ficha=await detail(varias);
 const importeTotal=ficha.resumen.deuda_pendiente;
 const operaciones=await call('caja',{
  p_prestamo:varias, p_grupo:randomUUID(), p_cotizacion:ficha.cotizacion,
  p_lineas:JSON.stringify([{medio:'efectivo',importe:importeTotal,clave:randomUUID()}])
 });
 assert.equal(operaciones.length,1);
 const boleta=await call('final_constancia',{p_pago:operaciones[0]});
 assert.equal(boleta.cuotas.length,3);
 assert.equal(boleta.importe,importeTotal);
 assert.equal(boleta.cuotas.reduce((s,c)=>s+Math.round(c.importe*100),0),Math.round(importeTotal*100));
 console.log('PASS: un abono en efectivo genera una boleta por el total de tres cuotas');
 await db.exec(sql('20261213224500_limpieza_compatible_orders.sql'));
 const limpiar=async()=>call('final_limpiar_pruebas',{p_confirmacion:'LIMPIAR',p_revision:(await call('final_contexto_fecha')).revision});
 assert.ok((await limpiar()).eliminados.pagos>0);
 assert.equal((await db.query('select count(*)::int n from public.prestamos')).rows[0].n,0);
 await move(null);
 await db.exec("create or replace function public.fecha_peru() returns date language sql stable set search_path='' as $$select (now() at time zone 'America/Lima')::date$$");
 const dia=(await call('final_contexto_fecha')).fecha;
 const real=await make('98765002',dia,3),clave=randomUUID();
 const mp=async(accion,datos={})=>{
 const p_texto=JSON.stringify({accion,clave,ts:Date.now()/1000,prestamo:real,importe:12,grupo:randomUUID(),orden:'ORD12345',vendedor:'999',...datos});
 return call('mp_evento',{p_texto,p_mac:createHmac('sha256',secret).update('mp:v1:'+p_texto).digest('hex')})};
 await assert.rejects(call('mp_evento',{p_texto:'{}',p_mac:'falsa'}),/Firma/);
 await mp('crear',{cotizacion:(await detail(real)).cotizacion});
 await assert.rejects(limpiar(),/Mercado Pago/);
 await mp('enlazar',{enlace:'https://www.mercadopago.com.pe/'});
 await assert.rejects(pay(real,1),/orden digital/);
 const conf={moneda:'PEN',medio:'yape',transaccion:'PAY12345',fecha:new Date().toISOString()};
 const recibo=await mp('acreditar',conf);
 assert.ok(recibo.pago); assert.equal((await mp('acreditar',conf)).pago,recibo.pago);
 await assert.rejects(limpiar(),/Mercado Pago/);
 assert.equal((await detail(real)).pagos.length,1);
 await db.exec(sql('20261213233000_limpieza_selectiva.sql'));
 const original=await call('final_constancia',{p_pago:recibo.pago});
 await db.exec('begin;'+sql('20261214033000_folios_pago.sql')+'commit;');
 const imprimir=id=>call('constancia_numerada',{p_pago:id});
 assert.deepEqual(await imprimir(recibo.pago),{...original,folio:'B001-00000001'});
 await assert.rejects(call('constancia_numerada',{p_pago:recibo.pago},users.chimbote),/agencia/);
 const otro=await make('98765002',dia,4);
 const solo=await make('98765003',dia,3);
 const parcial=await make('98765004',dia,4);
 const abonoNuevo=await pay(parcial,0.01);
 assert.equal((await imprimir(abonoNuevo)).folio,'B001-00000002');
 assert.equal((await imprimir(recibo.pago)).folio,'B001-00000001');
 const reservado=await make('98765005',dia,2);
 await mp('crear',{clave:randomUUID(),prestamo:reservado,cotizacion:(await detail(reservado)).cotizacion});
 const antesPago=await detail(parcial),antesReal=await detail(real);
 const fichas=async()=> (await db.query('select id from public.clientes order by id')).rows;
 const originales=await fichas();
 await move('2001-01-01');
 assert.deepEqual((await limpiar()).eliminados,{prestamos:2,clientes:0,pagos:0,cuotas:7});
 assert.equal((await db.query('select id from public.prestamos where id in ($1,$2)',[otro,solo])).rows.length,0);
 assert.deepEqual(await fichas(),originales);
 assert.equal((await limpiar()).eliminados.prestamos,0);
 await move(null);
 assert.deepEqual((await detail(parcial)).pagos,antesPago.pagos);
 assert.deepEqual((await detail(real)).pagos,antesReal.pagos);
 assert.equal((await detail(reservado)).id,reservado);
 console.log('PASS limpieza selectiva, pagos futuros, fichas compartidas y orden pendiente');
 console.log('PASS caja, duplicados, reversión de lote, reserva, firma y webhook repetido');
 await db.exec(sql('20261214190000_caja_hibrida_judicial.sql'));
 const previo=await imprimir(recibo.pago);
 await db.exec(sql('20261214203000_comprobante_atencion.sql'));
 assert.deepEqual(await imprimir(recibo.pago),previo);
 const anterior=days=>new Date(Date.parse(dia+'T12:00:00Z')-days*86400000).toISOString().slice(0,10);
 const mixto=await make('93715001',anterior(75),5);
 const grupoMixto=randomUUID();
 const fichaMixta=await detail(mixto);
 const [q1,q2,q3]=fichaMixta.resumen.cuotas;
 const efectivo=async(importe,distribucion,clave=randomUUID())=>call('caja',{
  p_prestamo:mixto,p_grupo:grupoMixto,p_cotizacion:(await detail(mixto)).cotizacion,
  p_lineas:JSON.stringify([{medio:'efectivo',importe,clave,distribucion}])});
 const ordenMixta={prestamo:mixto,grupo:grupoMixto,clave:randomUUID(),importe:12,orden:'ORDMIXTA',cotizacion:fichaMixta.cotizacion};
 for(const distribucion of [{[q1.id]:1},{[q3.id]:12},{[randomUUID()]:12},{[q1.id]:12.001,[q2.id]:-0.001}]){
  await assert.rejects(mp('crear',{...ordenMixta,distribucion}),/Reparto/);
 }
 const reparto={[q1.id]:5,[q2.id]:7};
 await mp('crear',{...ordenMixta,distribucion:reparto});
 await assert.rejects(efectivo(1),/orden digital/);
 await mp('enlazar',{...ordenMixta,enlace:'https://www.mercadopago.com.pe/'});
 const confirmarMixto=()=>mp('acreditar',{...ordenMixta,...conf,transaccion:'PAYMIXTA',fecha:new Date().toISOString()});
 const pagoMixto=(await confirmarMixto()).pago;
 assert.equal((await confirmarMixto()).pago,pagoMixto);
 const comprobante=await call('final_constancia',{p_pago:pagoMixto});
 assert.deepEqual(comprobante.cuotas.map(c=>c.importe),[5,7]);
 const [uno,dos,tres]=(await detail(mixto)).resumen.cuotas;
 assert.ok(uno.pausa_hasta && dos.pausa_hasta && !tres.pausa_hasta);
 await assert.rejects(efectivo(uno.pendiente,{[dos.id]:uno.pendiente}),/más antigua/);
 await assert.rejects(efectivo(5,{[dos.id]:4}),/Reparto/);
 const k=randomUUID();
 const [p1]=await efectivo(5,{[dos.id]:5},k);
 assert.deepEqual(await efectivo(5,{[dos.id]:5},k),[p1]);
 const [p2]=await efectivo(uno.pendiente);
 assert.equal((await detail(mixto)).resumen.cuotas[0].pendiente,0);
 assert.equal(new Set([p1,p2,pagoMixto]).size,3);
 assert.equal((await db.query("select id from public.pagos where detalle_final->>'atencion'=$1",[grupoMixto])).rows.length,3);
 assert.equal((await imprimir(p1)).abierta,true);
 const cerrar=p_pago=>call('cerrar_atencion',{p_pago});
 await assert.rejects(call('cerrar_atencion',{p_pago:p1},users.chimbote),/asesor/);
 const unico=await cerrar(p2);
 assert.ok(unico.folio);
 assert.equal(unico.importe,17+uno.pendiente);
 assert.deepEqual(unico.partes.map(x=>x.medio),['yape','efectivo','efectivo']);
 assert.equal(unico.cuotas.length,2);
 assert.deepEqual(await imprimir(p1),unico);
 assert.deepEqual(await cerrar(pagoMixto),unico);
 assert.equal(await call("reservar_envio",{p_pago:unico.id},users.chimbote),false);
 assert.equal(await call("reservar_envio",{p_pago:unico.id}),true);
 assert.equal(await call("reservar_envio",{p_pago:unico.id}),false);
 await assert.rejects(efectivo(1),/cerrada/);
 await assert.rejects(mp('crear',{...ordenMixta,clave:randomUUID(),cotizacion:(await detail(mixto)).cotizacion}),/cerrada/);
 assert.equal((await call('final_detalle_web',{p_id:mixto})).estado_cliente,'Moroso');
 console.log('PASS Yape simulado y dos efectivos, reparto validado, pausa, prioridad, reintento y un comprobante');
 const sano=await make('93715002',dia,6);
 const vencido=await make('93715002',anterior(402),6);
 const verSano=()=>call('final_detalle_web',{p_id:sano});
 assert.equal((await verSano()).cliente_judicial,true);
 assert.equal((await verSano()).estado_cliente,'Judicial');
 assert.equal((await verSano()).resumen.estado,'vigente');
 await assert.rejects(make('93715002',dia,6),/deuda judicial/);
 await db.exec(sql('20261214213000_cobranza_judicial.sql'));
 // Una reserva anterior conserva sus condiciones al confirmarse.
 const antiguo=await make('93715005',anterior(75),5);
 const fichaAntigua=await detail(antiguo);
 const ordenAntigua={clave:randomUUID(),prestamo:antiguo,orden:'ORDANTIGUA',importe:2,
  cotizacion:fichaAntigua.cotizacion,distribucion:{[fichaAntigua.resumen.cuotas[1].id]:2}};
 await mp('crear',ordenAntigua);
 await mp('enlazar',{...ordenAntigua,enlace:'https://www.mercadopago.com.pe/'});
 await db.exec(sql('20261214233000_abonos_cronologicos.sql'));
 const previaConfirmada=await mp('acreditar',{...conf,...ordenAntigua,transaccion:'PAYANTIGUA',fecha:new Date().toISOString()});
 assert.equal((await imprimir(previaConfirmada.pago)).cuotas[0].numero,2);
 assert.deepEqual(await imprimir(p1),unico);
 const cron=await make('93715006',anterior(100),5);
 const inicialCron=await detail(cron);
 const [ca,cb,cc]=inicialCron.resumen.cuotas;
 const grupoCron=randomUUID();
 const ordenCron={clave:randomUUID(),prestamo:cron,grupo:grupoCron,orden:'ORDCRON',importe:3,cotizacion:inicialCron.cotizacion};
 const manual={[ca.id]:1,[cb.id]:1,[cc.id]:1};
 await assert.rejects(mp('crear',{...ordenCron,distribucion:manual}),/Reparto manual/);
 const cajaCron=async(importe,distribucion)=>call('caja',{p_prestamo:cron,p_grupo:grupoCron,
  p_cotizacion:(await detail(cron)).cotizacion,p_lineas:JSON.stringify([{medio:'efectivo',importe,clave:randomUUID(),distribucion}])});
 await assert.rejects(cajaCron(3,manual),/automática/);
 await mp('crear',ordenCron);
 await mp('enlazar',{...ordenCron,enlace:'https://www.mercadopago.com.pe/'});
 const abonoCron=await mp('acreditar',{...conf,...ordenCron,transaccion:'PAYCRON',fecha:new Date().toISOString()});
 const [primeraCron,segundaCron,terceraCron]=(await detail(cron)).resumen.cuotas;
 assert.ok(primeraCron.pausa_hasta && !segundaCron.pausa_hasta && !terceraCron.pausa_hasta);
 assert.equal(segundaCron.pendiente,cb.pendiente);
 assert.equal(terceraCron.pendiente,cc.pendiente);
 await cajaCron(primeraCron.pendiente+2);
 const finCron=await cerrar(abonoCron.pago);
 assert.deepEqual(finCron.cuotas.map(q=>[q.numero,q.importe]),[[1,ca.pendiente],[2,2]]);
 assert.equal(finCron.partes.length,2);
 assert.equal((await detail(cron)).resumen.cuotas[2].pendiente,cc.pendiente);
 console.log('PASS orden cronológico, rechazo del reparto manual, pausa individual, pago híbrido y reserva anterior');
 const verLegal=()=>call('final_detalle_web',{p_id:vencido});
 const recuperar=async(id,importe,referencia,clave=randomUUID())=>call('recuperar_judicial',{
  p_prestamo:id,p_importe:importe,p_clave:clave,p_referencia:referencia,p_cotizacion:(await detail(id)).cotizacion
 });
 assert.equal((await verLegal()).permiso_legal,false);
 await assert.rejects(mp('crear',{prestamo:vencido,clave:randomUUID(),cotizacion:(await detail(vencido)).cotizacion}),/judicial/);
 await assert.rejects(recuperar(vencido,1,'LEG-0001'),/exclusivo/);
 await move('2032-01-01');
 const ordenAnterior=await mp('estado',{prestamo:reservado,clave:randomUUID()});
 const reservaPrevia={clave:ordenAnterior.clave,prestamo:reservado,orden:'ORDJUD001',importe:ordenAnterior.importe};
 assert.equal((await detail(reservado)).resumen.estado,'judicial');
 await mp('enlazar',{...reservaPrevia,enlace:'https://www.mercadopago.com.pe/'});
 const acreditarAnterior=()=>mp('acreditar',{...conf,...reservaPrevia,fecha:new Date().toISOString(),transaccion:'PAYJUD001'});
 const anteriorConfirmado=await acreditarAnterior();
 assert.ok(anteriorConfirmado.pago);
 assert.equal((await acreditarAnterior()).pago,anteriorConfirmado.pago);
 console.log('PASS conciliación única de una orden anterior al pase judicial');
 const normal=await make('93715004','2032-01-01',4);
 const judicialHermano=await make('93715004','2030-01-01',4);
 await assert.rejects(pay(judicialHermano,1),/judicial/);
 assert.ok(await pay(normal,1));
 assert.equal((await detail(normal)).resumen.estado,'vigente');
 await assert.rejects(pay(vencido,1),/judicial/);
 await db.query('insert into private.personal_legal(asesor) values($1)',[users.trujillo]);
 assert.equal((await verLegal()).permiso_legal,true);
 await assert.rejects(pay(vencido,1),/judicial/);
 await assert.rejects(recuperar(normal,1,'LEG-0001'),/no se encuentra/);
 const keyLegal=randomUUID();
 const parteLegal=await recuperar(vencido,1,'LEG-0001',keyLegal);
 assert.equal(await recuperar(vencido,1,'LEG-0001',keyLegal),parteLegal);
 assert.equal((await imprimir(parteLegal)).medio_pago,'legal');
 assert.ok((await imprimir(parteLegal)).folio);
 await assert.rejects(recuperar(vencido,1,'leg-0001'),/ya fue registrada/);
 await recuperar(vencido,(await detail(vencido)).resumen.deuda_pendiente,'LEG-0002');
 await recuperar(sano,(await detail(sano)).resumen.deuda_pendiente,'LEG-0003');
 console.log('PASS bloqueo en caja y MP, autorización legal, referencia única y recuperación parcial y total');
 assert.equal((await verSano()).cliente_judicial,false);
 assert.equal((await verSano()).estado_cliente,'Al día');
 assert.ok(await make('93715002','2032-01-01',6));
 console.log('PASS bloqueo judicial por cliente, préstamos independientes y rehabilitación');
 await move(null);
 const crearMinimo=async(documento,fecha)=>call('final_confirmar_prestamo',{
   p_datos:{tipo:'dni',documento,nombres:'CLIENTE',apellidos:'PRUEBA MINIMOS',fecha_prestamo:fecha,
     reloj_revision:(await call('final_contexto_fecha')).revision},
   p_monto:10.75,p_meses:1,p_clave:randomUUID()});
 const digitalMin=await crearMinimo('93715007',dia);
 const fichaMin=await detail(digitalMin);
 assert.equal(fichaMin.resumen.deuda_pendiente,10.99);
 const datosMin={prestamo:digitalMin,clave:randomUUID(),grupo:randomUUID(),cotizacion:fichaMin.cotizacion,orden:'ORDMIN001'};
 const previaMin=await crearMinimo('93715008',dia);
 const antiguaMin={...datosMin,clave:randomUUID(),grupo:randomUUID(),prestamo:previaMin,importe:0.50,orden:'ORDMIN002',
  cotizacion:(await detail(previaMin)).cotizacion};
 await mp('crear',antiguaMin);
 await mp('enlazar',{...antiguaMin,enlace:'https://www.mercadopago.com.pe/'});
 await db.exec(sql('20261214235500_minimos_caja.sql'));
 assert.ok((await mp('acreditar',{...antiguaMin,...conf,fecha:new Date().toISOString(),transaccion:'PAYMIN002'})).pago);
 await assert.rejects(mp('crear',{...datosMin,importe:0.99}),/mínimo digital/);
 await assert.rejects(mp('crear',{...datosMin,importe:10}),/Saldo insuficiente/);
 const correctoMin={...datosMin,importe:10.49};
 await mp('crear',correctoMin);
 await mp('enlazar',{...correctoMin,enlace:'https://www.mercadopago.com.pe/'});
 assert.ok((await mp('acreditar',{...correctoMin,...conf,fecha:new Date().toISOString(),transaccion:'PAYMIN001'})).pago);
 assert.equal((await detail(digitalMin)).resumen.deuda_pendiente,0.50);
 await move('2032-01-01');
 const cajaMin=await crearMinimo('93715009','2032-01-01');
 await assert.rejects(pay(cajaMin,0.01),/múltiplos/);
 await assert.rejects(pay(cajaMin,1.11),/múltiplos/);
 await assert.rejects(pay(cajaMin,10),/Saldo insuficiente/);
 await assert.rejects(call('caja',{p_prestamo:cajaMin,p_grupo:randomUUID(),p_cotizacion:(await detail(cajaMin)).cotizacion,
  p_lineas:JSON.stringify([0.1,9.9].map(importe=>({importe,medio:'efectivo',clave:randomUUID()})))}),/Saldo insuficiente/);
 assert.equal((await detail(cajaMin)).resumen.deuda_pendiente,10.99);
 await pay(cajaMin,0.1);
 await pay(cajaMin,9.8);
 assert.equal((await detail(cajaMin)).resumen.deuda_pendiente,1.09);
 console.log('PASS mínimos, saldo cobrable, lote atómico y respeto de reservas previas');
 // Transferencia verificada por Mercado Pago: orden previa al pase judicial, referencia única y sin registro manual.
 await move(null);
 const prestamoBanca=await make('93715010',anterior(40),3);
 const ordenBanca={clave:randomUUID(),prestamo:prestamoBanca,grupo:randomUUID(),orden:'ORDBANCA01',importe:25,
  cotizacion:(await detail(prestamoBanca)).cotizacion};
 await mp('crear',ordenBanca);
 await mp('enlazar',{...ordenBanca,enlace:'https://www.mercadopago.com.pe/'});
 await move('2032-01-01');
 assert.equal((await detail(prestamoBanca)).resumen.estado,'judicial');
 const acreditarBanca=()=>mp('acreditar',{...ordenBanca,...conf,medio:'transferencia',transaccion:'PAYBANCA01',fecha:new Date().toISOString()});
 await assert.rejects(acreditarBanca(),/cobranza judicial/);
 await db.exec(sql('20261215190000_transferencia_verificada.sql'));
 const banca=await acreditarBanca();
 assert.ok(banca.pago);
 assert.equal((await acreditarBanca()).pago,banca.pago);
 const comprobanteBanca=await imprimir(banca.pago);
 assert.equal(comprobanteBanca.medio_pago,'transferencia');
 const filaBanca=(await db.query('select medio_pago,referencia_operacion,detalle_final->>\'verificado_mp\' verificado from public.pagos where id=$1',[banca.pago])).rows[0];
 assert.equal(filaBanca.referencia_operacion,'PAYBANCA01');
 assert.ok(filaBanca.verificado);
 await assert.rejects(pay(prestamoBanca,1),/judicial/);
 await move(null);
 const otraBanca=await make('93715011',dia,3);
 await assert.rejects(call('caja',{p_prestamo:otraBanca,p_grupo:randomUUID(),p_cotizacion:(await detail(otraBanca)).cotizacion,
  p_lineas:JSON.stringify([{medio:'transferencia',importe:25,referencia:'PAYMANUAL1',clave:randomUUID()}])}),/proveedor/);
 console.log('PASS transferencia verificada: medio registrado, conciliación previa a judicial, idempotencia y sin registro manual');
 // Orden en revisión liberada tras confirmar un cierre sin dinero: no crea pagos y desbloquea el préstamo.
 const prestamoRev=await make('93715012',dia,3);
 const ordenRev={clave:randomUUID(),prestamo:prestamoRev,grupo:randomUUID(),orden:'ORDREV001',importe:1.3,
  cotizacion:(await detail(prestamoRev)).cotizacion};
 await mp('crear',ordenRev);
 await mp('enlazar',{...ordenRev,enlace:'https://www.mercadopago.com.pe/'});
 assert.equal((await mp('revisar',ordenRev)).estado,'revisar');
 const nuevaRev={...ordenRev,clave:randomUUID(),orden:'ORDREV002',importe:2,cotizacion:(await detail(prestamoRev)).cotizacion};
 await assert.rejects(mp('crear',nuevaRev),/Ya existe/);
 await assert.rejects(mp('cancelar',{...ordenRev,orden:'ORDOTRA'}),/no vinculada/);
 const liberada=await mp('cancelar',ordenRev);
 assert.equal(liberada.estado,'cancelada');
 assert.equal(liberada.pago,null);
 assert.equal((await detail(prestamoRev)).pagos.length,0);
 assert.equal((await mp('crear',nuevaRev)).estado,'pendiente');
 console.log('PASS liberar orden en revisión: sin pago, vínculo exacto y préstamo desbloqueado');
} finally {await db.close();}
