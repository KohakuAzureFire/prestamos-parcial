-- Detiene la mora de todo el préstamo desde el día del pase a judicial.
-- Solo reemplaza funciones: no elimina ni modifica cuotas, abonos o comprobantes.
-- La fecha histórica del pase se conserva tras abonos posteriores para no reactivar cargos.
create function private.final_cuota_calculo(p_id uuid,p_hoy date,p_judicial date default null) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare q public.cuotas;evento record;cap numeric;intr numeric;mor numeric:=0;generada numeric:=0;cargo numeric;
 cursor_fecha date;hasta date;pausa date;limite date:=least(p_hoy,p_judicial-1);aplica boolean;estado text;color text;lunes date:=date_trunc('week',p_hoy)::date;begin
 select * into q from public.cuotas where id=p_id;if q.id is null then raise exception 'Cuota inexistente.';end if;
 cap:=q.amortizacion;intr:=q.interes;cursor_fecha:=q.fecha_vencimiento+1;
 select modo_final into aplica from public.prestamos where id=q.prestamo_id;
 if exists(select 1 from public.pagos_cuotas where cuota_id=q.id) then cap:=0;intr:=0;
 else
  -- Agrupar el día hace que varios abonos simultáneos sean independientes del UUID.
  for evento in select fecha,sum(capital) capital,sum(interes) interes,sum(mora) mora from public.abonos_cuota
   where cuota_id=q.id and fecha<=p_hoy group by fecha order by fecha loop
   hasta:=least(evento.fecha,limite);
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
  if aplica and limite>=cursor_fecha then
   cargo:=private.final_mora_compuesta(cap+intr+mor,limite-cursor_fecha+1);mor:=mor+cargo;generada:=generada+cargo;
  end if;
 end if;
 estado:=case when cap+intr+mor=0 then 'pagada' when q.fecha_vencimiento<p_hoy then 'morosa'
  when q.fecha_vencimiento=p_hoy then 'vence_hoy' when q.fecha_vencimiento between lunes and lunes+6 then 'vence_semana' else 'vigente' end;
 color:=case estado when 'morosa' then 'rojo' when 'vence_hoy' then 'amarillo' when 'vence_semana' then 'verde' else 'negro' end;
 return to_jsonb(q)||jsonb_build_object('capital_pendiente',cap,'interes_pendiente',intr,'mora_pendiente',mor,'mora_generada',generada,
  'saldo_cuota',cap+intr,'pendiente',cap+intr+mor,'pagada',cap+intr+mor=0,
  'pausa_hasta',case when p_judicial is null and pausa>p_hoy and cap+intr+mor>0 then pausa-1 else null end,
  'fecha_judicial',p_judicial,'mora_detenida_judicial',p_judicial is not null and p_hoy>=p_judicial and cap+intr+mor>0,'estado',estado,'color',color);
end$$;

revoke all on function private.final_cuota_calculo(uuid,date,date) from public,anon,authenticated;

-- Una cuota pagada antes de cumplir el año no provoca el pase. Se evalúa el
-- saldo al cierre del día anterior al aniversario, independientemente de pagos posteriores.
create function private.final_fecha_judicial(p_prestamo uuid,p_hoy date) returns date
language plpgsql stable security invoker set search_path='' as $$
declare q record;begin
 for q in select id,(fecha_vencimiento+interval '12 months')::date fecha from public.cuotas
  where prestamo_id=p_prestamo and (fecha_vencimiento+interval '12 months')::date<=p_hoy
  order by fecha_vencimiento,numero_cuota loop
  if (private.final_cuota_calculo(q.id,q.fecha-1)->>'pendiente')::numeric>0 then return q.fecha;end if;
 end loop;
 return null;
end$$;
revoke all on function private.final_fecha_judicial(uuid,date) from public,anon,authenticated;

create or replace function private.final_cuota(p_id uuid,p_hoy date default private.final_fecha()) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare prestamo uuid;begin
 select prestamo_id into prestamo from public.cuotas where id=p_id;
 return private.final_cuota_calculo(p_id,p_hoy,private.final_fecha_judicial(prestamo,p_hoy));
end$$;

create or replace function private.final_resumen(p_id uuid,p_hoy date default private.final_fecha()) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare qs jsonb;cuota jsonb;cap numeric:=0;deuda numeric:=0;mor numeric:=0;ven date;hoy boolean:=false;semana boolean:=false;mes boolean:=false;mes_impago boolean:=false;estado text;color text;lunes date:=date_trunc('week',p_hoy)::date;judicial date;begin
 judicial:=private.final_fecha_judicial(p_id,p_hoy);
 select coalesce(jsonb_agg(private.final_cuota_calculo(id,p_hoy,judicial) order by numero_cuota),'[]') into qs from public.cuotas where prestamo_id=p_id;
 for cuota in select * from jsonb_array_elements(qs) loop
  cap:=cap+(cuota->>'capital_pendiente')::numeric;deuda:=deuda+(cuota->>'pendiente')::numeric;mor:=mor+(cuota->>'mora_pendiente')::numeric;
  if date_trunc('month',(cuota->>'fecha_vencimiento')::date)=date_trunc('month',p_hoy) then mes:=true;if not (cuota->>'pagada')::boolean then mes_impago:=true;end if;end if;
  if not (cuota->>'pagada')::boolean then
   if (cuota->>'fecha_vencimiento')::date<p_hoy then ven:=least(ven,(cuota->>'fecha_vencimiento')::date);end if;
   hoy:=hoy or (cuota->>'fecha_vencimiento')::date=p_hoy;
   semana:=semana or (cuota->>'fecha_vencimiento')::date between lunes and lunes+6;
  end if;
 end loop;
 estado:=case when deuda=0 then 'pagado' when judicial is not null then 'judicial' when ven is not null then 'moroso' else 'vigente' end;
 color:=case when estado='pagado' then 'negro' when ven is not null then 'rojo' when hoy then 'amarillo' when semana then 'verde' when mes and not mes_impago then 'negro' else 'neutro' end;
 return jsonb_build_object('estado',estado,'color',color,'capital_pendiente',cap,'deuda_pendiente',deuda,'mora_pendiente',mor,'atraso_desde',ven,'cuotas_mes',mes,'cuotas',qs,'fecha_cotizacion',p_hoy,'fecha_judicial',judicial,'mora_detenida_judicial',estado='judicial','reloj_revision',(select revision from private.reloj_pruebas where unico));
end$$;
