"use client";
import { useEffect, useRef, useState } from "react";

import { maximoMedio, minimoMedio, revisarCaja } from "@/lib/reglasCaja";
import { claveTarjeta, esTarjeta } from "@/lib/canalTarjeta";
import { claveTransferencia, esTransferencia } from "@/lib/canalTransferencia";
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
};
const clavePara = (medio: string) =>
  medio === "tarjeta" ? claveTarjeta()
    : medio === "yape" ? claveDirecta()
    : medio === "transferencia" ? claveTransferencia()
    : crypto.randomUUID();
const nombreMedio: Record<string, string> = {
  tarjeta: "Tarjeta", mp: "QR", yape: "Yape", transferencia: "Transferencia", efectivo: "Efectivo",
};
const nueva = (): Linea => ({
  clave: crypto.randomUUID(),
  medio: "efectivo",
  importe: "",
});
const cent = (v: string | number) => Math.round((Number(v) || 0) * 100);

export default function AbonoPrestamo({
  prestamo,
  cotizacion,
  pendiente,
  conciliado,
  fecha: inicial,
  judicial,
  correoActivo,
  orden,
  simulado,
}: {
  prestamo: string;
  cotizacion: string;
  pendiente: number;
  conciliado: boolean;
  fecha: string;
  judicial: boolean;
  correoActivo: boolean;
  orden: Orden | null;
  simulado: boolean;
}) {
  const [autorizar, setAutorizar] = useState(false);
  const [prueba, setPrueba] = useState(false);
  const [lineas, setLineas] = useState(() => [nueva()]);
  const [actual, setActual] = useState(orden);
  const [grupo,setGrupo] = useState(() => orden?.grupo || crypto.randomUUID());
  const [saldo, setSaldo] = useState(cent(pendiente));
  const [firma, setFirma] = useState(cotizacion);
  const [primero, setPrimero] = useState("");
  const [recibo, setRecibo] = useState("");
  const [digitalConfirmado, setDigitalConfirmado] = useState(false);
  const [entrega, setEntrega] = useState("");
  const [email, setEmail] = useState("");
  const [aviso, setAviso] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [error, setError] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [busy, setBusy] = useState(false);
  const bloqueo = useRef(false);
  const directo = lineas[0].medio === "yape";
  const tarjeta = esTarjeta(actual?.clave || lineas[0].clave);
  const transferencia = esTransferencia(actual?.clave || lineas[0].clave);
  const digital = lineas[0].medio !== "efectivo" || !!actual;
  const requiereCorreo = digitalConfirmado || !!actual ||
    lineas.some(l => l.medio !== "efectivo");
  const correoValido = email.trim()
    ? /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(email.trim())
    : !requiereCorreo;
  const total = lineas.reduce((s, l) => s + cent(l.importe), 0);
  const [fecha, setFecha] = useState(inicial);
  const [bloqueado, setBloqueado] = useState(judicial);
  const importeActual = cent(lineas[0].importe);
  const problema = revisarCaja(saldo, lineas);
  const valido = problema === null;
  useBorradorGuard(!busy && (!actual || lineas.length > 1) && lineas.some((l) => !!l.importe));
  function cambiar(filas: Linea[]) {
    setLineas(filas);
    setConfirmado(false);
    setError("");
  }
  function editar(i: number, datos: Partial<Linea>) {
    cambiar(lineas.map((l, j) => (i === j ? { ...l, ...datos } : l)));
  }
  async function cerrar(id: string) {
    setError("");
    try {
      const {data,error} = await (await clienteAcciones()).rpc("cerrar_atencion", { p_pago: id });
      if(error || !data?.folio) throw Error(error?.message || "Revisa la atención en el historial.");
      setRecibo(data.id);
      setPrimero("");
      setGrupo(crypto.randomUUID());
      cambiar([nueva()]);
      setDigitalConfirmado(false);
      setEmail("");
      setEntrega("");
      setAviso("");
      if(correoActivo && email.trim()){
        try {
          const r=await fetch("/api/comprobante",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({pago:data.id,correo:email.trim()})
          });
          if(!r.ok) throw Error();
          setEntrega("Correo aceptado para envío.");
        } catch {
          setEntrega("No se confirmó el envío del correo. Descarga el PDF desde el comprobante.");
        }
      }
    } catch(e) {
      setError("Pago registrado. "+(e instanceof Error ? e.message : "Revisa el historial para cerrar la atención."));
    }
  }
  async function terminar() {
    if (email.trim() && !correoValido) {
      setError("Revisa el correo del pagador antes de cerrar.");
      return;
    }
    if(!primero || actual || bloqueo.current || !confirm("¿Cerrar con lo ya cobrado y descartar las filas pendientes?")) return;
    bloqueo.current=true;
    setBusy(true);
    try { await cerrar(primero); } finally { bloqueo.current=false; setBusy(false); }
  }
  async function finalizar(ids: string[]) {
    const id=primero || ids[0];
    setPrimero(id);
    setRecibo("");
    setActual(null);
    cambiar(lineas.length > 1 ? lineas.slice(1) : [nueva()]);
    if (digital) setDigitalConfirmado(true);
    setSaldo(0);
    if(lineas.length === 1) await cerrar(id);
    const { data } = await (
      await clienteAcciones()
    ).rpc("final_detalle_web", { p_id: prestamo });
    if (!data) {
      setError("Pago registrado. Actualiza el préstamo para ver el saldo.");
      return;
    }
    setSaldo(cent(data.resumen.deuda_pendiente));
    setFirma(data.cotizacion);
    setFecha(data.resumen.fecha_cotizacion);
    setBloqueado(!!data.cliente_judicial);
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
          accion === "estado" || accion === "cancelar" || accion === "liberar"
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
        editar(0, { clave: clavePara(l.medio) });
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
      editar(0, { clave: clavePara(l.medio) });
      const info: Orden["diagnostico"] = data.diagnostico;
      setAviso(
        info
          ? [
              "Orden: " + info.orden,
              ...info.intentos.map((t, i) => "Operación " + (i + 1) + ": " + t),
              "Esta orden no generó un abono.",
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
        if (!confirmado || lineas[0].medio !== "efectivo")
          throw Error("Solo el efectivo admite confirmación manual.");
        const { data, error } = await (
          await clienteAcciones()
        ).rpc("caja", {
          p_prestamo: prestamo,
          p_grupo: grupo,
          p_cotizacion: firma,
          p_lineas: [{
            clave: lineas[0].clave,
            medio: "efectivo",
            importe: lineas[0].importe,
          }],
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
              importe: importeActual / 100,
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
    const consultar = () => {
      if (!document.hidden) void ejecutar("estado");
    };
    const id = setInterval(consultar, 6500);
    document.addEventListener("visibilitychange", consultar);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", consultar);
    };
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
          disabled={busy || !!actual || autorizar}
          onClick={() => primero ? void terminar() : window.location.reload()}
        >
          {primero ? "Cerrar con lo cobrado" : "Actualizar deuda"}
        </button>
      </div>
      {bloqueado && (
        <p className="alert alert-warning">
          Cliente con deuda judicial. No puede obtener otro préstamo hasta cancelarla.
          Cada préstamo mantiene su propio estado.
        </p>
      )}
      {primero && <p className="alert alert-success">
        Abono registrado. Al terminar se emitirá un comprobante por el total confirmado.
      </p>}
      {recibo && <div className="alert alert-success">
        Atención cerrada. <Link prefetch={false} target="_blank" className="text-link"
          href={"/dashboard/pagos/"+recibo}>Ver comprobante ↗</Link> {entrega}
      </div>}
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
      {(actual || autorizar) && lineas.length > 1 && (
        <p className="page-subtitle">
          Por cobrar después de esta operación · {lineas.slice(1).map(l =>
            (nombreMedio[l.medio] || "Efectivo")
            + " " + money(cent(l.importe) / 100)
          ).join(" · ")}
        </p>
      )}
      {autorizar && !actual ? (
        <YapeDirecto
          importe={importeActual / 100}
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
        <div>
          <p>
            Orden en revisión de {money(actual.importe)}. Verifica el movimiento antes de volver a cobrar.
          </p>
          <p className="page-subtitle">
            Si en Mercado Pago figura como rechazada o cancelada y no entró dinero, puedes liberarla.
            El sistema la vuelve a consultar y solo la cierra si Mercado Pago confirma que no hubo cobro.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => {
              if (confirm("¿Consultar Mercado Pago y cerrar esta orden de " + money(actual.importe) +
                " si terminó sin cobro? No registra ningún abono."))
                void ejecutar("liberar");
            }}
          >
            {busy ? "Consultando…" : "Verificar y liberar orden"}
          </button>
        </div>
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
          <h3>{tarjeta ? "Tarjeta de crédito o débito" : transferencia ? "Transferencia por banca en línea" : "Pago mediante QR"} · {money(actual.importe)}</h3>
          {tarjeta && (
            <>
              <a className="btn btn-primary" href={actual.enlace} target="_blank" rel="noopener noreferrer">
                Abrir pago con tarjeta en esta PC ↗
              </a>
              <p>El titular ingresa sus datos en Mercado Pago. También puede escanear el QR y pagar desde su celular.</p>
            </>
          )}
          <QRCodeSVG value={actual.enlace} size={215} marginSize={4} />
          {transferencia && (
            <p>
              El cliente escanea el QR con su celular y elige PagoEfectivo. Luego paga el código CIP
              desde la app o web de su banco (Pago de servicios → PagoEfectivo). Mercado Pago confirma
              el depósito y el abono se registra solo.
            </p>
          )}
          {!tarjeta && (
            <>
              {!transferencia && <p>Escanea con la cámara del celular y elige un medio disponible en Mercado Pago.</p>}
              <a className="btn btn-secondary" href={actual.enlace} target="_blank" rel="noopener noreferrer">
                Abrir Mercado Pago ↗
              </a>
            </>
          )}
          <p className="page-subtitle">
            El abono se registra al confirmar la acreditación. Vuelve a esta pestaña para ver el resultado y continuar la atención.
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
                    "¿Cancelar este cobro de " +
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
              if (prueba || !correoValido || (!actual && !valido)) return;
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
                Puedes combinar o repetir medios. Confirma un abono a la vez, en orden.
                El último abono cierra la atención con un solo comprobante.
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
                      {i === 0 ? "Cobrar ahora" : "Luego · Abono " + (i + 1)}
                      <select
                        className="form-input"
                        value={l.medio}
                        onChange={(e) =>
                          e.target.value === "prueba"
                            ? setPrueba(true)
                            : editar(i, {
                                medio: e.target.value,
                                clave: clavePara(e.target.value),
                              })
                        }
                      >
                        <option value="efectivo">Efectivo</option>
                        <option value="yape" disabled={simulado}>
                          Yape
                          {simulado ? " · requiere fecha real" : ""}
                        </option>
                        {lineas.length === 1 && process.env.NODE_ENV === "development" && (
                          <option value="prueba">
                            Yape directo · Solo pruebas
                          </option>
                        )}
                        <option value="tarjeta" disabled={simulado}>
                          Tarjeta de crédito o débito{simulado ? " · requiere fecha real" : ""}
                        </option>
                        <option value="transferencia" disabled={simulado}>
                          Transferencia · banca en línea{simulado ? " · requiere fecha real" : ""}
                        </option>
                        <option value="mp" disabled={simulado}>
                          Pago mediante QR{simulado ? " · requiere fecha real" : ""}
                        </option>
                      </select>
                    </label>
                    <label className="form-group">
                      Importe (S/) · Mín. {money(minimoMedio(l.medio) / 100).replace("S/ ", "")}
                      {Number.isFinite(maximoMedio(l.medio)) && " · Máx. " + money(maximoMedio(l.medio) / 100).replace("S/ ", "")}
                      {l.medio === "efectivo" ? " · 1 decimal" : " · 2 decimales"}
                      <input
                        required
                        className="form-input"
                        inputMode="decimal"
                        placeholder={(minimoMedio(l.medio) / 100).toFixed(2)}
                        value={l.importe}
                        aria-invalid={problema?.fila === i && !!problema.mensaje}
                        onBlur={() => {
                          if (l.medio === "efectivo" && /\.\d0$/.test(l.importe))
                            editar(i, { importe: l.importe.slice(0, -1) });
                        }}
                        onChange={(e) => {
                          const v = e.target.value.replace(",", ".");
                          if (/^\d{0,10}(\.\d{0,2})?$/.test(v) && v !== ".")
                            editar(i, { importe: v });
                        }}
                      />
                    </label>
                    {problema?.fila === i && problema.mensaje && (
                      <div style={{gridColumn:"1 / -1"}} role="status">
                        <p className="form-error">{problema.mensaje}</p>
                        {problema.sugerencias.map(n => (
                          <button key={n} type="button" className="btn btn-secondary"
                            onClick={() => editar(i, { importe: (n/100).toFixed(l.medio === "efectivo" ? 1 : 2) })}>
                            Usar {money(n/100)}
                          </button>
                        ))}
                      </div>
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
              {!actual && (
                <>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    disabled={lineas.length >= 20}
                    onClick={() => cambiar([...lineas, nueva()])}
                  >
                    + Agregar medio de pago
                  </button>
                  <p className="page-subtitle" style={{ marginBlock: 14 }}>
                    El abono cubre primero la cuota pendiente más antigua. El excedente se aplica a las siguientes en orden.
                  </p>
                </>
              )}
              {(requiereCorreo || correoActivo) && (
                <label className="form-group">
                  Correo electrónico del pagador{!requiereCorreo && " (opcional)"}
                  <input
                    className="form-input"
                    type="email"
                    required={requiereCorreo}
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {email && !correoValido ? (
                    <small className="form-error">Ingresa un correo válido.</small>
                  ) : correoActivo && (
                    <small>El comprobante PDF se enviará a este correo al cerrar la atención.</small>
                  )}
                </label>
              )}
              {!digital && (
                <label className="form-checkbox" style={{ marginBlock: 18 }}>
                  <input
                    type="checkbox"
                    checked={confirmado}
                    onChange={(e) => setConfirmado(e.target.checked)}
                  />
                  Confirmo que recibí {money(importeActual / 100)} en efectivo.
                </label>
              )}
              {!correoActivo && (
                <p className="page-subtitle">PDF disponible al cerrar la atención. Envío por correo sin configurar.</p>
              )}
              {!actual && (
                <p className={total > saldo ? "form-error" : "page-subtitle"}>
                  {total > saldo
                    ? "Supera la deuda pendiente."
                    : "Total por cobrar: " +
                      money(total / 100) +
                      " · Quedaría: " +
                      money((saldo - total) / 100)}
                </p>
              )}
              <div className="loan-actions loan-actions-end">
                <button
                  className="btn btn-primary"
                  disabled={
                    busy || !correoValido || (!actual && !valido) || (!digital && !confirmado)
                  }
                >
                  {busy
                    ? "Procesando…"
                    : directo
                      ? "Continuar con Yape"
                      : tarjeta ? "Continuar con tarjeta"
                      : transferencia ? "Generar QR de transferencia" : digital
                        ? "Generar QR de pago"
                        : "Confirmar cobro"}
                  {!busy && !actual && importeActual > 0 && " · " + money(importeActual / 100)}
                </button>
              </div>
            </fieldset>
          </form>
        )
      )}
    </section>
  );
}
