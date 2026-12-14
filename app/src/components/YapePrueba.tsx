"use client";
import { saldoCobrable } from "@/lib/reglasCaja";
import { useRef, useState } from "react";
import { formatImporte as money } from "@/lib/presentacion";

type Resultado = { mensaje: string; aprobada: boolean; id?: string };

export default function YapePrueba({
  prestamo,
  saldo,
  volver,
}: {
  prestamo: string;
  saldo: number;
  volver: () => void;
}) {
  const [importe, monto] = useState("");
  const [celular, elegir] = useState("111111111");
  const [resultado, mostrar] = useState<Resultado>();
  const [busy, esperar] = useState(false);
  const bloqueo = useRef(false);
  const centimos = Math.round(Number(importe) * 100);
  const valido = centimos >= 100 && saldoCobrable(saldo - centimos);
  async function enviar() {
    if (bloqueo.current || !valido) return;
    bloqueo.current = true;
    esperar(true);
    mostrar(undefined);
    try {
      const res = await fetch("/api/mercadopago/yape-prueba", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prestamo,
          importe: (centimos / 100).toFixed(2),
          celular,
          clave: crypto.randomUUID(),
        }),
      });
      const datos = await res.json();
      mostrar(res.ok ? datos : { aprobada: false, mensaje: datos.error });
    } catch {
      mostrar({
        aprobada: false,
        mensaje: "No se pudo consultar el resultado de prueba.",
      });
    } finally {
      bloqueo.current = false;
      esperar(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
    >
      <p className="alert alert-info">
        Yape directo · Solo pruebas. No se mueve dinero ni se modifica la deuda.
      </p>
      <fieldset
        disabled={busy}
        style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
      >
        <div className="final-payment-grid" style={{ marginBlock: 18 }}>
          <label className="form-group">
            Importe (S/) · Mín. 1,00
            <input
              className="form-input"
              inputMode="decimal"
              required
              placeholder="0,00"
              value={importe}
              onChange={(e) => {
                const v = e.target.value.replace(",", ".");
                if (/^\d{0,10}(\.\d{0,2})?$/.test(v)) {
                  monto(v);
                  mostrar(undefined);
                }
              }}
            />
          </label>
          <label className="form-group">
            Celular de prueba
            <select
              className="form-input"
              value={celular}
              onChange={(e) => {
                elegir(e.target.value);
                mostrar(undefined);
              }}
            >
              <option value="111111111">111111111 · Aprobación</option>
              <option value="111111113">111111113 · Sin fondos</option>
              <option value="111111114">111111114 · Error de proceso</option>
              <option value="111111116">111111116 · Límite de intentos</option>
            </select>
          </label>
          <label className="form-group">
            Código de prueba
            <input className="form-input" readOnly value="123456" />
          </label>
        </div>
        {importe && !valido && centimos <= saldo && (
          <p className="form-error">Revisa el mínimo de S/ 1,00 y el saldo que quedaría.</p>
        )}
        {centimos > saldo && (
          <p className="form-error">Supera la deuda pendiente.</p>
        )}
        {resultado && (
          <div
            role="status"
            style={{ overflowWrap: "anywhere" }}
            className={
              resultado.aprobada ? "alert alert-success" : "alert alert-warning"
            }
          >
            {resultado.mensaje}
            {resultado.aprobada && (
              <p>Saldo simulado: {money((saldo - centimos) / 100)}</p>
            )}
            {resultado.id && <small>Orden de prueba: {resultado.id}</small>}
          </div>
        )}
        <div className="loan-actions loan-actions-end">
          <button type="button" className="btn btn-secondary" onClick={volver}>
            Volver a caja
          </button>
          <button className="btn btn-primary" disabled={!valido || busy}>
            {busy ? "Verificando…" : "Probar pago con Yape"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
