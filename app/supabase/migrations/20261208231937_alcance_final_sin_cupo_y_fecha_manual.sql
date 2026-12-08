-- Alcance del examen final: no consulta cupo ni condiciona nuevos préstamos
-- a deudas o verificaciones anteriores. Conserva datos, pagos y cronogramas.
-- La fecha se elige directamente, hasta la fecha activa del sistema.
create or replace function private.final_persona(p_dni text,p_nombres text,p_apellidos text) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.asesores;c public.clientes;begin
 a:=private.asesor();
 if p_dni is null or p_dni!~'^[0-9]{8}$' or length(trim(coalesce(p_nombres,''))) not between 2 and 100 or length(trim(coalesce(p_apellidos,''))) not between 2 and 120
 or p_nombres!~'[[:alpha:]]' or p_apellidos!~'[[:alpha:]]' or p_nombres!~'^[[:alpha:] .''-]+$' or p_apellidos!~'^[[:alpha:] .''-]+$' then raise exception 'Complete DNI, nombres y apellidos válidos.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_dni,0));select * into c from public.clientes where dni=p_dni for update;
 if c.id is null then insert into public.clientes(dni,nombres,apellidos,asesor_id,registro_manual,agencia_registro_id) values(p_dni,trim(p_nombres),trim(p_apellidos),a.id,true,a.agencia_id) returning * into c;
 elsif (c.nombres,c.apellidos,c.registro_manual) is distinct from (trim(p_nombres),trim(p_apellidos),true) then
  update public.clientes set nombres=trim(p_nombres),apellidos=trim(p_apellidos),registro_manual=true where id=c.id;
 end if;
 return c.id;
end$$;

create or replace function private.final_confirmar_prestamo(p_datos jsonb,p_monto numeric,p_meses integer,p_clave uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.asesores;c uuid;rep uuid;pid uuid;prev public.prestamos;modo text;doc text;identidad jsonb;firma text;
 tem numeric:=power(1.3::numeric,1.0/12)-1;cuota numeric;intr numeric;capital numeric;saldo numeric;k int;fecha date;reloj private.reloj_pruebas;begin
 a:=private.asesor();perform pg_advisory_xact_lock(781563::bigint);
 firma:=md5(p_datos::text);select * into prev from public.prestamos where clave_operacion=p_clave;
 if prev.id is not null then
  if prev.asesor_id=a.id and prev.modo_final and prev.monto=p_monto and prev.plazo_meses=p_meses and prev.identidad_contrato->>'solicitud_manual'=firma then return prev.id;end if;
  raise exception 'La clave pertenece a otra operación.';
 end if;
 select * into reloj from private.reloj_pruebas where unico;
 if p_datos->>'reloj_revision' is distinct from reloj.revision::text then raise exception 'La fecha del sistema cambió. Actualiza antes de confirmar el préstamo.';end if;
 fecha:=coalesce(nullif(p_datos->>'fecha_prestamo','')::date,private.final_fecha());
 if not isfinite(fecha) or fecha not between date '2000-01-01' and date '2100-12-31' or fecha>private.final_fecha() then raise exception 'La fecha del préstamo no puede ser posterior a la fecha del sistema.';end if;
 modo:=p_datos->>'tipo';doc:=p_datos->>'documento';
 if p_clave is null or p_monto is null or p_monto<=0 or p_monto>=10000000000 or p_monto::text in ('NaN','Infinity','-Infinity') or p_monto<>round(p_monto,2) or p_meses is null or p_meses not between 1 and 60 then raise exception 'Monto o plazo inválido.';end if;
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
 identidad:=jsonb_build_object('modalidad',case when modo='dni' then 'dni' else 'ruc' end,'nombres',case when modo='ruc20' then trim(p_datos->>'razon_social') else trim(p_datos->>'nombres') end,
 'apellidos',case when modo='ruc20' then '' else trim(p_datos->>'apellidos') end,'dni',case when modo='ruc20' then null when modo='dni' then doc else substring(doc,3,8) end,
 'ruc',case when modo='dni' then null else doc end,'razon_social',case when modo='ruc20' then trim(p_datos->>'razon_social') else null end,
 'representante',case when modo='ruc20' then jsonb_build_object('dni',p_datos->>'representante_dni','nombre',trim(p_datos->>'nombres')||' '||trim(p_datos->>'apellidos')) else null end,
 'origen','registro_manual','fecha_simulada',reloj.fecha_simulada is not null,'periodicidad','30_dias','solicitud_manual',firma,'responsable_id',rep);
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

-- No elimina restricciones ni cambia filas. Evita mantener dos índices iguales.
do $$begin
 if exists(select 1 from pg_index a join pg_index b on a.indrelid=b.indrelid
  where a.indexrelid=to_regclass('public.prestamos_cliente_idx')
    and b.indexrelid=to_regclass('public.idx_prestamos_cliente')
    and not a.indisunique and not a.indisprimary and a.indisvalid and b.indisvalid
    and a.indkey=b.indkey and a.indclass=b.indclass and a.indcollation=b.indcollation
    and a.indoption=b.indoption and a.indnkeyatts=b.indnkeyatts and a.indnatts=b.indnatts
    and a.indexprs::text is not distinct from b.indexprs::text and a.indpred::text is not distinct from b.indpred::text
    and not exists(select 1 from pg_constraint where conindid=a.indexrelid)) then
  drop index public.prestamos_cliente_idx;
 end if;
end$$;
