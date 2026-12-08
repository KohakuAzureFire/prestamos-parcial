-- Una sola llamada obtiene el panel y el vencimiento real de la sesión.
-- La autorización central y las reglas financieras permanecen intactas.
create or replace function private.final_panel() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;begin
 a:=private.asesor();
 return jsonb_build_object('asesor',jsonb_build_object('id',a.id,'nombre_completo',a.nombre_completo),
 'agencia',(select nombre from public.agencias where id=a.agencia_id),'reloj',private.final_contexto_fecha(),
 'sesion',private.control_sesion('estado'));
end$$;
