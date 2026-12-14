"use client";
import { useEffect, useRef, useState } from "react";

import YapeDirecto from "./YapeDirecto";
import { claveDirecta, esDirecto, type DatosYape } from "@/lib/yapeDirecto";
import YapePrueba from "./YapePrueba";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { clienteAcciones } from "@/lib/clienteAcciones";
import { formatImporte as money } from "@/lib/presentacion";
import { fechaCorta } from "@/lib/operaciones";
import { useBorradorGuard } from "@/lib/useBorradorGuard";

type Orden = {
  estado: string;
  importe: number;
  clave: string;
  grupo: string;
  orden?: string;
  enlace?: string;
  pago?: string;
  diagnostico?: { orden: string; intentos: string[] };
};
type Linea = {
  clave: string;
  medio: string;
  importe: string;
  referencia: string;
};
const nueva = (): Linea => ({
  clave: crypto.randomUUID(),
  medio: "efectivo",
  importe: "",
  referencia: "",
});
const cent = (v: string | number) => Math.round(Number(v) * 100);

export default function AbonoPrestamo({
  prestamo,
  cotizacion,
  pendiente,
  conciliado,
  fecha,
  orden,
  simulado,
}: {
  prestamo: string;
  cotizacion: string;
  pendiente: number;
  conciliado: boolean;
  fecha: string;
  orden: Orden | null;
  simulado: boolean;
}) {
  const [autorizar, setAutorizar] = useState(false);
  const [prueba, setPrueba] = useState(false);
  const [lineas, setLineas] = useState(() => [nueva()]);
  const [actual, setActual] = useState(orden);
  const [grupo] = useState(() => orden?.grupo || crypto.randomUUID());
  const [saldo, setSaldo] = useState(cent(pendiente));
  const [firma, setFirma] = useState(cotizacion);
  const [recibos, setRecibos] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [aviso, setAviso] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [error, setError] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [busy, setBusy] = useState(false);
  const bloqueo = useRef(false);
  const directo = lineas[0].medio === "yape";
  const digital = directo || lineas[0].medio === "mp" || !!actual;
  const total = lineas.reduce((s, l) => s + cent(l.importe), 0);
  const valido =
    lineas.every(
      (l) =>
        /^\d{1,10}(\.\d{1,2})?$/.test(l.importe) &&
        cent(l.importe) > 0 &&
        (l.medio !== "transferencia" ||
          /^[A-Za-z0-9/-]{4,80}$/.test(l.referencia)),
    ) && total <= saldo;
  useBorradorGuard(!busy && !actual && lineas.some((l) => !!l.importe));
  function cambiar(filas: Linea[]) {
    setLineas(filas);
    setConfirmado(false);
    setError("");
  }
  function editar(i: number, datos: Partial<Linea>) {
    cambiar(lineas.map((l, j) => (i === j ? { ...l, ...datos } : l)));
  }
  async function finalizar(ids: string[]) {
    setRecibos((prev) => Array.from(new Set([...prev, ...ids])));
    setActual(null);
    cambiar([nueva()]);
    setEmail("");
    setSaldo(0);
    const { data } = await (
      await clienteAcciones()
    ).rpc("final_detalle_web", { p_id: prestamo });
    if (!data) {
      setError("Pago registrado. Actualiza el préstamo para ver el saldo.");
      return;
    }
    setSaldo(cent(data.resumen.deuda_pendiente));
    setFirma(data.cotizacion);
  }
  async function mp(accion: string, datos?: DatosYape) {
    const l = lineas[0];
    const res = await fetch("/api/mercadopago", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accion,
        ...datos,
        prestamo,
        grupo,
        clave: actual?.clave || l.clave,
        importe: actual?.importe || l.importe,
        email:
          accion === "estado" || accion === "cancelar"
            ? undefined
            : email.trim(),
        cotizacion: firma,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (accion === "yape" && res.status === 409) {
        setAutorizar(false);
        editar(0, { clave: claveDirecta() });
        setError(data.error);
        return;
      }
      if (accion === "crear" && res.status === 409 && !actual)
        editar(0, { clave: crypto.randomUUID() });
      throw Error(data.error);
    }
    if (accion === "disponibilidad") {
      if (data?.disponible !== true)
        throw Error("No se pudo confirmar la disponibilidad de Yape.");
      setAutorizar(true);
      return;
    }
    if (accion === "yape" && !data)
      throw Error("Consulta el estado antes de repetir el pago.");
    if (accion === "estado" && !data && esDirecto(actual?.clave)) {
      setError(
        "Sin reserva confirmada. Actualiza la deuda y revisa los movimientos antes de reintentar.",
      );
      return;
    }
    setAutorizar(false);
    setError("");
    if (data?.pago) {
      await finalizar([data.pago]).catch(() =>
        setError("Pago registrado. Actualiza el préstamo para ver el saldo."),
      );
      return;
    }
    if (data?.estado === "cancelada") {
      setActual(null);
      cambiar([nueva()]);
      setEmail("");
      const info: Orden["diagnostico"] = data.diagnostico;
      setAviso(
        info
          ? [
              "Orden: " + info.orden,
              ...info.intentos.map((t, i) => "Operación " + (i + 1) + ": " + t),
              "No se registró ningún abono.",
            ].join(". ")
          : "Orden cerrada sin abono registrado.",
      );
      return;
    }
    if (data) setActual(data);
  }
  async function ejecutar(accion: string, datos?: DatosYape) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    setBusy(true);
    if (accion !== "estado") {
      setError("");
      setAviso("");
    }
    setCancelando(accion === "cancelar");
    try {
      if (accion !== "manual") await mp(accion, datos);
      else {
        const { data, error } = await (
          await clienteAcciones()
        ).rpc("caja", {
          p_prestamo: prestamo,
          p_grupo: grupo,
          p_cotizacion: firma,
          p_lineas: lineas.map((l) => ({
            ...l,
            referencia: l.referencia || null,
          })),
        });
        if (error) throw Error(error.message);
        await finalizar(data);
      }
    } catch (e) {
      if (accion === "yape") {
        setAutorizar(false);
        setActual(
          (prev) =>
            prev || {
              estado: "pendiente",
              clave: lineas[0].clave,
              grupo,
              importe: total / 100,
            },
        );
        setError(
          "No se recibió confirmación. Consulta el estado antes de volver a cobrar.",
        );
        return;
      }
      setError(
        e instanceof Error
          ? e.message
          : "Verifica el historial antes de reintentar.",
      );
    } finally {
      setCancelando(false);
      bloqueo.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (
      !actual ||
      (!actual.enlace && !esDirecto(actual.clave)) ||
      actual.estado !== "pendiente"
    )
      return;
    const id = setInterval(() => {
      if (!document.hidden) void ejecutar("estado");
    }, 6500);
    return () => clearInterval(id);
    // Solo cambia la operación observada al recibir otra orden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual?.clave, actual?.estado, actual?.enlace]);
  if (!conciliado)
    return (
      <p className="alert alert-warning">
        Este historial requiere conciliación.
      </p>
    );
  return (
    <section className="card" id="registrar-abono">
      <div className="section-heading">
        <div>
          <h2>Registrar pago</h2>
          <p className="page-subtitle">
            {fechaCorta(fecha)} · Saldo del préstamo: {money(saldo / 100)}
          </p>
        </div>
        <button
          className="btn btn-secondary"
          disabled={busy}
          onClick={() => window.location.reload()}
        >
          {recibos.length ? "Finalizar atención" : "Actualizar deuda"}
        </button>
      </div>
      {!!recibos.length && (
        <div className="alert alert-success">
          Pagos registrados.{" "}
          {recibos.map((id, i) => (
            <Link
              prefetch={false}
              key={id}
              target="_blank"
              className="text-link"
              href={"/dashboard/pagos/" + id}
            >
              Comprobante {i + 1} ↗　
            </Link>
          ))}
        </div>
      )}
      {aviso && (
        <p role="status" className="alert alert-warning">
          {aviso}
        </p>
      )}
      {error && (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      )}
      {autorizar && !actual ? (
        <YapeDirecto
          importe={total / 100}
          volver={() => setAutorizar(false)}
          enviar={(datos) => ejecutar("yape", datos)}
        />
      ) : prueba && !actual ? (
        <YapePrueba
          prestamo={prestamo}
          saldo={saldo}
          volver={() => setPrueba(false)}
        />
      ) : actual?.estado === "ocupada" ? (
        <p>Otro asesor tiene una orden en curso.</p>
      ) : actual?.estado === "revisar" ? (
        <p>
          Orden en revisión. Verifica el movimiento antes de volver a cobrar.
        </p>
      ) : actual && esDirecto(actual.clave) ? (
        <div style={{ overflowWrap: "anywhere" }}>
          <h3>Yape directo · {money(actual.importe)}</h3>
          <p role="status">
            {actual.diagnostico?.orden ||
              "Esperando confirmación de Mercado Pago…"}{" "}
            No repitas el pago.
          </p>
          <p className="page-subtitle">
            Referencia: {actual.orden || actual.clave}
          </p>
          <button
            type="button"
            disabled={busy}
            className="btn btn-secondary"
            onClick={() => void ejecutar("estado")}
          >
            Consultar pago
          </button>
        </div>
      ) : actual?.enlace ? (
        <div
          style={{
            display: "grid",
            justifyItems: "center",
            gap: 10,
            textAlign: "center",
          }}
        >
          <h3>Mercado Pago · {money(actual.importe)}</h3>
          <QRCodeSVG value={actual.enlace} size={215} marginSize={4} />
          <p>
            Abre el QR con la cámara del celular. Elige Yape si aparece en el
            checkout.
          </p>
          <p role="status">
            {cancelando
              ? "Verificando cancelación…"
              : actual.diagnostico
                ? "Orden: " + actual.diagnostico.orden
                : "Esperando confirmación de Mercado Pago…"}
          </p>
          {actual.diagnostico && (
            <div>
              {actual.diagnostico.intentos.length ? (
                actual.diagnostico.intentos.map((texto, i) => (
                  <p key={i}>
                    Operación {i + 1}: {texto}
                  </p>
                ))
              ) : (
                <p>Mercado Pago aún no informa intentos de pago.</p>
              )}
              <small>
                Sin abono confirmado. Si hubo un débito, no vuelvas a cobrar.
              </small>
            </div>
          )}
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            <button
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => void ejecutar("estado")}
            >
              Consultar pago
            </button>
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "¿Cancelar este QR de " +
                      money(actual.importe) +
                      "? Si el pago ya se acreditó, se registrará el abono.",
                  )
                )
                  void ejecutar("cancelar");
              }}
            >
              Cancelar cobro
            </button>
          </div>
        </div>
      ) : (
        saldo > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (prueba) return;
              if (directo && !actual) {
                if (valido && !simulado) void ejecutar("disponibilidad");
              } else if (digital || (valido && confirmado))
                void ejecutar(digital ? "crear" : "manual");
            }}
          >
            <fieldset
              disabled={busy}
              style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
            >
              <p className="page-subtitle">
                Cada abono genera un comprobante y se aplica primero a la cuota
                más antigua. Puedes combinar medios y registrar cada pago digital
                por separado.
              </p>
              {actual ? (
                <p>
                  Recuperar orden de {money(actual.importe)} con el mismo correo
                  del cliente.
                </p>
              ) : (
                lineas.map((l, i) => (
                  <div
                    className="final-payment-grid"
                    key={l.clave}
                    style={{ marginBlock: 18 }}
                  >
                    <label className="form-group">
                      Medio de pago
                      <select
                        className="form-input"
                        value={l.medio}
                        onChange={(e) =>
                          e.target.value === "prueba"
                            ? setPrueba(true)
                            : editar(i, {
                                medio: e.target.value,
                                referencia: "",
                                clave:
                                  e.target.value === "yape"
                                    ? claveDirecta()
                                    : crypto.randomUUID(),
                              })
                        }
                      >
                        <option value="efectivo">Efectivo</option>
                        {lineas.length === 1 && (
                          <>
                            <option value="yape" disabled={simulado}>
                              Yape
                              {simulado ? " · requiere fecha real" : ""}
                            </option>
                            {process.env.NODE_ENV === "development" && (
                              <option value="prueba">
                                Yape directo · Solo pruebas
                              </option>
                            )}
                          </>
                        )}
                        <option value="transferencia">
                          Transferencia bancaria
                        </option>
                        {lineas.length === 1 && (
                          <option value="mp" disabled={simulado}>
                            Mercado Pago (QR)
                            {simulado ? " · requiere fecha real" : ""}
                          </option>
                        )}
                      </select>
                    </label>
                    <label className="form-group">
                      Importe (S/)
                      <input
                        required
                        className="form-input"
                        inputMode="decimal"
                        value={l.importe}
                        onChange={(e) => {
                          const v = e.target.value.replace(",", ".");
                          if (/^\d{0,10}(\.\d{0,2})?$/.test(v))
                            editar(i, { importe: v });
                        }}
                      />
                    </label>
                    {l.medio === "transferencia" && (
                      <label className="form-group">
                        Banco y operación (ej. BCP-1234)
                        <input
                          className="form-input"
                          required
                          maxLength={80}
                          pattern="[A-Za-z0-9\/\-]{4,80}"
                          value={l.referencia}
                          onChange={(e) =>
                            editar(i, {
                              referencia: e.target.value.trim().toUpperCase(),
                            })
                          }
                        />
                      </label>
                    )}
                    {lineas.length > 1 && (
                      <button
                        type="button"
                        className="identity-correction"
                        onClick={() =>
                          cambiar(lineas.filter((_, j) => j !== i))
                        }
                      >
                        Quitar operación
                      </button>
                    )}
                  </div>
                ))
              )}
              {digital ? (
                <label className="form-group">
                  Correo del pagador
                  <input
                    className="form-input"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              ) : (
                <>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    disabled={lineas.length >= 20}
                    onClick={() => cambiar([...lineas, nueva()])}
                  >
                    + Agregar operación
                  </button>
                  <label className="form-checkbox" style={{ marginBlock: 18 }}>
                    <input
                      type="checkbox"
                      checked={confirmado}
                      onChange={(e) => setConfirmado(e.target.checked)}
                    />
                    Confirmo el efectivo recibido y las transferencias
                    comprobadas en la cuenta de destino.
                  </label>
                </>
              )}
              {!actual && (
                <p className={total > saldo ? "form-error" : "page-subtitle"}>
                  {total > saldo
                    ? "Supera la deuda pendiente."
                    : "Total: " +
                      money(total / 100) +
                      " · Quedaría: " +
                      money((saldo - total) / 100)}
                </p>
              )}
              <div className="loan-actions loan-actions-end">
                <button
                  className="btn btn-primary"
                  disabled={
                    busy || (!actual && !valido) || (!digital && !confirmado)
                  }
                >
                  {busy
                    ? "Procesando…"
                    : directo
                      ? "Continuar con Yape"
                      : digital
                        ? "Generar QR de pago"
                        : "Confirmar cobro"}
                </button>
              </div>
            </fieldset>
          </form>
        )
      )}
    </section>
  );
}
