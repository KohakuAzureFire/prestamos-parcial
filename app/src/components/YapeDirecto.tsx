"use client";

import Script from "next/script";
import { useRef, useState } from "react";
import { formatImporte } from "@/lib/presentacion";
import { datosValidos, type DatosYape } from "@/lib/yapeDirecto";

type SDK = new (
  key: string,
  options: { locale: string },
) => {
  yape(datos: { phoneNumber: string; otp: string }): {
    create(): Promise<{ id: string }>;
  };
};
const sdk = () => (window as Window & { MercadoPago?: SDK }).MercadoPago;
const publica = process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY;

export default function YapeDirecto({
  importe,
  enviar,
  volver,
}: {
  importe: number;
  enviar: (datos: DatosYape) => Promise<void>;
  volver: () => void;
}) {
  const [listo, cargar] = useState(false);
  const [error, avisar] = useState("");
  const [busy, esperar] = useState(false);
  const bloqueo = useRef(false);
  async function pagar(form: HTMLFormElement) {
    if (bloqueo.current) return;
    const MP = sdk();
    if (!MP || !publica) return avisar("Mercado Pago no está disponible.");
    const phoneNumber = (form.elements.namedItem("celular") as HTMLInputElement)
      .value;
    const campo = form.elements.namedItem("codigo") as HTMLInputElement;
    const otp = campo.value;
    campo.value = "";
    bloqueo.current = true;
    esperar(true);
    avisar("");
    try {
      const mp = new MP(publica, { locale: "es-PE" });
      const { id } = await mp.yape({ phoneNumber, otp }).create();
      if (!datosValidos(phoneNumber, id)) throw Error();
      await enviar({ celular: phoneNumber, token: id });
    } catch {
      avisar(
        "No se pudo validar el código con Yape. Revisa el celular y genera un código nuevo.",
      );
    } finally {
      bloqueo.current = false;
      esperar(false);
    }
  }
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        void pagar(e.currentTarget);
      }}
    >
      <Script
        src="https://sdk.mercadopago.com/js/v2"
        strategy="afterInteractive"
        onReady={() => cargar(!!sdk())}
        onError={() =>
          avisar("No se pudo cargar Mercado Pago. Revisa la conexión.")
        }
      />
      <h3>Yape directo · {formatImporte(importe)}</h3>
      <p className="alert alert-warning">
        Pago real. El titular debe ingresar personalmente el código de
        aprobación de Yape. Nunca uses tu clave de acceso.
      </p>
      <fieldset
        disabled={busy}
        style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
      >
        <div className="final-payment-grid" style={{ marginBlock: 18 }}>
          <label className="form-group">
            Celular de Yape
            <input
              required
              className="form-input"
              name="celular"
              type="tel"
              inputMode="numeric"
              maxLength={9}
              pattern="9[0-9]{8}"
              placeholder="9 dígitos"
            />
          </label>
          <label className="form-group">
            Código de aprobación
            <input
              required
              className="form-input"
              name="codigo"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="6 dígitos"
            />
          </label>
        </div>
        {(!publica || error) && (
          <p className="alert alert-error" role="alert">
            {!publica ? "Falta la clave pública de Mercado Pago." : error}
          </p>
        )}
        <div className="loan-actions loan-actions-end">
          <button type="button" className="btn btn-secondary" onClick={volver}>
            Volver
          </button>
          <button
            className="btn btn-primary"
            disabled={!publica || !listo || busy}
          >
            {busy
              ? "Procesando…"
              : !listo
                ? "Cargando Mercado Pago…"
                : "Pagar " + formatImporte(importe) + " con Yape"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
