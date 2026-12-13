// Solo para QA local. No conectar a Supabase ni publicar este servidor.
import fs from 'node:fs';import http from 'node:http';import {randomUUID} from 'node:crypto';
process.argv.push('--serve-final');await import('./examen-final.test.mjs');
const {db,users,asUser,rpc,secret}=await import('./operaciones.test.mjs');
await db.exec(`create or replace function public.fecha_peru() returns date language sql stable set search_path='' as $$select '2026-12-08'::date$$`);
// Reinicia solo la base efímera de QA, nunca la base remota.
await db.exec('truncate public.clientes,public.prestamos,public.pagos,public.cuotas restart identity cascade');
await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261208190342_fechas_prueba_busqueda_simple_nombres_asesores.sql',import.meta.url),'utf8'));
const optimizacion=new URL('../supabase/migrations/20261208222753_optimizar_cartera_y_contexto_panel.sql',import.meta.url);
if(fs.existsSync(optimizacion))await db.exec(fs.readFileSync(optimizacion,'utf8'));
for(const [i,nombre,fecha] of [[1,'MOROSO','2026-12-05'],[2,'HOY','2026-12-08'],[3,'SEMANA','2026-12-11'],[4,'MES','2026-12-20']]){
 const id=await rpc('final_confirmar_prestamo',{p_datos:{tipo:'dni',documento:'8200000'+i,nombres:'CLIENTE',apellidos:nombre+' PRUEBA',reloj_revision:0},p_monto:1000,p_meses:3,p_clave:randomUUID()},users.trujillo);
 await db.query('update public.cuotas set fecha_vencimiento=$1 where prestamo_id=$2 and numero_cuota=1',[fecha,id]);
}
const ultimo=(await db.query('select id from public.prestamos order by created_at desc,id limit 1')).rows[0].id;
const cotizacion=await rpc('final_detalle',{p_id:ultimo},users.trujillo);
const reciboQA=await rpc('final_registrar_abono',{p_prestamo:ultimo,p_importe:50,p_clave:randomUUID(),p_cotizacion:cotizacion.cotizacion},users.trujillo);
await db.exec(`create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
grant execute on function auth.jwt() to authenticated;`);
await db.exec(fs.readFileSync(new URL('../scripts/control_sesiones.sql',import.meta.url),'utf8'));
await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261208225500_simplificar_sesion_panel_examen.sql',import.meta.url),'utf8'));
await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261208231937_alcance_final_sin_cupo_y_fecha_manual.sql',import.meta.url),'utf8'));
for(const n of ['20261209031338_fechas_prueba_retroceso_libre.sql','20261210192934_aclaraciones_profesor_cuotas_mora_compuesta.sql','20261210200116_controles_prueba_y_sesion_sin_inactividad.sql','20261210231920_busqueda_cuotas_hasta_mes_activo.sql','20261211014905_detener_mora_al_pasar_a_judicial.sql','20261212010000_aclaraciones_mora_precision_judicial_360.sql','20261212011000_cartera_pagadas_y_busqueda_judicial.sql','20261213153004_cartera_visible_y_detalle_compacto.sql','20261213163000_historial_por_cuota.sql'])await db.exec(fs.readFileSync(new URL('../supabase/migrations/'+n,import.meta.url),'utf8'));
const jwt=(uid,sid)=>[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:uid,session_id:sid,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+7200})).toString('base64url'),'local-test-signature'].join('.');
const usuario=id=>({id,email:id===users.trujillo?'trujillo@test.local':'chimbote@test.local',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()});
const rows=async(uid,sid,sql,args=[])=> (await asUser(uid,tx=>tx.query(sql,args),sid)).rows;
const tables=new Set(['asesores','agencias','parametros_negocio','clientes','clientes_resumen','prestamos','prestamos_resumen','cuotas','verificaciones_con_agencia','verificaciones_ruc']);
const metricas={};
http.createServer(async(req,res)=>{res.setHeader('Access-Control-Allow-Origin',req.headers.origin||'http://127.0.0.1:3001');res.setHeader('Access-Control-Allow-Headers',req.headers['access-control-request-headers']||'authorization,apikey,content-type,x-client-info,prefer,x-supabase-api-version');res.setHeader('Access-Control-Allow-Private-Network','true');res.setHeader('Access-Control-Allow-Methods','GET,POST,DELETE,OPTIONS');res.setHeader('Access-Control-Expose-Headers','content-range');if(req.method==='OPTIONS'){res.end();return;}
 const url=new URL(req.url,'http://localhost:54329');let body='';for await(const chunk of req)body+=chunk;let args={};try{args=body?JSON.parse(body):{};}catch{}
 const token=(req.headers.authorization||'').replace(/^Bearer /,'');let uid=users.chimbote,sid;try{const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));uid=claims.sub||uid;sid=claims.session_id;}catch{}
 const send=(status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
 if(url.pathname==='/__metricas'){if(req.method==='DELETE')for(const k of Object.keys(metricas))delete metricas[k];send(200,metricas);return;}
 if(process.env.QA_LATENCIA_MS)await new Promise(r=>setTimeout(r,Number(process.env.QA_LATENCIA_MS)));
 const recurso=req.method+' '+url.pathname;metricas[recurso]=(metricas[recurso]||0)+1;
 try{
 if(url.pathname==='/auth/v1/token'){
  const agencia=(args.email||'').replace(/^asesor\./,'').split('@')[0];
  const asesor=(await db.query('select a.id from public.asesores a join public.agencias g on g.id=a.agencia_id where lower(g.nombre)=$1',[agencia])).rows[0];
  if(!asesor){send(400,{message:'Agencia de prueba inválida'});return;}
  uid=asesor.id;sid=randomUUID();await db.query('insert into auth.sessions values($1,$2,clock_timestamp())',[sid,uid]);send(200,{access_token:jwt(uid,sid),refresh_token:'local-refresh',token_type:'bearer',expires_in:7200,expires_at:Math.floor(Date.now()/1000)+7200,user:usuario(uid)});return;}
 if(url.pathname==='/auth/v1/user'){send(200,usuario(uid));return;}
 if(url.pathname==='/auth/v1/logout'){await db.query('delete from auth.sessions where id=$1',[sid]);send(200,{});return;}
 if(url.pathname==='/__sesion'&&req.method==='POST'){await db.query("update private.sesiones_asesor set ultima_actividad=clock_timestamp()-($1 * interval '1 second') where asesor_id=$2",[args.segundos,users.trujillo]);send(200,{});return;}
 if(url.pathname==='/__fixture'){send(200,{prestamo:ultimo,pago:reciboQA});return;}
 if(url.pathname==='/__count'){send(200,(await db.query('select count(*)::int n from public.clientes')).rows[0]);return;}
 if(url.pathname==='/__state'){send(200,(await db.query("select c.dni,c.ruc,p.id from public.clientes c join public.prestamos p on p.cliente_id=c.id where p.conciliado and c.ruc is not null order by p.created_at desc")).rows);return;}
 if(url.pathname==='/__atraso'&&req.method==='POST'){await db.query('update public.cuotas set fecha_vencimiento=public.fecha_peru()-30 where prestamo_id=$1 and numero_cuota=1',[args.loan]);send(200,{});return;}
 if(url.pathname.startsWith('/rest/v1/rpc/')){const name=url.pathname.split('/').at(-1);if(!/^[a-z_]+$/.test(name))throw new Error('RPC inválida');send(200,await rpc(name,args,uid,sid));return;}
 const table=url.pathname.split('/').at(-1);if(!tables.has(table)){send(404,{message:'Recurso de prueba no disponible'});return;}
 const params=[];const where=[];for(const [k,v] of url.searchParams){if(['select','order','limit','offset'].includes(k))continue;if(!/^[a-z_]+$/.test(k))continue;if(v.startsWith('eq.')){params.push(v.slice(3));where.push(k+'=$'+params.length);}else if(v.startsWith('in.(')){const vals=v.slice(4,-1).split(',');params.push(vals);where.push(k+'::text=any($'+params.length+'::text[])');}}
 const order=url.searchParams.get('order');const orderSql=order&&/^[a-z_]+\.(asc|desc)$/.test(order)?' order by '+order.replace('.',' '):'';
 let result=await rows(uid,sid,'select * from public.'+table+(where.length?' where '+where.join(' and '):'')+orderSql,params);
 const offset=Number(url.searchParams.get('offset')||0),limit=Number(url.searchParams.get('limit')||1000);result=result.slice(offset,offset+limit);
 const select=url.searchParams.get('select')||'*';
 if(table==='asesores'&&select.includes('agencias('))for(const a of result)a.agencias=(await rows(uid,sid,'select * from public.agencias where id=$1',[a.agencia_id]))[0];
 if((table==='prestamos'||table==='prestamos_resumen')&&select.includes('clientes:clientes!prestamos_cliente_id_fkey('))for(const p of result){p.clientes=(await rows(uid,sid,'select * from public.clientes where id=$1',[p.cliente_id]))[0];if(select.includes('agencias('))p.agencias=(await rows(uid,sid,'select * from public.agencias where id=$1',[p.agencia_id]))[0];if(select.includes('asesores('))p.asesores={nombre_completo:'Asesor de origen'};if(select.includes('cuotas('))p.cuotas=await rows(uid,sid,'select * from public.cuotas where prestamo_id=$1',[p.id]);}
 if((req.headers.accept||'').includes('vnd.pgrst.object')){if(result.length!==1){send(406,{code:'PGRST116',details:result.length===0?'The result contains 0 rows':'Multiple rows',message:'No se encontró un único registro'});return;}result=result[0];}
 send(200,result);
 }catch(e){send(e.code==='42501'?403:400,{message:e.message,code:e.code||'TEST_ERROR'});}
}).listen(54329,'127.0.0.1',()=>console.log('Servidor de pruebas aislado listo en 54329; clave de firma local '+(secret?'configurada':'ausente')));
