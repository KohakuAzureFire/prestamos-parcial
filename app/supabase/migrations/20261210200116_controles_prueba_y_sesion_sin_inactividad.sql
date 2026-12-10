-- Elimina solo el vencimiento por inactividad. Conserva cierre manual,
-- asesor activo, sesión única y revocación desde Auth.
create or replace function private.control_sesion(p_accion text default 'estado') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid(); s uuid; ultima auth.sessions; registro private.sesiones_asesor;
 instante timestamptz := clock_timestamp(); motivo text;
begin
 if u is null then return jsonb_build_object('ok',false,'motivo','invalida'); end if;
 if not exists(select 1 from public.asesores where id=u and activo) then
  return jsonb_build_object('ok',false,'motivo','cuenta');
 end if;
 s := (auth.jwt()->>'session_id')::uuid;
 if s is null then return jsonb_build_object('ok',false,'motivo','invalida'); end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,917));
 select * into ultima from auth.sessions where user_id=u order by created_at desc,id desc limit 1;
 select * into registro from private.sesiones_asesor where asesor_id=u;
 if p_accion='cerrar' then
  update private.sesiones_asesor set cerrada=true where asesor_id=u and session_id=s;
  return jsonb_build_object('ok',true);
 end if;
 if ultima.id is distinct from s then
  return jsonb_build_object('ok',false,'motivo','reemplazada');
 end if;
 if p_accion='iniciar' and registro.session_id is distinct from s then
  if registro.auth_created_at is not null and
     (ultima.created_at,ultima.id)<=(registro.auth_created_at,registro.session_id) then
   return jsonb_build_object('ok',false,'motivo','reemplazada');
  end if;
  insert into private.sesiones_asesor values(u,s,ultima.created_at,instante,false)
   on conflict(asesor_id) do update set session_id=excluded.session_id,
   auth_created_at=excluded.auth_created_at,ultima_actividad=excluded.ultima_actividad,cerrada=false;
  select * into registro from private.sesiones_asesor where asesor_id=u;
 end if;
 if registro.session_id is distinct from s then motivo:='invalida';
 elsif registro.cerrada then motivo:='cerrada';

 end if;
 if motivo is not null then return jsonb_build_object('ok',false,'motivo',motivo); end if;
 if p_accion='actividad' then
  update private.sesiones_asesor set ultima_actividad=instante where asesor_id=u;
  registro.ultima_actividad:=instante;
 end if;
 return jsonb_build_object('ok',true,'vence',null,'servidor',instante);
end $$;


-- Limpieza académica explícita. No se ejecuta durante la migración.
create function private.final_limpiar_pruebas(p_confirmacion text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.asesores;r private.reloj_pruebas;conteos jsonb;begin
 a:=private.asesor();
 if p_confirmacion is distinct from 'LIMPIAR' then raise exception 'Escribe LIMPIAR para confirmar.';end if;
 perform pg_advisory_xact_lock(781563::bigint);
 select * into r from private.reloj_pruebas where unico for update;
 if p_revision is distinct from r.revision then raise exception 'Otra sesión cambió los datos o la fecha. Actualiza antes de limpiar.';end if;
 select jsonb_build_object('clientes',(select count(*) from public.clientes),'prestamos',(select count(*) from public.prestamos),
  'cuotas',(select count(*) from public.cuotas),'pagos',(select count(*) from public.pagos)) into conteos;
 -- Lista cerrada: no CASCADE y no desactivación de triggers permanentes.
 -- Las relaciones históricas se vacían juntas para respetar las claves externas.
 truncate table public.abonos_cuota,public.pagos_cuotas,public.pagos,public.cuotas,
  public.historial_solicitudes,public.solicitudes_prestamo,public.historial_representaciones,
  public.representaciones_empresa,public.verificaciones_ruc,public.verificaciones_identidad,
  public.historial_condicion_pago,private.rehabilitaciones,public.prestamos,public.clientes;
 update private.reloj_pruebas set revision=revision+1,cambiado_por=a.id,actualizado_at=clock_timestamp() where unico;
 return jsonb_build_object('ok',true,'eliminados',conteos);
end$$;
create function public.final_limpiar_pruebas(p_confirmacion text,p_revision bigint) returns jsonb
language sql security invoker set search_path='' as $$select private.final_limpiar_pruebas(p_confirmacion,p_revision)$$;
revoke all on function private.final_limpiar_pruebas(text,bigint),public.final_limpiar_pruebas(text,bigint) from public,anon,authenticated;
grant execute on function private.final_limpiar_pruebas(text,bigint),public.final_limpiar_pruebas(text,bigint) to authenticated;
notify pgrst,'reload schema';
