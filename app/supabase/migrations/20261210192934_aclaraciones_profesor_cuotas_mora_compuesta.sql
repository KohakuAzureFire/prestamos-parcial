-- Aclaraciones del 10/12: no modifica cuotas originales, abonos ni comprobantes.
-- Pendiente del docente: reanudar el día del vencimiento o al siguiente.
-- Decisión provisional explícita: al siguiente, coherente con el inicio de mora.
insert into private.configuracion(clave,valor) values('final_reanudar_dia_siguiente','true') on conflict(clave) do nothing;

-- Redondea cada día, incluyendo la mora anterior en la nueva base.
create function private.final_mora_compuesta(p_base numeric,p_dias integer) returns numeric
language plpgsql immutable security invoker set search_path='' as $$
declare total numeric:=p_base;dia integer;begin
 if p_base<=0 or p_dias<=0 then return 0;end if;
 for dia in 1..p_dias loop total:=total+round(total*0.01,2);end loop;
 return total-p_base;
end$$;
revoke all on function private.final_mora_compuesta(numeric,integer) from public,anon,authenticated;

-- Próximo vencimiento del cronograma. Tras la última cuota se prolonga el ciclo
-- de 30 días solo para delimitar la suspensión, sin crear cuotas ni intereses.
create function private.final_reanudacion(p_prestamo uuid,p_abono date) returns date
language plpgsql stable security invoker set search_path='' as $$
declare siguiente date;ultimo date;dia_siguiente boolean;begin
 select min(fecha_vencimiento) into siguiente from public.cuotas where prestamo_id=p_prestamo and fecha_vencimiento>p_abono;
 if siguiente is null then
  select max(fecha_vencimiento) into ultimo from public.cuotas where prestamo_id=p_prestamo;
  siguiente:=ultimo+30*((p_abono-ultimo)/30+1);
 end if;
 select valor::boolean into dia_siguiente from private.configuracion where clave='final_reanudar_dia_siguiente';
 return siguiente+case when coalesce(dia_siguiente,true) then 1 else 0 end;
end$$;
revoke all on function private.final_reanudacion(uuid,date) from public,anon,authenticated;

create or replace function private.final_cuota(p_id uuid,p_hoy date default private.final_fecha()) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare q public.cuotas;evento record;cap numeric;intr numeric;mor numeric:=0;generada numeric:=0;cargo numeric;
 cursor_fecha date;hasta date;pausa date;aplica boolean;estado text;color text;lunes date:=date_trunc('week',p_hoy)::date;begin
 select * into q from public.cuotas where id=p_id;if q.id is null then raise exception 'Cuota inexistente.';end if;
 cap:=q.amortizacion;intr:=q.interes;cursor_fecha:=q.fecha_vencimiento+1;
 select modo_final into aplica from public.prestamos where id=q.prestamo_id;
 if exists(select 1 from public.pagos_cuotas where cuota_id=q.id) then cap:=0;intr:=0;
 else
  -- Agrupar el día hace que varios abonos simultáneos sean independientes del UUID.
  for evento in select fecha,sum(capital) capital,sum(interes) interes,sum(mora) mora from public.abonos_cuota
   where cuota_id=q.id and fecha<=p_hoy group by fecha order by fecha loop
   hasta:=evento.fecha;
   if aplica and hasta>=cursor_fecha then
    cargo:=private.final_mora_compuesta(cap+intr+mor,hasta-cursor_fecha+1);mor:=mor+cargo;generada:=generada+cargo;
   end if;
   cursor_fecha:=greatest(cursor_fecha,hasta+1);
   cap:=greatest(0,cap-evento.capital);intr:=greatest(0,intr-evento.interes);mor:=greatest(0,mor-evento.mora);
   if evento.capital+evento.interes+evento.mora>0 and cap+intr+mor>0 and evento.fecha>=q.fecha_vencimiento then
    pausa:=private.final_reanudacion(q.prestamo_id,evento.fecha);
    cursor_fecha:=greatest(cursor_fecha,pausa);
   end if;
  end loop;
  if aplica and p_hoy>=cursor_fecha then
   cargo:=private.final_mora_compuesta(cap+intr+mor,p_hoy-cursor_fecha+1);mor:=mor+cargo;generada:=generada+cargo;
  end if;
 end if;
 estado:=case when cap+intr+mor=0 then 'pagada' when q.fecha_vencimiento<p_hoy then 'morosa'
  when q.fecha_vencimiento=p_hoy then 'vence_hoy' when q.fecha_vencimiento between lunes and lunes+6 then 'vence_semana' else 'vigente' end;
 color:=case estado when 'morosa' then 'rojo' when 'vence_hoy' then 'amarillo' when 'vence_semana' then 'verde' else 'negro' end;
 return to_jsonb(q)||jsonb_build_object('capital_pendiente',cap,'interes_pendiente',intr,'mora_pendiente',mor,'mora_generada',generada,
  'saldo_cuota',cap+intr,'pendiente',cap+intr+mor,'pagada',cap+intr+mor=0,
  'pausa_hasta',case when pausa>p_hoy and cap+intr+mor>0 then pausa-1 else null end,'estado',estado,'color',color);
end$$;

-- Mantiene la respuesta por préstamo y añade solo las cuotas visibles resumidas.
-- La página las presenta como filas independientes, sin duplicar operaciones.
create or replace function private.final_cartera_ligera(p_filtros jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;busqueda text:=trim(coalesce(p_filtros->>'busqueda',''));ambito text:=coalesce(p_filtros->>'ambito','propia');
 f_estado text:=coalesce(p_filtros->>'estado','inicio');tipo text:=coalesce(p_filtros->>'tipo','todos');r jsonb;hoy date:=private.final_fecha();begin
 a:=private.asesor();
 if ambito not in ('propia','todas','otras') or f_estado not in ('inicio','vigente','moroso','judicial','pagado','todos') or tipo not in ('todos','personas','empresas') then raise exception 'Filtros inválidos.';end if;
 if ambito<>'propia' and busqueda='' then raise exception 'Ingresa DNI, RUC o código para buscar en otras sucursales.';end if;
 if busqueda<>'' and busqueda!~'^[0-9]{8}$' and not private.validar_ruc(busqueda) and busqueda!~*'^PR-[a-f0-9]{8}$' then raise exception 'Ingrese DNI, RUC o código exacto.';end if;
 with candidatos as materialized (
  select pr.id,pr.cliente_id,pr.fecha_prestamo,pr.monto,pr.plazo_meses,
   case when cl.tipo_cliente='juridica' then coalesce(cl.razon_social,cl.nombres) else cl.nombres||' '||cl.apellidos end cliente,
   coalesce(cl.ruc,cl.dni) documento,ag.nombre agencia,pr.agencia_id<>a.agencia_id otra_sucursal
  from public.prestamos pr join public.clientes cl on cl.id=pr.cliente_id join public.agencias ag on ag.id=pr.agencia_id left join public.clientes re on re.id=pr.responsable_id
  where pr.estado='confirmado'
   and (ambito='todas' or ambito='propia' and pr.agencia_id=a.agencia_id or ambito='otras' and pr.agencia_id<>a.agencia_id)
   and (busqueda='' or cl.dni=busqueda or cl.ruc=busqueda or re.dni=busqueda or upper('PR-'||left(pr.id::text,8))=upper(busqueda))
   and (tipo='todos' or tipo='personas' and cl.tipo_cliente='natural' or tipo='empresas' and cl.tipo_cliente='juridica')
   and (f_estado<>'inicio' or busqueda<>'' or (pr.fecha_prestamo<=hoy and exists(
    select 1 from public.cuotas q where q.prestamo_id=pr.id and q.fecha_vencimiento<(date_trunc('month',hoy)+interval '1 month')::date)))
 ), saldos as materialized (select c.*,private.final_resumen(c.id,hoy) resumen from candidatos c)
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'cliente_id',s.cliente_id,'fecha_prestamo',s.fecha_prestamo,
  'monto',s.monto,'plazo_meses',s.plazo_meses,'cliente',s.cliente,'documento',s.documento,'agencia',s.agencia,'otra_sucursal',s.otra_sucursal,
  'resumen',s.resumen-'cuotas','proxima_fecha',(select q->>'fecha_vencimiento' from jsonb_array_elements(s.resumen->'cuotas') with ordinality as cuotas(q,n) where not (q->>'pagada')::boolean order by n limit 1),
  'cuotas_visibles',(select coalesce(jsonb_agg(jsonb_build_object('id',q->>'id','numero_cuota',q->'numero_cuota',
   'fecha_vencimiento',q->>'fecha_vencimiento','cuota_total',q->'cuota_total','pendiente',q->'pendiente',
   'mora_pendiente',q->'mora_pendiente','estado',q->>'estado','color',q->>'color','pausa_hasta',q->'pausa_hasta') order by n),'[]')
   from jsonb_array_elements(s.resumen->'cuotas') with ordinality as cuotas(q,n)
   where busqueda<>'' or f_estado<>'inicio' or date_trunc('month',(q->>'fecha_vencimiento')::date)=date_trunc('month',hoy)
    or (not (q->>'pagada')::boolean and (q->>'fecha_vencimiento')::date<hoy)))
  order by s.fecha_prestamo desc,s.id),'[]') into r from saldos s
 where (case when f_estado='inicio' then busqueda<>'' or (s.resumen->>'estado' not in ('pagado','judicial') and ((s.resumen->>'cuotas_mes')::boolean or s.resumen->>'estado'='moroso')) when f_estado='todos' then true else s.resumen->>'estado'=f_estado end);
 return r;
end$$;

-- El orden mora/interés/capital se conserva como decisión contable del proyecto,
-- no como una instrucción confirmada del profesor. El total abonado se descuenta
-- íntegro y la cuota pendiente más antigua tiene prioridad por vencimiento real.
create or replace function private.final_registrar_abono(p_prestamo uuid,p_importe numeric,p_clave uuid,p_cotizacion text,p_medio text default 'efectivo',p_referencia text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.asesores;pr public.prestamos;prev public.pagos;res jsonb;q jsonb;resto numeric;mor numeric;intr numeric;cap numeric;pid uuid;cant int:=0;detalle jsonb;begin
 a:=private.asesor();perform pg_advisory_xact_lock(781563::bigint);select * into pr from public.prestamos where id=p_prestamo and estado='confirmado' for update;
 if pr.id is null then raise exception 'Préstamo inexistente.';end if;
 if p_clave is null or p_importe is null or p_importe<=0 or p_importe::text in ('NaN','Infinity','-Infinity') or p_importe<>round(p_importe,2) then raise exception 'Abono inválido.';end if;
 if p_medio is null or p_medio not in ('efectivo','yape','transferencia') or length(coalesce(p_referencia,''))>80 or p_medio<>'efectivo' and trim(coalesce(p_referencia,''))!~'^[A-Za-z0-9/-]{4,80}$' then raise exception 'Medio o referencia de operación inválidos.';end if;
 select * into prev from public.pagos where clave_operacion=p_clave;
 if prev.id is not null then
  if prev.modo_final and prev.asesor_id=a.id and prev.prestamo_id=p_prestamo and prev.importe=p_importe and prev.medio_pago=p_medio and coalesce(prev.referencia_operacion,'')=coalesce(trim(p_referencia),'') then return prev.id;end if;
  raise exception 'La clave pertenece a otro cobro.';
 end if;
 if private.final_fecha()<pr.fecha_prestamo then raise exception 'La fecha de cobro no puede ser anterior al préstamo.';end if;
 if private.final_fecha()<(select max(fecha_operacion) from public.pagos) then raise exception 'La fecha del sistema es anterior a un pago confirmado. Actualiza antes de cobrar.';end if;
 if not pr.conciliado then raise exception 'Primero concilie el historial del préstamo.';end if;
 res:=private.final_resumen(pr.id);
 if md5(res::text) is distinct from p_cotizacion then raise exception 'La deuda cambió o pasó el día. Actualiza antes de cobrar.';end if;
 if p_importe>(res->>'deuda_pendiente')::numeric then raise exception 'El abono supera la deuda pendiente.';end if;
 -- Snapshot antes de insertar: el comprobante conserva identidad, método y desgloses.
 detalle:=jsonb_build_object('cliente',coalesce(pr.identidad_contrato->>'razon_social',nullif(concat_ws(' ',pr.identidad_contrato->>'nombres',pr.identidad_contrato->>'apellidos'),'')),
 'dni',pr.identidad_contrato->>'dni','ruc',pr.identidad_contrato->>'ruc','agencia_origen',(select nombre from public.agencias where id=pr.agencia_id),
 'agencia_cobro',(select nombre from public.agencias where id=a.agencia_id),'asesor',a.nombre_completo,'fecha_cotizacion',private.final_fecha(),'demostracion_medio',true,'fecha_operacion',private.final_fecha(),'fecha_simulada',(select fecha_simulada is not null from private.reloj_pruebas where unico));
 insert into public.pagos(prestamo_id,agencia_id,asesor_id,importe,clave_operacion,cantidad_cuotas,modo_final,medio_pago,referencia_operacion,detalle_final,fecha_operacion,fecha_simulada)
 values(pr.id,a.agencia_id,a.id,p_importe,p_clave,1,true,p_medio,nullif(trim(p_referencia),''),detalle,private.final_fecha(),(select fecha_simulada is not null from private.reloj_pruebas where unico)) returning id into pid;
 resto:=p_importe;
 for q in select value from jsonb_array_elements(res->'cuotas') order by (value->>'fecha_vencimiento')::date,(value->>'numero_cuota')::integer loop
  if resto<=0 then exit;end if;if (q->>'pendiente')::numeric=0 then continue;end if;
  mor:=least(resto,(q->>'mora_pendiente')::numeric);resto:=resto-mor;
  intr:=least(resto,(q->>'interes_pendiente')::numeric);resto:=resto-intr;
  cap:=least(resto,(q->>'capital_pendiente')::numeric);resto:=resto-cap;
  insert into public.abonos_cuota(pago_id,cuota_id,fecha,capital,interes,mora) values(pid,(q->>'id')::uuid,private.final_fecha(),cap,intr,mor);cant:=cant+1;
 end loop;
 if resto<>0 or cant=0 then raise exception 'No se pudo distribuir el abono.';end if;
 return pid;
end$$;



