-- Solo los cobros nuevos participan. Los folios anteriores siguen siendo individuales.
create table private.atenciones (
 primero uuid primary key references public.pagos,
 grupo uuid not null, prestamo uuid not null, asesor uuid not null,
 cerrada boolean not null default false, unique(grupo,prestamo,asesor)
);
create table private.partes_atencion (
 pago uuid primary key references public.pagos,
 primero uuid not null references private.atenciones
);
alter table private.atenciones enable row level security;
alter table private.partes_atencion enable row level security;
revoke all on private.atenciones,private.partes_atencion from public,anon,authenticated;

create function private.orden_atencion() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from private.atenciones where grupo=new.grupo and asesor=new.asesor and prestamo=new.prestamo and cerrada)
 then raise exception 'Atención cerrada. Actualiza el préstamo.'; end if;
 return new;
end$$;
revoke all on function private.orden_atencion() from public,anon,authenticated;
create trigger validar_atencion before insert on private.orden_mp for each row execute function private.orden_atencion();

create or replace function private.asignar_folio_pago() returns trigger
 language plpgsql security definer set search_path='' as $$
declare s text:=case new.detalle_final->>'comprobante' when 'Factura' then 'F001' else 'B001' end;
 g uuid:=(new.detalle_final->>'atencion')::uuid; t private.atenciones;
begin
 if g is not null then
  perform pg_advisory_xact_lock(781563::bigint);
  insert into private.atenciones(primero,grupo,prestamo,asesor) values(new.id,g,new.prestamo_id,new.asesor_id)
   on conflict(grupo,prestamo,asesor) do nothing;
  select * into strict t from private.atenciones where grupo=g and prestamo=new.prestamo_id and asesor=new.asesor_id for update;
  if t.cerrada then raise exception 'Atención cerrada. Actualiza el préstamo.'; end if;
  insert into private.partes_atencion values(new.id,t.primero);
  if new.id<>t.primero then return new; end if;
 end if;
 perform pg_advisory_xact_lock(781564,case s when 'F001' then 1 else 2 end);
 insert into private.folios_pago(pago,serie,numero)
 select new.id,s,coalesce(max(numero),0)+1 from private.folios_pago where serie=s;
 return new;
end$$;

create or replace function private.constancia_numerada(p_pago uuid) returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare recibo jsonb:=private.final_constancia(p_pago); t private.atenciones; folio text; partes jsonb; cuotas jsonb; monto numeric;
begin
 select a.* into t from private.atenciones a join private.partes_atencion b using(primero) where b.pago=p_pago;
 select serie||'-'||lpad(numero::text,greatest(8,length(numero::text)),'0')
 into folio from private.folios_pago where pago=coalesce(t.primero,p_pago);
 if t.primero is null then return recibo||jsonb_build_object('folio',folio); end if;
 recibo:=private.final_constancia(t.primero);
 select sum(p.importe),jsonb_agg(jsonb_build_object('id',p.id,'medio',p.medio_pago,'importe',p.importe,
   'referencia',p.referencia_operacion,'fecha',p.fecha_operacion) order by p.created_at,p.id)
 into monto,partes from private.partes_atencion b join public.pagos p on p.id=b.pago where b.primero=t.primero;
 select jsonb_agg(to_jsonb(c) order by c.numero) into cuotas from (
  select q.numero_cuota numero,sum(ab.capital) capital,sum(ab.interes) interes,sum(ab.mora) mora,
   sum(ab.capital+ab.interes+ab.mora) importe
  from private.partes_atencion b join public.abonos_cuota ab on ab.pago_id=b.pago
   join public.cuotas q on q.id=ab.cuota_id where b.primero=t.primero group by q.numero_cuota
 ) c;
 if jsonb_array_length(partes)>1 then
  recibo:=recibo||jsonb_build_object('medio_pago','Combinado','referencia_operacion',null,'verificado_mp',null);
 end if;
 return recibo||jsonb_build_object('abierta',not t.cerrada,'folio',case when t.cerrada then folio end,
  'partes',partes,'importe',monto,'cuotas',cuotas);
end$$;

create function private.cerrar_atencion(p_pago uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.asesores:=private.asesor(); t private.atenciones;
begin
 perform pg_advisory_xact_lock(781563::bigint);
 select x.* into t from private.atenciones x join private.partes_atencion b using(primero) where b.pago=p_pago;
 if t.asesor is distinct from a.id then raise exception 'Solo el asesor que cobró puede cerrar la atención.'; end if;
 if exists(select from private.orden_mp where prestamo=t.prestamo and grupo=t.grupo and asesor=t.asesor and estado in ('pendiente','revisar'))
 then raise exception 'Hay una orden digital pendiente. Consulta su estado antes de cerrar.'; end if;
 update private.atenciones set cerrada=true where primero=t.primero;
 return private.constancia_numerada(t.primero);
end$$;
create function public.cerrar_atencion(p_pago uuid) returns jsonb language sql security invoker set search_path='' as $$
 select private.cerrar_atencion(p_pago)
$$;
revoke all on function private.cerrar_atencion(uuid),public.cerrar_atencion(uuid) from public,anon;
grant execute on function private.cerrar_atencion(uuid),public.cerrar_atencion(uuid) to authenticated;

create or replace function private.caja_detalle(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores:=private.asesor(); o private.orden_mp; detalle jsonb:=private.detalle_con_abonos(p_id);
 situacion text; historial jsonb;
begin
 if detalle is null then return null; end if;
 select * into o from private.orden_mp where prestamo=p_id and estado in ('pendiente','revisar');
 select case max(case private.final_resumen(p.id)->>'estado' when 'judicial' then 2 when 'moroso' then 1 else 0 end)
  when 2 then 'Judicial' when 1 then 'Moroso' else 'Al día' end into situacion from public.prestamos p
 where p.cliente_id=(select cliente_id from public.prestamos where id=p_id) and p.estado='confirmado';
 select coalesce(jsonb_agg(r||jsonb_build_object('recibo',coalesce(b.primero,(r->>'id')::uuid),'abierta',not coalesce(t.cerrada,true)) order by n),'[]')
 into historial from jsonb_array_elements(detalle->'pagos') with ordinality h(r,n)
 left join private.partes_atencion b on b.pago=(r->>'id')::uuid left join private.atenciones t using(primero);
 return detalle||jsonb_build_object('caja',true,'pagos',historial,'estado_cliente',situacion,
 'cliente_judicial',situacion='Judicial',
 'simulado',(select fecha_simulada is not null from private.reloj_pruebas where unico),
 'orden',case when o.asesor=a.id then to_jsonb(o) when o.clave is not null then jsonb_build_object('estado','ocupada') end);
end$$;

-- Solo el cobrador puede solicitar un envío por atención, sin guardar direcciones.
alter table private.atenciones add column envio_solicitado boolean not null default false;
create function private.reservar_envio(p_pago uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare a public.asesores:=private.asesor();
begin
 update private.atenciones set envio_solicitado=true
 where primero=p_pago and asesor=a.id and cerrada and not envio_solicitado;
 return found;
end$$;
create function public.reservar_envio(p_pago uuid) returns boolean language sql security invoker set search_path='' as $$
 select private.reservar_envio(p_pago)
$$;
revoke all on function private.reservar_envio(uuid),public.reservar_envio(uuid) from public,anon;
grant execute on function private.reservar_envio(uuid),public.reservar_envio(uuid) to authenticated;
