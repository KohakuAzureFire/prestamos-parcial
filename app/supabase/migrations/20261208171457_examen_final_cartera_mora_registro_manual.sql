-- Examen final. Reglas de mora provisionales: documentadas en README y preguntas.
-- No se recalculan cronogramas ni se cobra mora retroactiva a préstamos anteriores.
alter table public.clientes add column registro_manual boolean not null default false;
alter table public.clientes drop constraint identidad_tipo;
alter table public.clientes add constraint identidad_tipo check(
 (tipo_cliente='natural' and dni is not null and propietario_id is null and not origen_empresa_api and (ruc is null or (ruc like '10%' and substring(ruc,3,8)=dni))) or
 (tipo_cliente='juridica' and dni is null and ruc like '20%' and representante_id is not null and (registro_manual or origen_empresa_api or propietario_id is not null)));
alter table public.prestamos add column modo_final boolean not null default false;
alter table public.pagos add column modo_final boolean not null default false,
 add column medio_pago text not null default 'efectivo' check(medio_pago in ('efectivo','yape','transferencia')),
 add column referencia_operacion text, add column detalle_final jsonb;
create table public.abonos_cuota(
 id bigint generated always as identity primary key,
 pago_id uuid not null references public.pagos(id),cuota_id uuid not null references public.cuotas(id),
 fecha date not null,capital numeric(14,2) not null check(capital>=0),
 interes numeric(14,2) not null check(interes>=0),mora numeric(14,2) not null check(mora>=0),
 check(capital+interes+mora>0),unique(pago_id,cuota_id));
create index abonos_cuota_cuota_fecha on public.abonos_cuota(cuota_id,fecha,id);
create index abonos_cuota_pago on public.abonos_cuota(pago_id);
alter table public.abonos_cuota enable row level security;
create policy abonos_lectura on public.abonos_cuota for select to authenticated using(exists(
 select 1 from public.pagos pa join public.prestamos pr on pr.id=pa.prestamo_id
 where pa.id=pago_id and (pa.agencia_id=private.agencia() or pr.agencia_id=private.agencia())));
revoke all on public.abonos_cuota from public,anon,authenticated;
grant select on public.abonos_cuota to authenticated;
create trigger abonos_inmutables before update or delete on public.abonos_cuota for each row execute function private.sin_edicion();

create or replace function private.grupo(p_cliente uuid) returns uuid language sql stable security definer set search_path='' as $$
 select case when tipo_cliente='juridica' and (origen_empresa_api or registro_manual) then representante_id else coalesce(propietario_id,id) end from public.clientes where id=p_cliente$$;

-- Motor por eventos: no capitaliza mora y no recorre día por día.
create function private.final_cuota(p_id uuid,p_hoy date default public.fecha_peru()) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q public.cuotas;evento record;cap numeric;intr numeric;mor numeric:=0;generada numeric:=0;cargo numeric;cursor_fecha date;hasta date;pausa date;aplica boolean;begin
 select * into q from public.cuotas where id=p_id;if q.id is null then raise exception 'Cuota inexistente.';end if;
 cap:=q.amortizacion;intr:=q.interes;cursor_fecha:=q.fecha_vencimiento+1;
 select modo_final into aplica from public.prestamos where id=q.prestamo_id;
 if exists(select 1 from public.pagos_cuotas where cuota_id=q.id) then cap:=0;intr:=0;
 else
 for evento in select * from public.abonos_cuota where cuota_id=q.id and fecha<=p_hoy order by fecha,id loop
  hasta:=least(evento.fecha,p_hoy);
  if aplica and hasta>=cursor_fecha then cargo:=round((cap+intr)*0.01,2)*(hasta-cursor_fecha+1);mor:=mor+cargo;generada:=generada+cargo;end if;
  cursor_fecha:=greatest(cursor_fecha,hasta+1);
  cap:=greatest(0,cap-evento.capital);intr:=greatest(0,intr-evento.interes);mor:=greatest(0,mor-evento.mora);
  if evento.capital+evento.interes>0 and cap+intr>0 and evento.fecha>=q.fecha_vencimiento then
   pausa:=(date_trunc('month',evento.fecha)+interval '1 month')::date;
   cursor_fecha:=greatest(cursor_fecha,pausa);
  end if;
 end loop;
 if aplica and p_hoy>=cursor_fecha then cargo:=round((cap+intr)*0.01,2)*(p_hoy-cursor_fecha+1);mor:=mor+cargo;generada:=generada+cargo;end if;
 end if;
 return to_jsonb(q)||jsonb_build_object('capital_pendiente',cap,'interes_pendiente',intr,'mora_pendiente',mor,'mora_generada',generada,
 'saldo_cuota',cap+intr,'pendiente',cap+intr+mor,'pagada',cap+intr+mor=0,'pausa_hasta',case when pausa>p_hoy and cap+intr>0 then pausa-1 else null end,
 'estado',case when cap+intr+mor=0 then 'pagada' when q.fecha_vencimiento<p_hoy then 'morosa' else 'pendiente' end);
end$$;

create function private.final_resumen(p_id uuid,p_hoy date default public.fecha_peru()) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare qs jsonb;cuota jsonb;cap numeric:=0;deuda numeric:=0;mor numeric:=0;ven date;hoy boolean:=false;semana boolean:=false;mes boolean:=false;mes_impago boolean:=false;estado text;color text;lunes date:=date_trunc('week',p_hoy)::date;begin
 select coalesce(jsonb_agg(private.final_cuota(id,p_hoy) order by numero_cuota),'[]') into qs from public.cuotas where prestamo_id=p_id;
 for cuota in select * from jsonb_array_elements(qs) loop
  cap:=cap+(cuota->>'capital_pendiente')::numeric;deuda:=deuda+(cuota->>'pendiente')::numeric;mor:=mor+(cuota->>'mora_pendiente')::numeric;
  if date_trunc('month',(cuota->>'fecha_vencimiento')::date)=date_trunc('month',p_hoy) then mes:=true;if not (cuota->>'pagada')::boolean then mes_impago:=true;end if;end if;
  if not (cuota->>'pagada')::boolean then
   if (cuota->>'fecha_vencimiento')::date<p_hoy then ven:=least(ven,(cuota->>'fecha_vencimiento')::date);end if;
   hoy:=hoy or (cuota->>'fecha_vencimiento')::date=p_hoy;
   semana:=semana or (cuota->>'fecha_vencimiento')::date between lunes and lunes+6;
  end if;
 end loop;
 estado:=case when deuda=0 then 'pagado' when (ven+interval '12 months')::date<=p_hoy then 'judicial' when ven is not null then 'moroso' else 'vigente' end;
 color:=case when estado='pagado' then 'negro' when ven is not null then 'rojo' when hoy then 'amarillo' when semana then 'verde' when mes and not mes_impago then 'negro' else 'neutro' end;
 return jsonb_build_object('estado',estado,'color',color,'capital_pendiente',cap,'deuda_pendiente',deuda,'mora_pendiente',mor,'atraso_desde',ven,'cuotas_mes',mes,'cuotas',qs,'fecha_cotizacion',p_hoy);
end$$;

create function private.final_situacion(p_persona uuid,p_hoy date default public.fecha_peru()) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p record;r jsonb;cap numeric:=0;deuda numeric:=0;ven date;conc boolean:=true;estado text;begin
 perform private.asesor();
 for p in select pr.* from public.prestamos pr join public.clientes c on c.id=pr.cliente_id where pr.estado='confirmado' and coalesce(pr.responsable_id,c.propietario_id,c.id)=p_persona loop
  r:=private.final_resumen(p.id,p_hoy);cap:=cap+(r->>'capital_pendiente')::numeric;deuda:=deuda+(r->>'deuda_pendiente')::numeric;
  ven:=least(ven,(r->>'atraso_desde')::date);conc:=conc and p.conciliado;
 end loop;
 estado:=case when (ven+interval '12 months')::date<=p_hoy then 'extrajudicial' when ven is not null then 'atrasado' else 'habilitado' end;
 return jsonb_build_object('capital_pendiente',cap,'capital_disponible',greatest(0,private.parametro('capital_maximo')-cap),'limite',private.parametro('capital_maximo'),
 'deuda_pendiente',deuda,'condicion_pago',estado,'conciliado',conc,'verificacion','manual','elegible',estado='habilitado' and conc,'atraso_desde',ven);
end$$;

create function private.final_consultar_cliente(p_documento text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c public.clientes;r public.clientes;v_dni text;s jsonb;begin
 perform private.asesor();
 if p_documento~'^[0-9]{8}$' then v_dni:=p_documento;
 elsif private.validar_ruc(p_documento) and p_documento like '10%' then v_dni:=substring(p_documento,3,8);
 elsif private.validar_ruc(p_documento) and p_documento like '20%' then select * into c from public.clientes where ruc=p_documento;
 else raise exception 'DNI o RUC inválido.';end if;
 if v_dni is not null then select * into c from public.clientes where clientes.dni=v_dni;end if;
 if c.tipo_cliente='juridica' then select * into r from public.clientes where id=c.representante_id;else r:=c;end if;
 s:=case when r.id is not null then private.final_situacion(r.id) else jsonb_build_object('capital_pendiente',0,'capital_disponible',private.parametro('capital_maximo'),'limite',private.parametro('capital_maximo'),'deuda_pendiente',0,'condicion_pago','habilitado','conciliado',true,'verificacion','manual','elegible',true,'atraso_desde',null) end;
 return jsonb_build_object('cliente',case when c.id is null then null else jsonb_build_object('dni',c.dni,'nombres',c.nombres,'apellidos',c.apellidos,'ruc',c.ruc,'razon_social',c.razon_social) end,
 'representante',case when r.id is null then null else jsonb_build_object('dni',r.dni,'nombres',r.nombres,'apellidos',r.apellidos) end,'situacion',s);
end$$;

create function private.final_persona(p_dni text,p_nombres text,p_apellidos text) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.asesores;c public.clientes;begin
 a:=private.asesor();
 if p_dni is null or p_dni!~'^[0-9]{8}$' or length(trim(coalesce(p_nombres,''))) not between 2 and 100 or length(trim(coalesce(p_apellidos,''))) not between 2 and 120
 or p_nombres!~'[[:alpha:]]' or p_apellidos!~'[[:alpha:]]' or p_nombres!~'^[[:alpha:] .''-]+$' or p_apellidos!~'^[[:alpha:] .''-]+$' then raise exception 'Complete DNI, nombres y apellidos válidos.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_dni,0));select * into c from public.clientes where dni=p_dni for update;
 if c.fallecimiento_acreditado then raise exception 'La ficha tiene una restricción de identidad que requiere revisión.';end if;
 if c.id is null then insert into public.clientes(dni,nombres,apellidos,asesor_id,registro_manual,agencia_registro_id) values(p_dni,trim(p_nombres),trim(p_apellidos),a.id,true,a.agencia_id) returning * into c;
 else update public.clientes set nombres=trim(p_nombres),apellidos=trim(p_apellidos),registro_manual=true,verificacion_resultado='pendiente',fuente_verificacion='Registro manual académico',resultado_verificacion='Datos declarados por el asesor, sin consulta oficial',fecha_verificacion=now() where id=c.id;end if;
 insert into public.verificaciones_identidad(cliente_id,resultado,fuente,nombres_fuente,apellidos_fuente,origen,asesor_id) values(c.id,'pendiente','Registro manual académico',trim(p_nombres),trim(p_apellidos),'registro_manual',a.id);
 return c.id;
end$$;

create function private.final_confirmar_prestamo(p_datos jsonb,p_monto numeric,p_meses integer,p_clave uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.asesores;c uuid;rep uuid;pid uuid;prev public.prestamos;modo text;doc text;s jsonb;identidad jsonb;firma text;
 tem numeric:=power(1.3::numeric,1.0/12)-1;cuota numeric;intr numeric;capital numeric;saldo numeric;k int;fecha date:=public.fecha_peru();begin
 a:=private.asesor();perform pg_advisory_xact_lock(781563::bigint);
 firma:=md5(p_datos::text);select * into prev from public.prestamos where clave_operacion=p_clave;
 if prev.id is not null then
  if prev.asesor_id=a.id and prev.modo_final and prev.monto=p_monto and prev.plazo_meses=p_meses and prev.identidad_contrato->>'solicitud_manual'=firma then return prev.id;end if;
  raise exception 'La clave pertenece a otra operación.';
 end if;
 modo:=p_datos->>'tipo';doc:=p_datos->>'documento';
 if p_clave is null or p_monto is null or p_monto<=0 or p_monto::text in ('NaN','Infinity','-Infinity') or p_monto<>round(p_monto,2) or p_meses is null or p_meses not between 1 and 60 then raise exception 'Monto o plazo inválido.';end if;
 if modo not in ('dni','ruc10','ruc20') or modo is null or doc is null then raise exception 'Tipo de documento inválido.';end if;
 if modo='dni' and doc!~'^[0-9]{8}$' or modo='ruc10' and (doc not like '10%' or not private.validar_ruc(doc)) or modo='ruc20' and (doc not like '20%' or not private.validar_ruc(doc)) then raise exception 'DNI o RUC inválido.';end if;
 if modo='ruc20' then
  if length(trim(coalesce(p_datos->>'razon_social',''))) not between 2 and 200 then raise exception 'Razón social inválida.';end if;
  rep:=private.final_persona(p_datos->>'representante_dni',p_datos->>'nombres',p_datos->>'apellidos');
  perform pg_advisory_xact_lock(hashtextextended(doc,6));select id into c from public.clientes where ruc=doc for update;
  if c is null then insert into public.clientes(nombres,apellidos,tipo_cliente,ruc,razon_social,representante_id,registro_manual,asesor_id,agencia_registro_id)
   values(trim(p_datos->>'razon_social'),'','juridica',doc,trim(p_datos->>'razon_social'),rep,true,a.id,a.agencia_id) returning id into c;
  else update public.clientes set nombres=trim(p_datos->>'razon_social'),razon_social=trim(p_datos->>'razon_social'),representante_id=rep,registro_manual=true where id=c;end if;
 else
  rep:=private.final_persona(case when modo='dni' then doc else substring(doc,3,8) end,p_datos->>'nombres',p_datos->>'apellidos');c:=rep;
  if modo='ruc10' then update public.clientes set ruc=doc where id=c;end if;
 end if;
 s:=private.final_situacion(rep);
 if not (s->>'elegible')::boolean then raise exception 'Existen atrasos o un historial pendiente de conciliación; no se puede otorgar otro préstamo.';end if;
 if p_monto>(s->>'capital_disponible')::numeric then raise exception 'El monto excede el capital disponible global.';end if;
 identidad:=jsonb_build_object('modalidad',case when modo='dni' then 'dni' else 'ruc' end,'nombres',case when modo='ruc20' then trim(p_datos->>'razon_social') else trim(p_datos->>'nombres') end,
 'apellidos',case when modo='ruc20' then '' else trim(p_datos->>'apellidos') end,'dni',case when modo='ruc20' then null when modo='dni' then doc else substring(doc,3,8) end,
 'ruc',case when modo='dni' then null else doc end,'razon_social',case when modo='ruc20' then trim(p_datos->>'razon_social') else null end,
 'representante',case when modo='ruc20' then jsonb_build_object('dni',p_datos->>'representante_dni','nombre',trim(p_datos->>'nombres')||' '||trim(p_datos->>'apellidos')) else null end,
 'origen','registro_manual','periodicidad','30_dias','solicitud_manual',firma,'responsable_id',rep);
 insert into public.prestamos(cliente_id,responsable_id,agencia_id,asesor_id,fecha_prestamo,monto,plazo_meses,tea,estado,confirmado_at,conciliado,clave_operacion,identidad_contrato,modo_final)
 values(c,rep,a.agencia_id,a.id,fecha,p_monto,p_meses,.30,'confirmado',now(),true,p_clave,identidad,true) returning id into pid;
 saldo:=p_monto;cuota:=round(p_monto*tem/(1-power(1+tem,-p_meses)),2);
 for k in 1..p_meses loop
  intr:=round(saldo*tem,2);capital:=case when k=p_meses then saldo else round(cuota-intr,2) end;
  if capital<0 then raise exception 'Monto demasiado pequeño para este plazo.';end if;
  if k=p_meses then cuota:=capital+intr;end if;saldo:=round(saldo-capital,2);
  insert into public.cuotas(prestamo_id,numero_cuota,fecha_vencimiento,cuota_total,interes,amortizacion,saldo) values(pid,k,fecha+30*k,cuota,intr,capital,saldo);
 end loop;
 return pid;
end$$;

-- La consulta global requiere un documento/código exacto, no abre una cartera ajena.
create function private.final_cartera(p_filtros jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;busqueda text:=trim(coalesce(p_filtros->>'busqueda',''));ambito text:=coalesce(p_filtros->>'ambito','propia');f_estado text:=coalesce(p_filtros->>'estado','inicio');tipo text:=coalesce(p_filtros->>'tipo','todos');r jsonb;begin
 a:=private.asesor();
 if ambito not in ('propia','todas','otras') or f_estado not in ('inicio','vigente','moroso','judicial','pagado','todos') or tipo not in ('todos','personas','empresas') then raise exception 'Filtros inválidos.';end if;
 if ambito<>'propia' and busqueda='' then raise exception 'Ingresa DNI, RUC o código para buscar en otras sucursales.';end if;
 if busqueda<>'' and busqueda!~'^[0-9]{8}$' and not private.validar_ruc(busqueda) and busqueda!~*'^PR-[a-f0-9]{8}$' then raise exception 'Ingrese DNI, RUC o código exacto.';end if;
 select coalesce(jsonb_agg(fila order by fecha_prestamo desc,id),'[]') into r from (
 select pr.id,pr.fecha_prestamo,to_jsonb(pr)||jsonb_build_object('cliente',case when cl.tipo_cliente='juridica' then coalesce(cl.razon_social,cl.nombres) else cl.nombres||' '||cl.apellidos end,
 'documento',coalesce(cl.ruc,cl.dni),'dni_responsable',re.dni,'agencia',ag.nombre,'otra_sucursal',pr.agencia_id<>a.agencia_id,'resumen',res.s) fila
 from public.prestamos pr join public.clientes cl on cl.id=pr.cliente_id join public.agencias ag on ag.id=pr.agencia_id left join public.clientes re on re.id=pr.responsable_id
 cross join lateral (select private.final_resumen(pr.id) s) res
 where pr.estado='confirmado' and (ambito='todas' or ambito='propia' and pr.agencia_id=a.agencia_id or ambito='otras' and pr.agencia_id<>a.agencia_id)
 and (busqueda='' or cl.dni=busqueda or cl.ruc=busqueda or re.dni=busqueda or upper('PR-'||left(pr.id::text,8))=upper(busqueda))
 and (tipo='todos' or tipo='personas' and cl.tipo_cliente='natural' or tipo='empresas' and cl.tipo_cliente='juridica')
 and (case when f_estado='inicio' then busqueda<>'' or (res.s->>'estado' not in ('pagado','judicial') and ((res.s->>'cuotas_mes')::boolean or res.s->>'estado'='moroso')) when f_estado='todos' then true else res.s->>'estado'=f_estado end)
 ) t;
 return r;
end$$;

create function private.final_detalle(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;r jsonb;begin
 a:=private.asesor();
 select to_jsonb(pr)||jsonb_build_object('clientes',to_jsonb(cl),'agencias',jsonb_build_object('nombre',ag.nombre),'asesores',jsonb_build_object('nombre_completo',ase.nombre_completo),
 'cotizacion',md5(private.final_resumen(pr.id)::text),'otra_sucursal',pr.agencia_id<>a.agencia_id,'resumen',private.final_resumen(pr.id),'cuotas',(select jsonb_agg(to_jsonb(q) order by numero_cuota) from public.cuotas q where q.prestamo_id=pr.id),
 'pagos',(select coalesce(jsonb_agg(jsonb_build_object('id',pa.id,'importe',pa.importe,'created_at',pa.created_at,'medio_pago',pa.medio_pago,'agencia',ga.nombre,'puede_ver',pa.agencia_id=a.agencia_id or pr.agencia_id=a.agencia_id) order by pa.created_at desc),'[]') from public.pagos pa join public.agencias ga on ga.id=pa.agencia_id where pa.prestamo_id=pr.id)) into r
 from public.prestamos pr join public.clientes cl on cl.id=pr.cliente_id join public.agencias ag on ag.id=pr.agencia_id join public.asesores ase on ase.id=pr.asesor_id where pr.id=p_id and pr.estado='confirmado';
 return r;
end$$;

create function private.final_registrar_abono(p_prestamo uuid,p_importe numeric,p_clave uuid,p_cotizacion text,p_medio text default 'efectivo',p_referencia text default null) returns uuid language plpgsql security definer set search_path='' as $$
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
 if not pr.conciliado then raise exception 'Primero concilie el historial del préstamo.';end if;
 res:=private.final_resumen(pr.id);
 if md5(res::text) is distinct from p_cotizacion then raise exception 'La deuda cambió o pasó el día. Actualiza antes de cobrar.';end if;
 if p_importe>(res->>'deuda_pendiente')::numeric then raise exception 'El abono supera la deuda pendiente.';end if;
 -- Snapshot antes de insertar: el comprobante conserva identidad, método y desgloses.
 detalle:=jsonb_build_object('cliente',coalesce(pr.identidad_contrato->>'razon_social',nullif(concat_ws(' ',pr.identidad_contrato->>'nombres',pr.identidad_contrato->>'apellidos'),'')),
 'dni',pr.identidad_contrato->>'dni','ruc',pr.identidad_contrato->>'ruc','agencia_origen',(select nombre from public.agencias where id=pr.agencia_id),
 'agencia_cobro',(select nombre from public.agencias where id=a.agencia_id),'asesor',a.nombre_completo,'fecha_cotizacion',public.fecha_peru(),'demostracion_medio',true);
 insert into public.pagos(prestamo_id,agencia_id,asesor_id,importe,clave_operacion,cantidad_cuotas,modo_final,medio_pago,referencia_operacion,detalle_final)
 values(pr.id,a.agencia_id,a.id,p_importe,p_clave,1,true,p_medio,nullif(trim(p_referencia),''),detalle) returning id into pid;
 resto:=p_importe;
 for q in select * from jsonb_array_elements(res->'cuotas') loop
  if resto<=0 then exit;end if;if (q->>'pendiente')::numeric=0 then continue;end if;
  mor:=least(resto,(q->>'mora_pendiente')::numeric);resto:=resto-mor;
  intr:=least(resto,(q->>'interes_pendiente')::numeric);resto:=resto-intr;
  cap:=least(resto,(q->>'capital_pendiente')::numeric);resto:=resto-cap;
  insert into public.abonos_cuota(pago_id,cuota_id,fecha,capital,interes,mora) values(pid,(q->>'id')::uuid,public.fecha_peru(),cap,intr,mor);cant:=cant+1;
 end loop;
 if resto<>0 or cant=0 then raise exception 'No se pudo distribuir el abono.';end if;
 return pid;
end$$;

create function private.final_constancia(p_pago uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;p public.pagos;origen uuid;begin
 a:=private.asesor();select * into p from public.pagos where id=p_pago;select agencia_id into origen from public.prestamos where id=p.prestamo_id;
 if p.id is null or (p.agencia_id<>a.agencia_id and origen<>a.agencia_id) then raise exception 'Constancia fuera de su agencia.' using errcode='42501';end if;
 if not p.modo_final then return private.constancia(p_pago);end if;
 return p.detalle_final||jsonb_build_object('id',p.id,'prestamo_id',p.prestamo_id,'importe',p.importe,'created_at',p.created_at,'medio_pago',p.medio_pago,'referencia_operacion',p.referencia_operacion,
 'cuotas',(select jsonb_agg(jsonb_build_object('numero',q.numero_cuota,'importe',ab.capital+ab.interes+ab.mora,'capital',ab.capital,'interes',ab.interes,'mora',ab.mora) order by q.numero_cuota) from public.abonos_cuota ab join public.cuotas q on q.id=ab.cuota_id where ab.pago_id=p.id));
end$$;

-- Evita que los cobros antiguos omitan los abonos o la nueva mora.
create function private.final_bloquear_pago_antiguo() returns trigger language plpgsql set search_path='' as $$begin
 if exists(select 1 from public.cuotas q join public.prestamos pr on pr.id=q.prestamo_id where q.id=new.cuota_id and (pr.modo_final or exists(select 1 from public.abonos_cuota where cuota_id=q.id))) then raise exception 'Registre el abono desde el detalle actualizado del préstamo.';end if;return new;end$$;
create trigger final_pago_antiguo before insert on public.pagos_cuotas for each row execute function private.final_bloquear_pago_antiguo();

create function public.final_consultar_cliente(p_documento text) returns jsonb language sql stable security invoker set search_path='' as $$select private.final_consultar_cliente(p_documento)$$;
create function public.final_confirmar_prestamo(p_datos jsonb,p_monto numeric,p_meses integer,p_clave uuid) returns uuid language sql security invoker set search_path='' as $$select private.final_confirmar_prestamo(p_datos,p_monto,p_meses,p_clave)$$;
create function public.final_cartera(p_filtros jsonb default '{}') returns jsonb language sql stable security invoker set search_path='' as $$select private.final_cartera(p_filtros)$$;
create function public.final_detalle(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$select private.final_detalle(p_id)||jsonb_build_object('cotizacion',md5(private.final_resumen(p_id)::text))$$;
create function public.final_registrar_abono(p_prestamo uuid,p_importe numeric,p_clave uuid,p_cotizacion text,p_medio text default 'efectivo',p_referencia text default null) returns uuid language sql security invoker set search_path='' as $$select private.final_registrar_abono(p_prestamo,p_importe,p_clave,p_cotizacion,p_medio,p_referencia)$$;
create function public.final_constancia(p_pago uuid) returns jsonb language sql stable security invoker set search_path='' as $$select private.final_constancia(p_pago)$$;
-- Cotización se devuelve desde la implementación privada, sin exponer helpers internos.
create or replace function public.final_detalle(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$select private.final_detalle(p_id)$$;
-- Adjunta huella al resultado del detalle conservando la autorización.

-- Solo los puntos de entrada autentican y están disponibles al cliente.
do $$declare f record;begin
 for f in select p.oid::regprocedure firma,n.nspname esquema,p.proname nombre from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname like 'final_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f.firma);
  if f.esquema='public' or f.nombre in ('final_consultar_cliente','final_confirmar_prestamo','final_cartera','final_detalle','final_registrar_abono','final_constancia') then execute format('grant execute on function %s to authenticated',f.firma);end if;
 end loop;
end$$;

-- Todos los nuevos préstamos usan el mismo motor; un RPC anterior no puede eludirlo.
create or replace function private.crear_prestamo(p_cliente uuid,p_monto numeric,p_meses integer,p_clave uuid) returns uuid language plpgsql security definer set search_path='' as $$begin perform private.asesor();raise exception 'Use Registrar nuevo préstamo con datos manuales.';end$$;
create or replace function private.saldos_prestamo(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;r jsonb;begin
 a:=private.asesor();if not exists(select 1 from public.prestamos where id=p_id and agencia_id=a.agencia_id) then raise exception 'Préstamo fuera de su agencia.' using errcode='42501';end if;
 r:=private.final_resumen(p_id);return r||jsonb_build_object('total_programado',(select coalesce(sum(cuota_total),0) from public.cuotas where prestamo_id=p_id),'interes_total',(select coalesce(sum(interes),0) from public.cuotas where prestamo_id=p_id),'total_pagado',(select coalesce(sum(importe),0) from public.pagos where prestamo_id=p_id),'estado_deuda',case when r->>'estado'='pagado' then 'cancelado' else 'activo' end);
end$$;

-- Los resúmenes históricos también leen los abonos y no presentan saldos anteriores.
create or replace function private.situacion(p_cliente uuid,p_hoy date default public.fecha_peru()) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c public.clientes;r jsonb;g uuid;begin
 perform private.asesor();select * into c from public.clientes where id=p_cliente;if c.id is null then raise exception 'Cliente no encontrado.';end if;
 g:=private.grupo(c.id);r:=private.final_situacion(g,p_hoy);return r||jsonb_build_object('propietario_id',g);
end$$;
