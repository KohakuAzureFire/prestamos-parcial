"use client";
import { useRef, useState } from "react";
export interface Constancia {
  comprobante?: string;
  verificado_mp?: string;
  atencion?: string;
  id: string;
  prestamo_id: string;
  importe: number;
  created_at: string;
  fecha_operacion?: string;
  fecha_simulada?: boolean;
  medio_pago?: string;
  referencia_operacion?: string | null;
  demostracion_medio?: boolean;
  dni: string | null;
  ruc?: string | null;
  cliente: string;
  agencia_origen: string;
  agencia_cobro: string;
  asesor: string;
  cuotas: {
    numero: number;
    importe: number;
    capital: number;
    interes: number;
    mora?: number;
  }[];
}
export default function ConstanciaPDF({ pago }: { pago: Constancia }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const enviando = useRef(false);
  async function descargar() {
    if (enviando.current) return;
    enviando.current = true;
    setBusy(true);
    setError("");
    try {
      const { generarConstancia } = await import("@/lib/constanciaPdf");
      generarConstancia(pago);
    } catch {
      setError("No se pudo generar la constancia. Vuelve a intentarlo.");
    } finally {
      enviando.current = false;
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        className="btn btn-primary"
        disabled={busy}
        aria-busy={busy}
        onClick={() => void descargar()}
      >
        {busy ? "Generando…" : "Descargar PDF"}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
