-- Las reservas previas conservan su distribución hasta conciliar el pago.
-- Solo las órdenes nuevas y los nuevos cobros de caja se restringen.
create function private.orden_cronologica() returns trigger
 language plpgsql set search_path='' as $$
begin
 if new.distribucion is not null then
  raise exception 'Reparto manual deshabilitado. Actualiza el préstamo.';
 end if;
 return new;
end$$;
revoke all on function private.orden_cronologica() from public,anon,authenticated;
create trigger orden_cronologica before insert on private.orden_mp
 for each row execute function private.orden_cronologica();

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
  if l->'distribucion' is not null then
   raise exception 'La aplicación de cuotas ahora es automática. Actualiza el préstamo.';
  end if;
  pid:=private.cobro_distribuido(p_prestamo,(l->>'importe')::numeric,(l->>'clave')::uuid,firma,l->>'medio',l->>'referencia',a.id,private.final_fecha(),null,p_grupo,null);
  ids:=ids||to_jsonb(pid);
  firma:=md5(private.final_resumen(p_prestamo)::text);
 end loop;
 return ids;
end$$;
