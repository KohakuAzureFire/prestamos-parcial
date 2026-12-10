// PostgreSQL efímero; nunca conecta al Supabase real.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
process.argv.push('--serve-fechas');
await import('./fechas-prueba.test.mjs');
const {db,users,rpc,asUser}=await import('./operaciones.test.mjs');
const {rucValido}=await import('./ruc.test.mjs');
const migration=n=>fs.readFileSync(new URL('../supabase/migrations/'+n,import.meta.url),'utf8');
try {
 for(const name of ['20261208222753_optimizar_cartera_y_contexto_panel.sql','20261208231937_alcance_final_sin_cupo_y_fecha_manual.sql','20261209031338_fechas_prueba_retroceso_libre.sql','20261210192934_aclaraciones_profesor_cuotas_mora_compuesta.sql'])await db.exec(migration(name));
 await db.exec(`create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
 create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 grant execute on function auth.jwt() to authenticated;`);
 await db.exec(fs.readFileSync(new URL('../scripts/control_sesiones.sql',import.meta.url),'utf8'));
 await db.exec(migration('20261210200116_controles_prueba_y_sesion_sin_inactividad.sql'));
 const sessions={};
 for(const uid of [users.trujillo,users.chimbote]){
  sessions[uid]=randomUUID();await db.query('insert into auth.sessions values($1,$2,clock_timestamp())',[sessions[uid],uid]);
  await rpc('control_sesion',{p_accion:'iniciar'},uid,sessions[uid]);
 }
 const call=(name,args={},uid=users.trujillo)=>rpc(name,args,uid,sessions[uid]);
 const move=async fecha=>call('final_configurar_fecha',{p_fecha:fecha,p_revision:(await call('final_contexto_fecha')).revision});
 const make=async(documento,extras={},n=4,uid=users.trujillo)=>call('final_confirmar_prestamo',{
  p_datos:{tipo:'dni',documento,nombres:'CLIENTE',apellidos:'BUSQUEDA MENSUAL',fecha_prestamo:'2032-12-08',reloj_revision:(await call('final_contexto_fecha')).revision,...extras},p_monto:100,p_meses:n,p_clave:randomUUID()},uid);
 const detail=id=>call('final_detalle',{p_id:id});
 const search=(busqueda,uid=users.trujillo)=>call('final_cartera_ligera',{p_filtros:{busqueda,estado:'todos',ambito:'todas',tipo:'todos'}},uid);
 const own=()=>call('final_cartera_ligera');
 const pay=async(id,importe)=>{const d=await detail(id);return call('final_registrar_abono',{p_prestamo:id,p_importe:importe,p_clave:randomUUID(),p_cotizacion:d.cotizacion});};
 await move('2033-01-15');
 const id=await make('99880001');
 const ruc10=rucValido('1099880002'),ruc20=rucValido('2099880003');
 const business=await make(ruc10,{tipo:'ruc10'});
 const company=await make(ruc20,{tipo:'ruc20',razon_social:'BUSQUEDA ACADEMICA SAC',representante_dni:'99880003'});
 const other=await make('99880004',{},4,users.chimbote);
 const future=await make('99880005',{fecha_prestamo:'2033-01-15'},2);
 const settled=await make('99880006',{},1);
 const judicial=await make('99880007',{fecha_prestamo:'2031-12-08'},24);
 assert.equal((await search('99880001'))[0].cuotas_visibles.length,4,'Reproduce el cronograma futuro mostrado antes del arreglo');
 const beforeDetail=await detail(id);
 const snapshot=async()=> (await db.query(`select md5(jsonb_build_object('clientes',(select jsonb_agg(c order by id) from public.clientes c),'prestamos',(select jsonb_agg(p order by id) from public.prestamos p),'cuotas',(select jsonb_agg(q order by id) from public.cuotas q),'pagos',(select jsonb_agg(p order by id) from public.pagos p),'abonos',(select jsonb_agg(a order by id) from public.abonos_cuota a),'reloj',(select to_jsonb(r) from private.reloj_pruebas r))::text) hash`)).rows[0].hash;
 const before=await snapshot();
 await db.exec(migration('20261210231920_busqueda_cuotas_hasta_mes_activo.sql'));
 assert.equal(await snapshot(),before,'La migración no modifica datos de negocio ni el reloj');
 assert.deepEqual(await detail(id),beforeDetail,'Detalle, deuda y cotización conservan el cronograma completo');
 for(const [document,loan] of [['99880001',id],[ruc10,business],['99880002',business],[ruc20,company],['99880003',company],['PR-'+id.slice(0,8).toUpperCase(),id]]){
  const rows=await search(document);
  const row=rows.find(p=>p.id===loan);assert.ok(row,document);
  assert.deepEqual(row.cuotas_visibles.map(q=>q.fecha_vencimiento),['2033-01-07'],document);
  assert.ok(row.cuotas_visibles.every(q=>q.fecha_vencimiento<'2033-02-01'));
 }
 assert.deepEqual(await search('99880005'),[],'Préstamo con primera cuota del próximo mes no deja una fila vacía');
 assert.deepEqual(await search('99889999'),[],'Documento sin coincidencias');
 const remote=(await search('99880004'))[0];assert.equal(remote.id,other);assert.equal(remote.otra_sucursal,true);assert.equal(remote.cuotas_visibles.length,1);
 assert.equal((await own()).some(p=>p.id===other),false);
 assert.equal((await asUser(users.trujillo,tx=>tx.query('select id from public.prestamos where id=$1',[other]),sessions[users.trujillo])).rows.length,0,'La búsqueda no amplía la RLS de tablas');
 await assert.rejects(rpc('final_cartera_ligera',{p_filtros:{busqueda:'99880001'}},users.trujillo),/Sesión/);
 assert.equal((await db.query("select has_function_privilege('anon','public.final_cartera_ligera(jsonb)','execute') ok")).rows[0].ok,false);
 const j=(await search('99880007'))[0];assert.equal(j.id,judicial);assert.equal(j.resumen.estado,'judicial');assert.ok(j.cuotas_visibles.every(q=>q.fecha_vencimiento<'2033-02-01'));
 assert.equal((await own()).some(p=>p.id===judicial),false);
 assert.equal((await detail(judicial)).resumen.cuotas.length,24,'El detalle judicial no pierde cuotas futuras');
 await pay(settled,(await detail(settled)).resumen.deuda_pendiente);
 assert.equal((await own()).some(p=>p.id===settled),false);
 assert.equal((await search('99880006'))[0].cuotas_visibles[0].estado,'pagada');
 await pay(id,.01);assert.equal((await detail(id)).resumen.cuotas[0].pausa_hasta,'2033-02-06','Cualquier abono positivo pausa hasta el siguiente vencimiento, no hasta fin de mes');
 assert.equal((await search('99880001'))[0].cuotas_visibles[0].color,'rojo','La pausa no elimina la morosidad');
 await pay(id,(await detail(id)).resumen.cuotas[0].pendiente);
 assert.equal((await own()).find(p=>p.id===id).cuotas_visibles[0].estado,'pagada','Cuota mensual pagada permanece en inicio mientras haya cuotas futuras');
 await move('2033-01-31');assert.equal((await search('99880001'))[0].cuotas_visibles.length,1);
 await move('2033-02-01');
 assert.deepEqual((await search('99880001'))[0].cuotas_visibles.map(q=>q.fecha_vencimiento),['2033-01-07','2033-02-06'],'Incluye historial anterior y todo el mes, excluye marzo en adelante');
 assert.deepEqual((await own()).find(p=>p.id===id).cuotas_visibles.map(q=>q.fecha_vencimiento),['2033-02-06'],'Inicio conserva mes más morosas, no todo el historial pagado');
 assert.equal((await search('99880005'))[0].id,future,'Primera cuota aparece al entrar en su mes');
 assert.equal((await search('99880006'))[0].resumen.estado,'pagado','Búsqueda mantiene pagados de meses anteriores');
 assert.equal((await detail(id)).resumen.cuotas.length,4);
 await move('2032-12-28');
 const cross=await make('99880008',{fecha_prestamo:'2032-12-02'},1); // 1 enero de 2033, misma semana del 28 diciembre
 assert.deepEqual(await search('99880008'),[],'El corte mensual tiene prioridad sobre la semana que cruza de año');
 assert.equal((await detail(cross)).resumen.cuotas[0].color,'verde');
 await move('2033-01-01');assert.equal((await search('99880008'))[0].cuotas_visibles[0].color,'amarillo');
 console.log('PASS: búsqueda DNI/RUC10/RUC20/representante/código hasta el mes activo; historial pagado, judiciales y otras agencias; sin vacíos ni futuras; cambio de mes/año; detalle/cotización completos; pausa correcta; RLS y sesiones; migración sin modificar filas ni reloj.');
} finally {await db.close();}
