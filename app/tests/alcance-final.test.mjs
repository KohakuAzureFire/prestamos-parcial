// Pruebas con PostgreSQL efímero. No consulta Supabase ni altera producción.
import assert from 'node:assert/strict';import fs from 'node:fs';import {randomUUID} from 'node:crypto';import {performance} from 'node:perf_hooks';
import {errorMonto} from '../src/lib/monto.ts';
process.argv.push('--serve-fechas');await import('./fechas-prueba.test.mjs');
const {db,users,rpc}=await import('./operaciones.test.mjs');const {rucValido}=await import('./ruc.test.mjs');
try{
 const context=()=>rpc('final_contexto_fecha',{},users.trujillo);
 const revision=(await context()).revision;
 const datos=(documento='99100001')=>({tipo:'dni',documento,nombres:'CLIENTE',apellidos:'ALCANCE FINAL',fecha_prestamo:'2031-02-01',reloj_revision:revision});
 const crear=(d=datos(),m=100,n=3,clave=randomUUID(),uid=users.trujillo)=>rpc('final_confirmar_prestamo',{p_datos:d,p_monto:m,p_meses:n,p_clave:clave},uid);
 // Antes del cambio, confirmar recorre todas las cuotas del mismo responsable.
 for(let i=0;i<20;i++)await crear(datos(),100,60);
 const muestras=async()=>{const v=[];for(let i=0;i<3;i++){const t=performance.now();await crear(datos(),1,1);v.push(performance.now()-t);}return v.sort((a,b)=>a-b)[1];};
 const antesMs=await muestras();
 await db.exec('create index if not exists idx_prestamos_cliente on public.prestamos(cliente_id);create index if not exists prestamos_cliente_idx on public.prestamos(cliente_id);');
 const huella=async()=> (await db.query(`select md5(jsonb_build_object('clientes',(select jsonb_agg(t order by id) from public.clientes t),'prestamos',(select jsonb_agg(t order by id) from public.prestamos t),'cuotas',(select jsonb_agg(t order by id) from public.cuotas t),'pagos',(select jsonb_agg(t order by id) from public.pagos t),'abonos',(select jsonb_agg(t order by id) from public.abonos_cuota t),'identidades',(select jsonb_agg(t order by id) from public.verificaciones_identidad t))::text) h`)).rows[0].h;
 const antes=await huella();await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261208231937_alcance_final_sin_cupo_y_fecha_manual.sql',import.meta.url),'utf8'));
 assert.equal(await huella(),antes,'La migración no modifica ninguna fila de negocio');
 assert.equal((await db.query("select to_regclass('public.prestamos_cliente_idx') eliminado,to_regclass('public.idx_prestamos_cliente') conservado")).rows[0].eliminado,null);
 const despuesMs=await muestras();
 // Impide que una regresión vuelva a consultar el motor de cupo al confirmar.
 await db.exec(`create or replace function private.final_situacion(p_persona uuid,p_hoy date default private.final_fecha()) returns jsonb language plpgsql stable security definer set search_path='' as $$begin raise exception 'NO consultar cupo o elegibilidad al confirmar';end$$;`);
 const verificaciones=(await db.query('select count(*)::int n from public.verificaciones_identidad')).rows[0].n;
 const grande=await crear(datos(),25000,3);assert.ok(grande);
 await db.query("update public.cuotas set fecha_vencimiento='2029-01-01' where prestamo_id=$1 and numero_cuota=1",[grande]);
 await db.query('update public.prestamos set conciliado=false where id=$1',[grande]);
 assert.ok(await crear(datos(),15000,2),'Permite nuevo préstamo con deuda previa, judicial o historial no conciliado');
 assert.equal((await db.query('select count(*)::int n from public.verificaciones_identidad')).rows[0].n,verificaciones,'No agrega verificaciones de identidad por cada préstamo manual');
 assert.equal((await db.query("select count(*)::int n from public.clientes where dni='99100001'")).rows[0].n,1,'Una sola persona global aunque tenga varios préstamos');
 const negocio={...datos(),tipo:'ruc10',documento:rucValido('1099100001')};
 const n=await crear(negocio,12000,2);const ids=(await db.query('select cliente_id from public.prestamos where id=any($1::uuid[])',[ [grande,n] ])).rows;assert.equal(ids[0].cliente_id,ids[1].cliente_id);
 const empresa={...datos(),tipo:'ruc20',documento:rucValido('2099100001'),representante_dni:'99100001',razon_social:'EMPRESA ACADEMICA'};
 assert.ok(await crear(empresa,30000,2));assert.ok(await crear(empresa,30000,2,randomUUID(),users.chimbote));
 // Fecha anterior editable sin activar reloj simulado.
 await db.exec(`create or replace function public.fecha_peru() returns date language sql stable set search_path='' as $$select '2031-02-01'::date$$;`);
 await rpc('final_configurar_fecha',{p_fecha:null,p_revision:(await context()).revision},users.trujillo);
 const manual={...datos('99100002'),fecha_prestamo:'2030-12-08',reloj_revision:(await context()).revision};
 const clave=randomUUID();const id=await crear(manual,20000,3,clave);
 assert.equal(await crear(manual,20000,3,clave),id,'Reintento idempotente');
 const cuotas=(await db.query('select numero_cuota,fecha_vencimiento::text fecha,amortizacion::numeric capital,saldo::numeric saldo from public.cuotas where prestamo_id=$1 order by numero_cuota',[id])).rows;
 assert.deepEqual(cuotas.map(q=>q.fecha),['2031-01-07','2031-02-06','2031-03-08']);assert.equal(cuotas.at(-1).saldo,'0.00');assert.equal(cuotas.reduce((s,q)=>s+Number(q.capital),0),20000);
 for(const monto of [null,0,-1,.001,'NaN','Infinity','-Infinity',10000000000])await assert.rejects(crear(manual,monto),/Monto/);
 for(const meses of [null,0,61])await assert.rejects(crear(manual,100,meses),/plazo/);
 await assert.rejects(crear({...manual,fecha_prestamo:'2031-02-02'}),/posterior/);
 await assert.rejects(crear({...manual,fecha_prestamo:'2031-02-30'}),/date|range/i);
 await assert.rejects(crear({...manual,reloj_revision:manual.reloj_revision-1}),/fecha del sistema cambió/);
 const filasAntes=await huella();await assert.rejects(crear({...manual,documento:'99100003',nombres:'123'}));assert.equal(await huella(),filasAntes,'Un registro inválido no guarda personas ni cuotas');
 for(const valor of ['0','-1','1.001','NaN','Infinity','texto','10000000000'])assert.ok(errorMonto(valor));
 for(const valor of ['0.01','10000.01','30000.50','9999999999.99'])assert.equal(errorMonto(valor),'');
 assert.equal((await db.query("select has_function_privilege('anon','public.final_confirmar_prestamo(jsonb,numeric,integer,uuid)','execute') acceso")).rows[0].acceso,false);
 const deuda=await rpc('final_detalle',{p_id:id},users.trujillo);assert.equal(deuda.resumen.color,'rojo');
 const pago=await rpc('final_registrar_abono',{p_prestamo:id,p_importe:Number(deuda.resumen.mora_pendiente)+100,p_clave:randomUUID(),p_cotizacion:deuda.cotizacion,p_medio:'yape',p_referencia:'PRUEBA-0001'},users.trujillo);
 const recibo=await rpc('final_constancia',{p_pago:pago},users.trujillo);assert.equal(recibo.medio_pago,'yape');
 await rpc('final_configurar_fecha',{p_fecha:'2031-02-28',p_revision:(await context()).revision},users.trujillo);
 assert.equal((await rpc('final_detalle',{p_id:id},users.trujillo)).resumen.cuotas[0].mora_pendiente,0,'Amortización pausa la mora de esa cuota en febrero');
 await rpc('final_configurar_fecha',{p_fecha:'2031-03-01',p_revision:(await context()).revision},users.trujillo);
 assert.ok((await rpc('final_detalle',{p_id:id},users.trujillo)).resumen.cuotas[0].mora_pendiente>0,'En marzo se reactiva sobre el saldo');
 assert.deepEqual(await rpc('final_constancia',{p_pago:pago},users.trujillo),recibo,'Constancia inmutable después de cambiar fecha');
 console.log('MEDICION CONFIRMAR: '+JSON.stringify({prestamosPrevios:20,cuotasPorPrestamo:60,antesMs,despuesMs}));
 console.log('PASS: ALCANCE — sin cupo/bloqueo por deuda, DNI/RUC global, fecha manual, 30 días, valores inválidos, rollback, idempotencia, identidad sin verificaciones repetidas e índice duplicado retirado sin cambiar filas.');
}finally{await db.close();}
