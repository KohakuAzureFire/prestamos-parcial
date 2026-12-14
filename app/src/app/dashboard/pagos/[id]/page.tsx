export const dynamic = "force-dynamic";
import CerrarAtencion from "@/components/CerrarAtencion";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import ConstanciaPDF, { Constancia } from "@/components/ConstanciaPDF";
import { formatImporte as money } from "@/lib/presentacion";
import { codigo, fechaCorta } from "@/lib/operaciones";
export default async function Recibo({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const s = await createClient();
  const { data, error } = await s.rpc("constancia_numerada", { p_pago: id });
  if (error || !data) notFound();
  const p = data as Constancia;
  return (
    <div className="animate-fade-in">
      <Link
        prefetch={false}
        className="breadcrumb"
        href={"/dashboard/prestamos/" + p.prestamo_id}
      >
        ← Volver al préstamo
      </Link>
      <div className="page-heading">
        <div>
          <h1>
            {p.abierta ? "Atención por cerrar" : p.comprobante
              ? p.comprobante + " electrónica · " + p.folio
              : "Constancia de pago"}
          </h1>
          <p>
            {p.medio_pago==="legal"?"Registrado por el área legal":(p.partes?.length || 0)>1 ? "Pago combinado" : p.verificado_mp
              ? "Verificado por Mercado Pago"
              : p.comprobante
                ? "Confirmado por el asesor"
                : "Operación confirmada"}
          </p>
        </div>
        {p.abierta ? <CerrarAtencion pago={p.id} /> : <ConstanciaPDF pago={p} />}
      </div>
      <div className="alert alert-success">
        El pago quedó registrado. No vuelvas a cobrar estas cuotas.
      </div>
      <section className="card">
        <h2>{p.cliente}</h2>
        <dl className="loan-meta">
          <div>
            <dt>{p.ruc ? "RUC" : "DNI"}</dt>
            <dd>{p.ruc || p.dni}</dd>
          </div>
          <div>
            <dt>Préstamo</dt>
            <dd>{codigo(p.prestamo_id)}</dd>
          </div>
          <div>
            <dt>Medio de pago</dt>
            <dd>{p.medio_pago==="legal"?"Recuperación judicial":p.medio_pago || "Efectivo"}</dd>
          </div>
          {p.referencia_operacion && (
            <div>
              <dt>Referencia</dt>
              <dd>{p.referencia_operacion}</dd>
            </div>
          )}
          <div>
            <dt>Fecha del cobro</dt>
            <dd>
              {p.fecha_operacion
                ? fechaCorta(p.fecha_operacion)
                : fechaCorta(p.created_at)}
              {p.fecha_simulada && <small>Fecha de prueba</small>}
            </dd>
          </div>
          <div>
            <dt>Importe recibido</dt>
            <dd>{money(p.importe)}</dd>
          </div>
          <div>
            <dt>Agencia de origen</dt>
            <dd>{p.agencia_origen}</dd>
          </div>
          <div>
            <dt>Agencia de cobro</dt>
            <dd>{p.agencia_cobro}</dd>
          </div>
          <div>
            <dt>Asesor que cobró</dt>
            <dd>{p.asesor}</dd>
          </div>
        </dl>
        {p.partes && p.partes.length>1 && <div>
          <h3>Desglose del pago</h3>
          {p.partes.map(parte => <p key={parte.id}>
            {fechaCorta(parte.fecha)} · {parte.medio==="mercadopago"?"Mercado Pago":parte.medio} · {money(parte.importe)}
            {parte.referencia && " · "+parte.referencia}
          </p>)}
        </div>}
        <p className="state-message">
          Registro real:{" "}
          {new Date(p.created_at).toLocaleString("es-PE", {
            timeZone: "America/Lima",
          })}{" "}
          · Operación {p.id}
        </p>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Cuota</th>
                <th>Importe</th>
                <th>Capital</th>
                <th>Interés abonado</th>
                <th>Mora</th>
              </tr>
            </thead>
            <tbody>
              {p.cuotas.map((c) => (
                <tr key={c.numero}>
                  <td>{c.numero}</td>
                  <td>{money(c.importe)}</td>
                  <td>{money(c.capital)}</td>
                  <td>{money(c.interes)}</td>
                  <td>{money(c.mora || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="page-subtitle">
          Constancia interna del cobro registrado. No es comprobante tributario.
          {p.demostracion_medio &&
            " Medio de pago declarado, sin validación bancaria."}
        </p>
      </section>
    </div>
  );
}
