-- Solo lectura. El resumen firmado y la cotización se mantienen sin cambios.
create function private.detalle_con_abonos(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 detalle jsonb := private.final_detalle(p_id)-'cuotas';
 fecha_activa date := (detalle#>>'{resumen,fecha_cotizacion}')::date;
 historial jsonb;
begin
 if detalle is null then return null; end if;
 select jsonb_object_agg(q.id,jsonb_build_object(
   'abonado',coalesce(ant.importe,ab.total,0),
   'mora_pagada',case when ant.importe is not null then greatest(ant.importe-q.cuota_total,0)
                      else coalesce(ab.mora,0) end
 )) into historial
 from public.cuotas q
 left join public.pagos_cuotas ant on ant.cuota_id=q.id
 left join lateral (
   select sum(a.capital+a.interes+a.mora) total,sum(a.mora) mora
   from public.abonos_cuota a where a.cuota_id=q.id and a.fecha<=fecha_activa
 ) ab on true
 where q.prestamo_id=p_id;
 return detalle||jsonb_build_object('historial_cuotas',coalesce(historial,'{}'::jsonb));
end$$;
revoke all on function private.detalle_con_abonos(uuid) from public,anon,authenticated;
grant execute on function private.detalle_con_abonos(uuid) to authenticated;

create or replace function public.final_detalle_web(p_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select private.detalle_con_abonos(p_id)
$$;
