-- Solo validar al iniciar un nuevo cobro. Las órdenes ya autorizadas se concilian
-- con el importe original, incluso si el proveedor responde otro día.
create function private.validar_importe_caja(prestamo uuid, importe numeric, efectivo boolean)
returns void language plpgsql security definer set search_path='' as $$
declare restante numeric;
begin
 if importe is null or importe::text in ('NaN','Infinity','-Infinity') or importe<>round(importe,2) then
  raise exception 'Importe de caja inválido.';
 end if;
 if efectivo and (importe<0.10 or mod(importe,0.10)<>0) then
  raise exception 'El efectivo requiere múltiplos de S/ 0,10.';
 elsif not efectivo and importe<1 then
  raise exception 'El mínimo digital es S/ 1,00.';
 end if;
 perform pg_advisory_xact_lock(781563::bigint);
 restante:=(private.final_resumen(prestamo)->>'deuda_pendiente')::numeric-importe;
 if restante is null or restante<0 then raise exception 'Saldo o importe inválido.'; end if;
 if restante<1 and mod(restante,0.10)<>0 then
  raise exception 'Saldo insuficiente para otro pago digital. Deja al menos S/ 1,00, un múltiplo de S/ 0,10 o cancela la deuda.';
 end if;
end$$;

create function private.minimos_caja() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_schema='private' then
  perform private.validar_importe_caja(new.prestamo,new.importe,false);
 else
  perform private.validar_importe_caja(new.prestamo_id,new.importe,true);
 end if;
 return new;
end$$;
revoke all on function private.validar_importe_caja(uuid,numeric,boolean),private.minimos_caja() from public,anon,authenticated;
create trigger minimo_efectivo before insert on public.pagos
 for each row when (new.medio_pago='efectivo') execute function private.minimos_caja();
create trigger minimo_digital before insert on private.orden_mp
 for each row execute function private.minimos_caja();
