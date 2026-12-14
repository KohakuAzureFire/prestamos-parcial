"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clienteAcciones } from "@/lib/clienteAcciones";
import { formatImporte } from "@/lib/presentacion";

type Props = {
  prestamo: string;
  cotizacion: string;
  deuda: number;
  autorizado: boolean;
  orden: { estado: string; clave?: string; orden?: string } | null;
};

export default function CobranzaJudicial({ prestamo, cotizacion, deuda, autorizado, orden }: Props) {
  const router = useRouter();
  const [importe, setImporte] = useState("");
  const [referencia, setReferencia] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const bloqueo = useRef(false);
  const [clave] = useState(() => crypto.randomUUID());

  async function procesar(accion: "estado" | "cancelar" | "recuperar") {
    if (bloqueo.current) return;
    if (accion === "cancelar" && !confirm("¿Solicitar la cancelación de la orden anterior?")) return;
    if (accion === "recuperar" && !confirm("¿Confirmas la recuperación documentada de " + formatImporte(importe) + "?")) return;
    bloqueo.current = true;
    setOcupado(true);
    setMensaje("");
    try {
      if (accion !== "recuperar") {
        const res = await fetch("/api/mercadopago", {
          method: "POST", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({ accion, prestamo, clave: orden?.clave }),
        });
        const data = await res.json();
        if (!res.ok) throw Error(data?.error || "No se pudo consultar la orden.");
        if (data?.pago || data?.estado === "cancelada") window.location.reload();
        else setMensaje("La orden aún requiere conciliación. No repitas el cobro.");
        return;
      }
      const {data,error} = await (await clienteAcciones()).rpc("recuperar_judicial",{
        p_prestamo: prestamo, p_cotizacion: cotizacion, p_importe: importe,
        p_referencia: referencia.trim(), p_clave: clave
      });
      if (error) throw Error(error.message);
      router.push("/dashboard/pagos/"+data);
    } catch (e) {
      setMensaje(e instanceof Error ? e.message : "Revisa el historial antes de reintentar.");
    } finally {
      bloqueo.current = false;
      setOcupado(false);
    }
  }

  return <section className="card">
    <h2>Préstamo en cobranza judicial</h2>
    <p className="page-subtitle">El área legal gestiona la recuperación. Los cobros ordinarios están bloqueados.</p>
    {orden ? <div className="alert alert-warning">
      Hay una orden digital anterior. Debe resolverse antes de registrar una recuperación.
      {orden.estado === "pendiente" && orden.orden && orden.clave &&
        <div className="loan-actions">
          <button type="button" disabled={ocupado} className="btn btn-secondary" onClick={()=>procesar("estado")}>Consultar orden</button>
          <button type="button" disabled={ocupado} className="btn btn-secondary" onClick={()=>procesar("cancelar")}>Cancelar orden</button>
        </div>}
    </div> : autorizado && <form onSubmit={e=>{e.preventDefault(); void procesar("recuperar");}}>
      <h3>Recuperación judicial</h3>
      <div className="final-payment-grid">
        <label className="form-group">Monto recuperado (S/)
          <input className="form-input" required inputMode="decimal" value={importe} disabled={ocupado}
            onChange={e=>{const v=e.target.value.replace(",","."); if(/^\d{0,12}(\.\d{0,2})?$/.test(v)) setImporte(v);}} />
        </label>
        <label className="form-group">Referencia única del documento de pago
          <input className="form-input" required value={referencia} disabled={ocupado}
            minLength={4} maxLength={80} placeholder="LEG-2026-001"
            onChange={e=>{if(/^[a-zA-Z0-9/-]*$/.test(e.target.value)) setReferencia(e.target.value);}} />
        </label>
      </div>
      <button className="btn btn-primary" disabled={ocupado || !(Number(importe)>0) || Number(importe)>deuda || referencia.length<4}>
        Registrar recuperación
      </button>
    </form>}
    {mensaje && <p className="alert alert-warning" role="status">{mensaje}</p>}
  </section>;
}
