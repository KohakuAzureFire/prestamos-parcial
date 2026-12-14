-- Cada parte de una atención tiene su propia clave y comprobante.
alter table private.orden_mp add column distribucion jsonb;

create function private.validar_reparto(res jsonb, importe numeric, reparto jsonb)
returns void language plpgsql set search_path='' as $$
declare primera numeric; partida record; monto numeric; suma numeric:=0; limite numeric;
begin
 if reparto is null then return; end if;
 if jsonb_typeof(reparto)<>'object' then raise exception 'Reparto inválido.'; end if;
 select (q->>'pendiente')::numeric into primera from jsonb_array_elements(res->'cuotas') q
 where (q->>'pendiente')::numeric>0 order by q->>'fecha_vencimiento',(q->>'numero_cuota')::int limit 1;
 if importe>=primera then raise exception 'Reparto no permitido. Corresponde cubrir la cuota más antigua.'; end if;
 for partida in select * from jsonb_each(reparto) loop
  if jsonb_typeof(partida.value)<>'number' then raise exception 'Reparto inválido.'; end if;
  monto:=partida.value::numeric;
  select (q->>'pendiente')::numeric into limite from jsonb_array_elements(res->'cuotas') q
   where q->>'id'=partida.key and (q->>'fecha_vencimiento')::date<(res->>'fecha_cotizacion')::date;
  if limite is null or monto<=0 or monto<>round(monto,2) or monto>limite then
   raise exception 'Reparto inválido. Revisa el importe y las cuotas vencidas.';
  end if;
  suma:=suma+monto;
 end loop;
 if suma<>importe then raise exception 'Reparto incompleto. La suma debe coincidir con el abono.'; end if;
end$$;
revoke all on function private.validar_reparto(jsonb,numeric,jsonb) from public,anon,authenticated;

create function private.deuda_judicial(cliente uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.prestamos p where p.cliente_id=cliente and p.estado='confirmado'
 and private.final_resumen(p.id)->>'estado'='judicial')
$$;
create function private.control_judicial() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.estado='confirmado' then
  perform pg_advisory_xact_lock(781563::bigint);
  if private.deuda_judicial(new.cliente_id) then
   raise exception 'Cliente con deuda judicial pendiente. No puede obtener otro préstamo.';
  end if;
 end if;
 return new;
end$$;
revoke all on function private.deuda_judicial(uuid),private.control_judicial() from public,anon,authenticated;
create trigger control_judicial before insert or update of estado on public.prestamos
 for each row execute function private.control_judicial();

create or replace function private.cobro_distribuido(p_prestamo uuid,p_importe numeric,p_clave uuid,p_cotizacion text,p_medio text,p_referencia text,operador uuid,dia date,verificado timestamptz,grupo uuid,reparto jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare disponible numeric;a public.asesores;pr public.prestamos;prev public.pagos;res jsonb;q jsonb;resto numeric;mor numeric;intr numeric;cap numeric;pid uuid;cant int:=0;detalle jsonb;begin
 select * into strict a from public.asesores where id=operador;perform pg_advisory_xact_lock(781563::bigint);select * into pr from public.prestamos where id=p_prestamo and estado='confirmado' for update;
 if pr.id is null then raise exception 'Préstamo inexistente.';end if;
 if p_clave is null or p_importe is null or p_importe<=0 or p_importe::text in ('NaN','Infinity','-Infinity') or p_importe<>round(p_importe,2) then raise exception 'Abono inválido.';end if;
 if p_medio is null or p_medio not in ('efectivo','yape','transferencia','mercadopago') or length(coalesce(p_referencia,''))>80 or p_medio<>'efectivo' and trim(coalesce(p_referencia,''))!~'^[A-Za-z0-9/-]{4,80}$' then raise exception 'Medio o referencia de operación inválidos.';end if;
 select * into prev from public.pagos where clave_operacion=p_clave;
 if prev.id is not null then
  if prev.modo_final and prev.asesor_id=a.id and prev.prestamo_id=p_prestamo and prev.importe=p_importe and prev.medio_pago=p_medio and coalesce(prev.referencia_operacion,'')=coalesce(trim(p_referencia),'') then return prev.id;end if;
  raise exception 'La clave pertenece a otro cobro.';
 end if;
 if dia<pr.fecha_prestamo then raise exception 'La fecha de cobro no puede ser anterior al préstamo.';end if;
 if dia<(select max(fecha_operacion) from public.pagos where verificado is null or prestamo_id=pr.id) then raise exception 'La fecha del sistema es anterior a un pago confirmado. Actualiza antes de cobrar.';end if;
 if not pr.conciliado then raise exception 'Primero concilie el historial del préstamo.';end if;
 res:=private.final_resumen(pr.id,dia);
 if verificado is null and md5(res::text) is distinct from p_cotizacion then raise exception 'La deuda cambió o pasó el día. Actualiza antes de cobrar.';end if;
 if p_importe>(res->>'deuda_pendiente')::numeric then raise exception 'El abono supera la deuda pendiente.';end if;
 if p_medio='transferencia' and exists(select from public.pagos where medio_pago='transferencia' and upper(referencia_operacion)=upper(trim(p_referencia))) then raise exception 'Transferencia ya registrada.';end if;
 perform private.validar_reparto(res,p_importe,reparto);
 -- Snapshot antes de insertar: el comprobante conserva identidad, método y desgloses.
 detalle:=jsonb_build_object('cliente',coalesce(pr.identidad_contrato->>'razon_social',nullif(concat_ws(' ',pr.identidad_contrato->>'nombres',pr.identidad_contrato->>'apellidos'),'')),
 'dni',pr.identidad_contrato->>'dni','ruc',pr.identidad_contrato->>'ruc','agencia_origen',(select nombre from public.agencias where id=pr.agencia_id),
 'agencia_cobro',(select nombre from public.agencias where id=a.agencia_id),'asesor',a.nombre_completo,'fecha_cotizacion',dia,'demostracion_medio',false,'verificado_mp',verificado,'atencion',grupo,'comprobante',case when length(pr.identidad_contrato->>'ruc')=11 then 'Factura' else 'Boleta' end,'fecha_operacion',dia,'fecha_simulada',(verificado is null and (select fecha_simulada is not null from private.reloj_pruebas where unico)));
 insert into public.pagos(prestamo_id,agencia_id,asesor_id,importe,clave_operacion,cantidad_cuotas,modo_final,medio_pago,referencia_operacion,detalle_final,fecha_operacion,fecha_simulada)
 values(pr.id,a.agencia_id,a.id,p_importe,p_clave,1,true,p_medio,nullif(trim(p_referencia),''),detalle,dia,(verificado is null and (select fecha_simulada is not null from private.reloj_pruebas where unico))) returning id into pid;
 resto:=p_importe;
 for q in select value from jsonb_array_elements(res->'cuotas') order by (value->>'fecha_vencimiento')::date,(value->>'numero_cuota')::integer loop
  if resto<=0 then exit;end if;if (q->>'pendiente')::numeric=0 then continue;end if;
  disponible:=case when reparto is null then resto else (reparto->>(q->>'id'))::numeric end;
  if disponible is null then continue; end if;
  mor:=least(disponible,(q->>'mora_pendiente')::numeric);
  intr:=least(disponible-mor,(q->>'interes_pendiente')::numeric);
  cap:=least(disponible-mor-intr,(q->>'capital_pendiente')::numeric);
  resto:=resto-mor-intr-cap;
  insert into public.abonos_cuota(pago_id,cuota_id,fecha,capital,interes,mora) values(pid,(q->>'id')::uuid,dia,cap,intr,mor);cant:=cant+1;
 end loop;
 if resto<>0 or cant=0 then raise exception 'No se pudo distribuir el abono.';end if;
 return pid;
end$$;
revoke all on function private.cobro_distribuido(uuid,numeric,uuid,text,text,text,uuid,date,timestamptz,uuid,jsonb) from public,anon,authenticated;
create or replace function private.aplicar_cobro(p_prestamo uuid,p_importe numeric,p_clave uuid,p_cotizacion text,p_medio text,p_referencia text,operador uuid,dia date,verificado timestamptz,grupo uuid) returns uuid language sql security definer set search_path='' as $$
 select private.cobro_distribuido($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,null)
$$;
create or replace function private.caja(p_prestamo uuid,p_grupo uuid,p_lineas jsonb,p_cotizacion text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.asesores:=private.asesor(); l jsonb; ids jsonb:='[]'; firma text:=p_cotizacion; pid uuid;
begin
 perform pg_advisory_xact_lock(781563::bigint);
 if p_grupo is null or jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) not between 1 and 20 then raise exception 'Atención inválida.';end if;
 if exists(select from private.orden_mp where prestamo=p_prestamo and estado in ('pendiente','revisar')) then raise exception 'Resuelve la orden digital antes de cobrar.';end if;
 if exists(select from jsonb_array_elements(p_lineas) x join public.pagos pa on pa.clave_operacion=(x->>'clave')::uuid where pa.detalle_final->>'atencion' is distinct from p_grupo::text) then raise exception 'Operación de otra atención.';end if;
 if exists(select from jsonb_array_elements(p_lineas) x group by x->>'clave' having count(*)>1) then raise exception 'Operación repetida.'; end if;
 for l in select value from jsonb_array_elements(p_lineas) loop
  if l->>'medio' is distinct from 'efectivo' then raise exception 'El cobro digital requiere confirmación del proveedor.';end if;
  pid:=private.cobro_distribuido(p_prestamo,(l->>'importe')::numeric,(l->>'clave')::uuid,firma,l->>'medio',l->>'referencia',a.id,private.final_fecha(),null,p_grupo,l->'distribucion');
  ids:=ids||to_jsonb(pid);
  firma:=md5(private.final_resumen(p_prestamo)::text);
 end loop;
 return ids;
end$$;
create or replace function private.mp_evento(p_texto text,p_mac text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare k text; d jsonb; op text; a public.asesores; o private.orden_mp; r jsonb; pid uuid; f timestamptz; clave_op uuid;
begin
 select valor into k from private.configuracion where clave='identity_signing_secret';
 if nullif(k,'') is null or p_mac is null or p_mac is distinct from encode(extensions.hmac('mp:v1:'||p_texto,k,'sha256'),'hex') then raise exception 'Firma inválida.' using errcode='42501';end if;
 d:=p_texto::jsonb; op:=d->>'accion'; clave_op:=(d->>'clave')::uuid;
 if coalesce(abs(extract(epoch from now())-(d->>'ts')::numeric),999)>120 then raise exception 'Evento expirado.';end if;
 perform pg_advisory_xact_lock(781563::bigint);
 if op in ('crear','estado') then
  a:=private.asesor();
  select * into o from private.orden_mp where prestamo=(d->>'prestamo')::uuid and (estado in ('pendiente','revisar') or clave=clave_op) order by (clave=clave_op) desc nulls last limit 1;
  if o.clave is not null and o.asesor<>a.id then raise exception 'Otra atención en curso.';end if;
  if op='crear' then
   if o.clave is not null and (o.clave<>clave_op or (d ? 'distribucion' and o.distribucion is distinct from d->'distribucion') or o.importe<>(d->>'importe')::numeric) then raise exception 'Ya existe una orden para este préstamo.';end if;
   if o.clave is null then
    if exists(select from public.pagos where clave_operacion=clave_op) then raise exception 'Operación ya utilizada.';end if;
    select private.final_resumen(id) into r from public.prestamos where id=(d->>'prestamo')::uuid and estado='confirmado' and conciliado and fecha_prestamo<=private.final_fecha() for update;
    if r is null or md5(r::text) is distinct from d->>'cotizacion' or (d->>'importe')::numeric not between 0.01 and (r->>'deuda_pendiente')::numeric or (d->>'importe')::numeric<>round((d->>'importe')::numeric,2) then raise exception 'Saldo o importe inválido. Actualiza el préstamo.';end if;
    if exists(select from private.reloj_pruebas where fecha_simulada is not null) or exists(select from public.pagos where prestamo_id=(d->>'prestamo')::uuid and fecha_operacion>private.final_fecha()) then raise exception 'Para un cobro real usa fecha real y un préstamo sin pagos futuros.';end if;
    perform private.validar_reparto(r,(d->>'importe')::numeric,d->'distribucion');
    insert into private.orden_mp(clave,prestamo,asesor,importe,grupo,distribucion) values(clave_op,(d->>'prestamo')::uuid,a.id,(d->>'importe')::numeric,(d->>'grupo')::uuid,d->'distribucion') returning * into o;
   end if;
  end if;
 else
  select * into o from private.orden_mp where clave=clave_op for update;
  if not found then return null;end if;
  if op='enlazar' and o.orden is null and o.estado='pendiente' then
   update private.orden_mp set orden=d->>'orden',vendedor=d->>'vendedor',enlace=d->>'enlace' where clave=clave_op returning * into o;
  elsif op='fallo' and o.orden is null then
   update private.orden_mp set estado='cancelada' where clave=clave_op returning * into o;
  elsif o.orden is null or o.orden is distinct from d->>'orden' then raise exception 'Orden no vinculada.';
  elsif o.pago is null and op in ('acreditar','cancelar','revisar') then
   if op='acreditar' and o.estado='pendiente' and o.vendedor=d->>'vendedor' and o.importe=(d->>'importe')::numeric and d->>'moneda'='PEN' then
    f:=(d->>'fecha')::timestamptz;
    if f between o.creada-interval '1 minute' and now()+interval '1 minute' then
     pid:=private.cobro_distribuido(o.prestamo,o.importe,o.clave,null,d->>'medio',d->>'transaccion',o.asesor,(f at time zone 'America/Lima')::date,f,o.grupo,o.distribucion);
    end if;
   end if;
   update private.orden_mp set estado=case when pid is not null then 'pagada' when op='cancelar' then 'cancelada' else 'revisar' end,pago=pid,transaccion=d->>'transaccion' where clave=clave_op returning * into o;
  end if;
 end if;
 return to_jsonb(o);
end$$;
create or replace function private.caja_detalle(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores:=private.asesor(); o private.orden_mp;
begin
 select * into o from private.orden_mp where prestamo=p_id and estado in ('pendiente','revisar');
 return private.detalle_con_abonos(p_id)||jsonb_build_object('caja',true,
 'cliente_judicial',private.deuda_judicial((select cliente_id from public.prestamos where id=p_id)),
 'simulado',(select fecha_simulada is not null from private.reloj_pruebas where unico),
 'orden',case when o.asesor=a.id then to_jsonb(o) when o.clave is not null then jsonb_build_object('estado','ocupada') end);
end$$;
