-- Aclaraciones del 11/12: pagadas fuera del inicio, búsqueda normal hasta hoy, judicial completa.
-- Conserva permisos, deuda total, cotización y cronograma completo en el detalle.
create or replace function private.final_cartera_ligera(p_filtros jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.asesores;busqueda text:=trim(coalesce(p_filtros->>'busqueda',''));ambito text:=coalesce(p_filtros->>'ambito','propia');
 f_estado text:=coalesce(p_filtros->>'estado','inicio');tipo text:=coalesce(p_filtros->>'tipo','todos');r jsonb;hoy date:=private.final_fecha();
 fin_mes date:=(date_trunc('month',hoy)+interval '1 month')::date;begin
 a:=private.asesor();
 if ambito not in ('propia','todas','otras') or f_estado not in ('inicio','vigente','moroso','judicial','pagado','todos') or tipo not in ('todos','personas','empresas') then raise exception 'Filtros inválidos.';end if;
 if ambito<>'propia' and busqueda='' then raise exception 'Ingresa DNI, RUC o código para buscar en otras sucursales.';end if;
 if busqueda<>'' and busqueda!~'^[0-9]{8}$' and not private.validar_ruc(busqueda) and busqueda!~*'^PR-[a-f0-9]{8}$' then raise exception 'Ingrese DNI, RUC o código exacto.';end if;
 with candidatos as materialized (
  select pr.id,pr.cliente_id,pr.fecha_prestamo,pr.monto,pr.plazo_meses,
   case when cl.tipo_cliente='juridica' then coalesce(cl.razon_social,cl.nombres) else cl.nombres||' '||cl.apellidos end cliente,
   coalesce(cl.ruc,cl.dni) documento,ag.nombre agencia,pr.agencia_id<>a.agencia_id otra_sucursal
  from public.prestamos pr join public.clientes cl on cl.id=pr.cliente_id join public.agencias ag on ag.id=pr.agencia_id left join public.clientes re on re.id=pr.responsable_id
  where pr.estado='confirmado'
   and (ambito='todas' or ambito='propia' and pr.agencia_id=a.agencia_id or ambito='otras' and pr.agencia_id<>a.agencia_id)
   and (busqueda='' or cl.dni=busqueda or cl.ruc=busqueda or re.dni=busqueda or upper('PR-'||left(pr.id::text,8))=upper(busqueda))
   and (tipo='todos' or tipo='personas' and cl.tipo_cliente='natural' or tipo='empresas' and cl.tipo_cliente='juridica')
   and exists(select 1 from public.cuotas q where q.prestamo_id=pr.id and q.fecha_vencimiento<fin_mes)
   and (f_estado<>'inicio' or busqueda<>'' or pr.fecha_prestamo<=hoy)
 ), saldos as materialized (select c.*,private.final_resumen(c.id,hoy) resumen from candidatos c)
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'cliente_id',s.cliente_id,'fecha_prestamo',s.fecha_prestamo,
  'monto',s.monto,'plazo_meses',s.plazo_meses,'cliente',s.cliente,'documento',s.documento,'agencia',s.agencia,'otra_sucursal',s.otra_sucursal,
  'resumen',s.resumen-'cuotas','proxima_fecha',(select q->>'fecha_vencimiento' from jsonb_array_elements(s.resumen->'cuotas') with ordinality as cuotas(q,n) where not (q->>'pagada')::boolean order by n limit 1),
  'cuotas_visibles',(select coalesce(jsonb_agg(jsonb_build_object('id',q->>'id','numero_cuota',q->'numero_cuota',
   'fecha_vencimiento',q->>'fecha_vencimiento','cuota_total',q->'cuota_total','pendiente',q->'pendiente',
   'mora_pendiente',q->'mora_pendiente','estado',q->>'estado','color',q->>'color','pausa_hasta',q->'pausa_hasta') order by n),'[]')
   from jsonb_array_elements(s.resumen->'cuotas') with ordinality as cuotas(q,n)
   where case when busqueda<>'' or f_estado<>'inicio' then
     s.resumen->>'estado'='judicial' or (q->>'fecha_vencimiento')::date<=hoy
    else not (q->>'pagada')::boolean and (
     date_trunc('month',(q->>'fecha_vencimiento')::date)=date_trunc('month',hoy)
     or (q->>'fecha_vencimiento')::date<hoy) end))
  order by s.fecha_prestamo desc,s.id),'[]') into r from saldos s
 where (busqueda='' and f_estado='inicio' or s.resumen->>'estado'='judicial'
  or exists(select 1 from jsonb_array_elements(s.resumen->'cuotas') q where (q->>'fecha_vencimiento')::date<=hoy))
 and (case when f_estado='inicio' then busqueda<>'' or (s.resumen->>'estado' not in ('pagado','judicial') and exists(select 1 from jsonb_array_elements(s.resumen->'cuotas') q where not (q->>'pagada')::boolean and ((q->>'fecha_vencimiento')::date<hoy or date_trunc('month',(q->>'fecha_vencimiento')::date)=date_trunc('month',hoy)))) when f_estado='todos' then true else s.resumen->>'estado'=f_estado end);
 return r;
end$$;
