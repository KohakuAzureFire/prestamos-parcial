-- Instala la acción; solo se ejecuta con confirmación del asesor.
create or replace function private.final_limpiar_pruebas(p_confirmacion text,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 a public.asesores := private.asesor();
 r private.reloj_pruebas;
 candidatos uuid[];
 n integer;
 cuotas_borradas integer;
begin
 if p_confirmacion is distinct from 'LIMPIAR' then raise exception 'Escribe LIMPIAR para confirmar.'; end if;
 perform pg_advisory_xact_lock(781563::bigint);
 select * into r from private.reloj_pruebas where unico for update;
 if p_revision is distinct from r.revision then raise exception 'Otra sesión cambió los datos o la fecha. Actualiza antes de limpiar.'; end if;

 -- No filtrar por fecha: un pago posterior al reloj simulado también protege el préstamo.
 select array_agg(id) into candidatos from (
  select p.id from public.prestamos p
  where not exists(select from public.pagos where prestamo_id=p.id)
    and not exists(select from public.cuotas c where c.prestamo_id=p.id and
       (exists(select from public.abonos_cuota where cuota_id=c.id)
        or exists(select from public.pagos_cuotas where cuota_id=c.id)))
    and not exists(select from private.orden_mp where prestamo=p.id
       and (estado<>'cancelada' or pago is not null or transaccion is not null))
    and not exists(select from public.solicitudes_prestamo where prestamo_id=p.id)
  order by p.id for update
 ) libres;
 select count(*) into cuotas_borradas from public.cuotas where prestamo_id=any(candidatos);
 delete from private.orden_mp where prestamo=any(candidatos) and estado='cancelada' and pago is null and transaccion is null;
 delete from public.cuotas where prestamo_id=any(candidatos);
 delete from public.prestamos where id=any(candidatos);
 get diagnostics n = row_count;
 if n>0 then
  update private.reloj_pruebas set revision=revision+1,cambiado_por=a.id,actualizado_at=clock_timestamp() where unico;
 end if;
 return jsonb_build_object('ok',true,'eliminados',jsonb_build_object('prestamos',n,'cuotas',cuotas_borradas,'clientes',0,'pagos',0));
end$$;
