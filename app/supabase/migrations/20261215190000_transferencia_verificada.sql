-- Transferencia por banca en línea (PagoEfectivo) confirmada por Mercado Pago.
-- Una orden creada antes del pase a judicial puede conciliarse igual que Yape o Mercado Pago:
-- solo con la reserva pendiente, el mismo importe y la verificación del proveedor.
create or replace function private.validar_cobro_judicial() returns trigger
 language plpgsql security definer set search_path='' as $$
declare judicial boolean;
begin
 perform pg_advisory_xact_lock(781563::bigint);
 judicial:=private.final_resumen(new.prestamo_id)->>'estado'='judicial';
 if new.medio_pago='legal' then
  if judicial is not true or not exists(select from private.personal_legal where asesor=new.asesor_id)
    or nullif(trim(new.referencia_operacion),'') is null then
   raise exception 'Recuperación judicial no autorizada.';
  end if;
 elsif judicial and not exists(
  select from private.orden_mp o where o.clave=new.clave_operacion and o.prestamo=new.prestamo_id
   and o.asesor=new.asesor_id and o.importe=new.importe and o.estado='pendiente' and o.orden is not null
   and new.medio_pago in ('mercadopago','yape','transferencia') and new.detalle_final->>'verificado_mp' is not null
 ) then
  raise exception 'Préstamo en cobranza judicial. Solo el área legal puede registrar recuperaciones.';
 end if;
 return new;
end$$;
revoke all on function private.validar_cobro_judicial() from public,anon,authenticated;
