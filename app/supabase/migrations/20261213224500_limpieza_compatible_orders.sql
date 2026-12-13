-- Solo redefine la función. No ejecuta la limpieza.
create or replace function private.final_limpiar_pruebas(p_confirmacion text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.asesores;r private.reloj_pruebas;conteos jsonb;begin
 a:=private.asesor();
 if p_confirmacion is distinct from 'LIMPIAR' then raise exception 'Escribe LIMPIAR para confirmar.';end if;
 perform pg_advisory_xact_lock(781563::bigint);
 select * into r from private.reloj_pruebas where unico for update;
 if p_revision is distinct from r.revision then raise exception 'Otra sesión cambió los datos o la fecha. Actualiza antes de limpiar.';end if;
 -- La misma exclusión mutua protege creación y aplicación de órdenes.
 if exists(select from private.orden_mp where estado <> 'cancelada' or pago is not null or transaccion is not null)
    or exists(select from public.pagos where detalle_final->>'verificado_mp' is not null) then
  raise exception 'No se puede limpiar: hay órdenes de Mercado Pago pendientes, en revisión o con pagos registrados.';
 end if;
 select jsonb_build_object('clientes',(select count(*) from public.clientes),'prestamos',(select count(*) from public.prestamos),
  'cuotas',(select count(*) from public.cuotas),'pagos',(select count(*) from public.pagos)) into conteos;
 -- Lista cerrada: no CASCADE y no desactivación de triggers permanentes.
 -- Las relaciones históricas se vacían juntas para respetar las claves externas.
 truncate table private.orden_mp,public.abonos_cuota,public.pagos_cuotas,public.pagos,public.cuotas,
  public.historial_solicitudes,public.solicitudes_prestamo,public.historial_representaciones,
  public.representaciones_empresa,public.verificaciones_ruc,public.verificaciones_identidad,
  public.historial_condicion_pago,private.rehabilitaciones,public.prestamos,public.clientes;
 update private.reloj_pruebas set revision=revision+1,cambiado_por=a.id,actualizado_at=clock_timestamp() where unico;
 return jsonb_build_object('ok',true,'eliminados',conteos);
end$$;
