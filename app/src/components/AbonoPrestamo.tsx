"use client";
import { useEffect, useRef, useState } from "react";

import type { CuotaFinal } from "@/lib/examenFinal";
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
  distribucion?: Record<string, number> | null;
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
  cuotas,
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
  cuotas: CuotaFinal[];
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
  const [destino, setDestino] = useState("");
  const [entrega, setEntrega] = useState("");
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
  const [fecha, setFecha] = useState(inicial);
  const [bloqueado, setBloqueado] = useState(judicial);
  const [cuotasActuales, setCuotasActuales] = useState(cuotas);
  const [partes, setPartes] = useState<Record<string, string> | null>(null);
  const importeActual = cent(lineas[0].importe);
  const vencidas = cuotasActuales.filter(q => q.pendiente > 0 && q.fecha_vencimiento < fecha);
  const elegible = vencidas.length > 1 && importeActual > 0 &&
    total < cent(vencidas[0].pendiente);
  const elegir = elegible && partes !== null;
  const asignado = vencidas.reduce((s, q) => s + cent(partes?.[q.id] || 0), 0);
  const distribucion = elegir
    ? Object.fromEntries(vencidas.filter(q => cent(partes[q.id] || 0) > 0)
        .map(q => [q.id, cent(partes[q.id]) / 100]))
    : undefined;
  const valido = (!elegir || (asignado === importeActual &&
    vencidas.every(q => cent(partes[q.id] || 0) <= cent(q.pendiente)))) &&
    lineas.every(
      (l) =>
        /^\d{1,10}(\.\d{1,2})?$/.test(l.importe) &&
        cent(l.importe) > 0,
    ) && total <= saldo;
  useBorradorGuard(!busy && (!actual || lineas.length > 1) && lineas.some((l) => !!l.importe));
  function cambiar(filas: Linea[]) {
    setLineas(filas);
    setPartes(null);
    if (filas[0].clave !== lineas[0].clave) setEmail("");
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
      setDestino("");
      setEmail("");
      setEntrega("");
      setAviso("");
      if(correoActivo && destino.trim()){
        try {
          const r=await fetch("/api/comprobante",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({pago:data.id,correo:destino.trim()})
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
    setEmail("");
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
    setCuotasActuales(data.resumen.cuotas);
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
          accion === "estado" || accion === "cancelar"
            ? undefined
            : email.trim(),
        cotizacion: firma,
        distribucion: actual ? actual.distribucion ?? undefined : distribucion,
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
      editar(0, { clave: directo ? claveDirecta() : crypto.randomUUID() });
      setEmail("");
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
            distribucion,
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
            (l.medio === "mp" ? "Mercado Pago" : l.medio === "yape" ? "Yape" : "Efectivo")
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
            Escanea el QR con la cámara. Elige tarjeta o, si está disponible,
            un código de pago para usar en la app de tu banco.
          </p>
          <a className="btn btn-secondary" href={actual.enlace} target="_blank" rel="noopener noreferrer">
            Abrir Mercado Pago
          </a>
          <p className="page-subtitle">
            La caja registra el abono automáticamente cuando Mercado Pago confirma
            el dinero. Generar el código aún no descuenta la deuda.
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
              if (prueba || (!actual && !valido)) return;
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
                                clave:
                                  e.target.value === "yape"
                                    ? claveDirecta()
                                    : crypto.randomUUID(),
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
                        <option value="mp" disabled={simulado}>
                          Tarjeta o código · Mercado Pago
                          {simulado ? " · requiere fecha real" : ""}
                        </option>
                        <option value="transferencia" disabled>
                          Transferencia · Banco sin conectar
                        </option>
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
                          if (/^\d{0,10}(\.\d{0,2})?$/.test(v) && v !== ".")
                            editar(i, { importe: v });
                        }}
                      />
                    </label>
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
                    {elegir ? "Distribución del primer abono" : "Se paga primero la cuota más antigua."}
                    {vencidas.length > 1 && !elegir &&
                      " Puedes elegir cuotas si el total es menor a " + money(vencidas[0].pendiente) + "."}
                  </p>
                  {vencidas.length<2 && <p className="page-subtitle">
                    Para repartir el abono necesitas al menos dos cuotas vencidas.
                  </p>}
                    <label className="form-checkbox">
                      <input type="checkbox" disabled={!elegible} checked={elegir} onChange={e => {
                        setConfirmado(false);
                        setPartes(e.target.checked ? {} : null);
                      }} />
                      Elegir cuotas vencidas para este abono de {money(importeActual / 100)}
                    </label>
                  {elegir && (
                    <div style={{ marginBlock: 14 }}>
                      <div className="final-payment-grid">
                        {vencidas.map(q => (
                          <label className="form-group" key={q.id}>
                            Cuota {q.numero_cuota} · {fechaCorta(q.fecha_vencimiento)} · Saldo {money(q.pendiente)}
                            <input className="form-input" inputMode="decimal" placeholder="0.00"
                              value={partes[q.id] ?? ""}
                              onChange={e => {
                                const v = e.target.value.replace(",", ".");
                                if (/^\d{0,10}(\.\d{0,2})?$/.test(v) && v !== ".") {
                                  setConfirmado(false);
                                  setPartes({ ...partes, [q.id]: v });
                                }
                              }} />
                            {cent(partes[q.id] || 0) > cent(q.pendiente) && (
                              <span className="form-error">Supera el saldo de esta cuota.</span>
                            )}
                          </label>
                        ))}
                      </div>
                      <p className={asignado === importeActual ? "page-subtitle" : "form-error"}>
                        Distribuido {money(asignado / 100)} de {money(importeActual / 100)}
                      </p>
                    </div>
                  )}
                </>
              )}
              {digital ? (
                <label className="form-group">
                  Correo del pagador · Mercado Pago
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
                  <label className="form-checkbox" style={{ marginBlock: 18 }}>
                    <input
                      type="checkbox"
                      checked={confirmado}
                      onChange={(e) => setConfirmado(e.target.checked)}
                    />
                    Confirmo que recibí {money(importeActual / 100)} en efectivo.
                  </label>
                </>
              )}
              {correoActivo ? (
                <label className="form-group">
                  Correo para recibir el PDF al cerrar la atención (opcional)
                  <input className="form-input" type="email" value={destino} maxLength={254}
                    onChange={e=>setDestino(e.target.value)} />
                </label>
              ) : (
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
