-- Consulta exclusiva de la tabla. La cotización y los totales siguen en final_detalle.
create function private.final_cartera_visible(p_busqueda text, incluir_mes boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 a public.asesores := private.asesor();
 hoy date := private.final_fecha();
 fin_mes date := (date_trunc('month',hoy)+interval '1 month')::date;
 termino text := trim(coalesce(p_busqueda,''));
 inicio boolean := termino='';
 resultado jsonb;
begin
 if not inicio and termino !~ '^[0-9]{8}$' and not private.validar_ruc(termino)
    and termino !~* '^PR-[a-f0-9]{8}$' then
  raise exception 'Ingrese DNI, RUC o código exacto.';
 end if;
 with candidatos as materialized (
  select pr.id,pr.fecha_prestamo,pr.monto,ag.nombre agencia,pr.agencia_id<>a.agencia_id otra_sucursal,
   case when cl.tipo_cliente='juridica' then coalesce(cl.razon_social,cl.nombres)
        else cl.nombres||' '||cl.apellidos end cliente,
   coalesce(cl.ruc,cl.dni) documento,private.final_fecha_judicial(pr.id,hoy) corte
  from public.prestamos pr
  join public.clientes cl on cl.id=pr.cliente_id
  join public.agencias ag on ag.id=pr.agencia_id
  left join public.clientes re on re.id=pr.responsable_id and not inicio
  where pr.estado='confirmado'
   and case when inicio then pr.agencia_id=a.agencia_id and pr.fecha_prestamo<=hoy
       else cl.dni=termino or cl.ruc=termino or re.dni=termino
        or upper('PR-'||left(pr.id::text,8))=upper(termino) end
   and exists(select from public.cuotas q where q.prestamo_id=pr.id
              and q.fecha_vencimiento < case when inicio or incluir_mes then fin_mes else hoy+1 end)
 ), calculos as materialized (
  select c.id,c.corte,q.numero_cuota,q.fecha_vencimiento,private.final_cuota_calculo(q.id,hoy,c.corte) cuota
  from candidatos c join public.cuotas q on q.prestamo_id=c.id
  where case when inicio then c.corte is null and q.fecha_vencimiento<fin_mes
             else c.corte is not null or q.fecha_vencimiento<=hoy
                  or (incluir_mes and q.fecha_vencimiento<fin_mes) end
 ), seleccion as (
  select *,bool_or(not (cuota->>'pagada')::boolean) over(partition by id) pendiente
  from calculos
 ), filas as (
  select id,pendiente,
   jsonb_agg(jsonb_build_object('id',cuota->'id','numero_cuota',numero_cuota,
    'fecha_vencimiento',fecha_vencimiento,'pendiente',cuota->'pendiente',
    'mora_pendiente',cuota->'mora_pendiente','estado',cuota->'estado',
    'color',cuota->'color','pausa_hasta',cuota->'pausa_hasta') order by numero_cuota) visibles
  from seleccion where case when inicio then not (cuota->>'pagada')::boolean
                           else fecha_vencimiento<=hoy or (pendiente and corte is not null)
                                or (incluir_mes and not (cuota->>'pagada')::boolean) end group by id,pendiente
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'monto',c.monto,'cliente',c.cliente,
  'documento',c.documento,'agencia',c.agencia,'otra_sucursal',c.otra_sucursal,
  'judicial',c.corte is not null and f.pendiente,'cuotas_visibles',f.visibles)
  order by c.fecha_prestamo desc,c.id),'[]') into resultado
 from candidatos c join filas f using(id);
 return resultado;
end$$;


-- Mantener el corte de hoy para la consulta ordinaria.
create or replace function private.final_cartera_visible(p_busqueda text default '') returns jsonb
language sql stable security invoker set search_path='' as $$select private.final_cartera_visible(p_busqueda,false)$$;

create function public.final_cartera_con_vigentes(p_busqueda text) returns jsonb
language sql stable security invoker set search_path='' as $$select private.final_cartera_visible(p_busqueda,true)$$;

revoke all on function private.final_cartera_visible(text,boolean),public.final_cartera_con_vigentes(text) from public,anon,authenticated;
grant execute on function private.final_cartera_visible(text,boolean),public.final_cartera_con_vigentes(text) to authenticated;
