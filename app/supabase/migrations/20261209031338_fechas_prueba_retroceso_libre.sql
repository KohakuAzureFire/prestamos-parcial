-- Permite explorar fechas anteriores sin modificar pagos ni constancias.
-- Conserva autorización, bloqueo transaccional y revisión de cotizaciones.
create or replace function private.final_configurar_fecha(p_fecha date,p_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.asesores;r private.reloj_pruebas;begin
 a:=private.asesor();perform pg_advisory_xact_lock(781563::bigint);
 select * into r from private.reloj_pruebas where unico for update;
 if p_revision is distinct from r.revision then raise exception 'Otra sesión cambió la fecha. Actualiza la página antes de continuar.';end if;
 if p_fecha is not null and (not isfinite(p_fecha) or p_fecha not between date '2000-01-01' and date '2100-12-31') then raise exception 'La fecha debe estar entre 2000 y 2100.';end if;
 if p_fecha is distinct from r.fecha_simulada then
  update private.reloj_pruebas set fecha_simulada=p_fecha,revision=revision+1,cambiado_por=a.id,actualizado_at=clock_timestamp() where unico;
 end if;
 return private.final_contexto_fecha();
end$$;

