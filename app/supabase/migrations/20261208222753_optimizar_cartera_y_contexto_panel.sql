-- Solo lecturas e índice: no cambia fechas, cuotas, pagos ni reglas de mora.
create index if not exists cuotas_prestamo_vencimiento on public.cuotas(prestamo_id,fecha_vencimiento);

create function private.final_panel() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;begin
 a:=private.asesor();
 return jsonb_build_object('asesor',jsonb_build_object('id',a.id,'nombre_completo',a.nombre_completo),
 'agencia',(select nombre from public.agencias where id=a.agencia_id),'reloj',private.final_contexto_fecha());
end$$;

create function private.final_cartera_ligera(p_filtros jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;busqueda text:=trim(coalesce(p_filtros->>'busqueda',''));ambito text:=coalesce(p_filtros->>'ambito','propia');f_estado text:=coalesce(p_filtros->>'estado','inicio');tipo text:=coalesce(p_filtros->>'tipo','todos');r jsonb;hoy date:=private.final_fecha();begin
 a:=private.asesor();
 if ambito not in ('propia','todas','otras') or f_estado not in ('inicio','vigente','moroso','judicial','pagado','todos') or tipo not in ('todos','personas','empresas') then raise exception 'Filtros inválidos.';end if;
 if ambito<>'propia' and busqueda='' then raise exception 'Ingresa DNI, RUC o código para buscar en otras sucursales.';end if;
 if busqueda<>'' and busqueda!~'^[0-9]{8}$' and not private.validar_ruc(busqueda) and busqueda!~*'^PR-[a-f0-9]{8}$' then raise exception 'Ingrese DNI, RUC o código exacto.';end if;
 -- Filtra sucursal/documento/fechas antes de calcular. MATERIALIZED evalúa el
 -- resumen una vez por candidato y evita repetir todo el motor por cada campo.
 with candidatos as materialized (
  select pr.id,pr.cliente_id,pr.fecha_prestamo,pr.monto,pr.plazo_meses,
   case when cl.tipo_cliente='juridica' then coalesce(cl.razon_social,cl.nombres) else cl.nombres||' '||cl.apellidos end cliente,
   coalesce(cl.ruc,cl.dni) documento,ag.nombre agencia,pr.agencia_id<>a.agencia_id otra_sucursal
  from public.prestamos pr join public.clientes cl on cl.id=pr.cliente_id join public.agencias ag on ag.id=pr.agencia_id left join public.clientes re on re.id=pr.responsable_id
  where pr.estado='confirmado'
   and (ambito='todas' or ambito='propia' and pr.agencia_id=a.agencia_id or ambito='otras' and pr.agencia_id<>a.agencia_id)
   and (busqueda='' or cl.dni=busqueda or cl.ruc=busqueda or re.dni=busqueda or upper('PR-'||left(pr.id::text,8))=upper(busqueda))
   and (tipo='todos' or tipo='personas' and cl.tipo_cliente='natural' or tipo='empresas' and cl.tipo_cliente='juridica')
   and (f_estado<>'inicio' or busqueda<>'' or (pr.fecha_prestamo<=hoy and exists(
    select 1 from public.cuotas q where q.prestamo_id=pr.id and q.fecha_vencimiento<(date_trunc('month',hoy)+interval '1 month')::date)))
 ), saldos as materialized (
  select c.*,private.final_resumen(c.id,hoy) resumen from candidatos c
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'cliente_id',s.cliente_id,'fecha_prestamo',s.fecha_prestamo,
  'monto',s.monto,'plazo_meses',s.plazo_meses,'cliente',s.cliente,'documento',s.documento,'agencia',s.agencia,'otra_sucursal',s.otra_sucursal,
  'resumen',s.resumen-'cuotas','proxima_fecha',(select q->>'fecha_vencimiento' from jsonb_array_elements(s.resumen->'cuotas') with ordinality as cuotas(q,n) where not (q->>'pagada')::boolean order by n limit 1))
  order by s.fecha_prestamo desc,s.id),'[]') into r from saldos s
 where (case when f_estado='inicio' then busqueda<>'' or (s.resumen->>'estado' not in ('pagado','judicial') and ((s.resumen->>'cuotas_mes')::boolean or s.resumen->>'estado'='moroso')) when f_estado='todos' then true else s.resumen->>'estado'=f_estado end);
 return r;
end$$;

create function public.final_panel() returns jsonb language sql stable security invoker set search_path='' as $$select private.final_panel()$$;
create function public.final_cartera_ligera(p_filtros jsonb default '{}') returns jsonb language sql stable security invoker set search_path='' as $$select private.final_cartera_ligera(p_filtros)$$;
revoke all on function private.final_panel(),public.final_panel(),private.final_cartera_ligera(jsonb),public.final_cartera_ligera(jsonb) from public,anon,authenticated;
grant execute on function private.final_panel(),public.final_panel(),private.final_cartera_ligera(jsonb),public.final_cartera_ligera(jsonb) to authenticated;

-- El detalle reutiliza el mismo resumen para la vista y la cotización.
create or replace function private.final_detalle(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;r jsonb;s jsonb;begin
 a:=private.asesor();s:=private.final_resumen(p_id);
 select to_jsonb(pr)||jsonb_build_object('clientes',to_jsonb(cl),'agencias',jsonb_build_object('nombre',ag.nombre),'asesores',jsonb_build_object('nombre_completo',ase.nombre_completo),
 'cotizacion',md5(s::text),'otra_sucursal',pr.agencia_id<>a.agencia_id,'resumen',s,'cuotas',(select jsonb_agg(to_jsonb(q) order by numero_cuota) from public.cuotas q where q.prestamo_id=pr.id),
 'pagos',(select coalesce(jsonb_agg(jsonb_build_object('id',pa.id,'importe',pa.importe,'created_at',pa.created_at,'fecha_operacion',pa.fecha_operacion,'fecha_simulada',pa.fecha_simulada,'medio_pago',pa.medio_pago,'agencia',ga.nombre,'puede_ver',pa.agencia_id=a.agencia_id or pr.agencia_id=a.agencia_id) order by pa.created_at desc),'[]') from public.pagos pa join public.agencias ga on ga.id=pa.agencia_id where pa.prestamo_id=pr.id)) into r
 from public.prestamos pr join public.clientes cl on cl.id=pr.cliente_id join public.agencias ag on ag.id=pr.agencia_id join public.asesores ase on ase.id=pr.asesor_id where pr.id=p_id and pr.estado='confirmado';
 return r;
end$$;
