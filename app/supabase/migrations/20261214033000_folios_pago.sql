-- Folios académicos por serie. No se reescribe el historial de cobros.
lock table public.pagos in share row exclusive mode;
create table private.folios_pago (
 pago uuid primary key references public.pagos(id),
 serie text not null check (serie in ('B001','F001')),
 numero bigint not null check (numero>0),
 unique(serie,numero)
);
alter table private.folios_pago enable row level security;
revoke all on private.folios_pago from public,anon,authenticated;

insert into private.folios_pago(pago,serie,numero)
 select id,serie,row_number() over(partition by serie order by created_at,id)
 from (select id,created_at,case detalle_final->>'comprobante' when 'Factura' then 'F001' else 'B001' end serie
       from public.pagos where detalle_final->>'comprobante' in ('Factura','Boleta')) previos;

create function private.asignar_folio_pago() returns trigger
 language plpgsql security definer set search_path='' as $$
declare s text:=case new.detalle_final->>'comprobante' when 'Factura' then 'F001' else 'B001' end;
begin
 perform pg_advisory_xact_lock(781564,case s when 'F001' then 1 else 2 end);
 insert into private.folios_pago(pago,serie,numero)
 select new.id,s,coalesce(max(numero),0)+1 from private.folios_pago where serie=s;
 return new;
end$$;
revoke all on function private.asignar_folio_pago() from public,anon,authenticated;
create trigger folio_pago after insert on public.pagos for each row
 when (new.detalle_final->>'comprobante' in ('Factura','Boleta'))
 execute function private.asignar_folio_pago();

create function private.constancia_numerada(p_pago uuid) returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare recibo jsonb; folio text;
begin
 -- La consulta original verifica la sesión y las agencias autorizadas.
 recibo:=private.final_constancia(p_pago);
 select serie||'-'||lpad(numero::text,greatest(8,length(numero::text)),'0')
 into folio from private.folios_pago where pago=p_pago;
 return recibo||jsonb_build_object('folio',folio);
end$$;
create function public.constancia_numerada(p_pago uuid) returns jsonb
 language sql stable security invoker set search_path='' as $$select private.constancia_numerada(p_pago)$$;
revoke all on function private.constancia_numerada(uuid),public.constancia_numerada(uuid) from public,anon,authenticated;
grant execute on function private.constancia_numerada(uuid),public.constancia_numerada(uuid) to authenticated;
