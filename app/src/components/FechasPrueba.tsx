"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clienteAcciones } from "@/lib/clienteAcciones";
import { fechaCorta } from "@/lib/operaciones";
import type { RelojPruebas } from "@/lib/examenFinal";

export default function FechasPrueba({ reloj }: { reloj: RelojPruebas }) {
  const router = useRouter();
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const cerrar = (e: PointerEvent) => {
      if (panel.current && !panel.current.contains(e.target as Node))
        panel.current.open = false;
    };
    document.addEventListener("pointerdown", cerrar);
    return () => document.removeEventListener("pointerdown", cerrar);
  }, []);
  const [fecha, setFecha] = useState(reloj.fecha);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enviando = useRef(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const [confirmacion, setConfirmacion] = useState("");
  const [resultado, setResultado] = useState("");
  async function limpiar() {
    if (enviando.current || confirmacion !== "LIMPIAR") return;
    if (document.body.dataset.borrador === "true") {
      setError("Termina o descarta el formulario antes de limpiar.");
      return;
    }
    enviando.current = true;
    setBusy(true);
    setError("");
    setResultado("");
    try {
      const { data, error } = await (
        await clienteAcciones()
      ).rpc("final_limpiar_pruebas", {
        p_confirmacion: confirmacion,
        p_revision: reloj.revision,
      });
      if (error) throw error;
      dialogo.current?.close();
      setConfirmacion("");
      const n = data.eliminados.prestamos;
      setResultado(
        n === 0
          ? "No hay préstamos que se puedan eliminar."
          : n === 1
            ? "Se eliminó 1 préstamo sin pagos."
            : "Se eliminaron " + n + " préstamos sin pagos.",
      );
      router.replace("/dashboard/prestamos");
      router.refresh();
    } catch (e) {
      setError((e as Error).message || "No se pudieron limpiar los datos.");
    } finally {
      enviando.current = false;
      setBusy(false);
    }
  }
  async function cambiar(nueva: string | null) {
    if (enviando.current) return;
    if (document.body.dataset.borrador === "true") {
      setError("Termina o descarta el formulario antes de cambiar la fecha.");
      return;
    }
    if (
      !confirm(
        nueva
          ? "Usar " +
              fechaCorta(nueva) +
              " como fecha de pruebas para las cinco sucursales?"
          : "Volver a la fecha real para las cinco sucursales?",
      )
    )
      return;
    enviando.current = true;
    setBusy(true);
    setError("");
    try {
      const { error } = await (
        await clienteAcciones()
      ).rpc("final_configurar_fecha", {
        p_fecha: nueva,
        p_revision: reloj.revision,
      });
      if (error) throw error;
      if (panel.current) panel.current.open = false;
      router.refresh();
    } catch (e) {
      setError((e as Error).message || "No se pudo cambiar la fecha.");
    } finally {
      enviando.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="topbar-tests">
      <details
        ref={panel}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.open = false;
        }}
        className={"test-clock" + (reloj.simulado ? " test-clock-active" : "")}
      >
        <summary>
          {reloj.simulado ? "Pruebas: " + fechaCorta(reloj.fecha) : "Pruebas"}
        </summary>
        <div className="test-clock-popover">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void cambiar(fecha);
            }}
            className="test-clock-form"
          >
            <label htmlFor="fecha-simulada">Fecha para las 5 sucursales</label>
            <input
              id="fecha-simulada"
              className="form-input"
              type="date"
              min="2000-01-01"
              max="2100-12-31"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
              disabled={busy}
            />
            <button
              className="btn btn-sm btn-primary"
              disabled={busy || !fecha || fecha === reloj.fecha}
            >
              {busy ? "Aplicando…" : "Aplicar"}
            </button>
            {reloj.simulado && (
              <button
                type="button"
                className="identity-correction"
                disabled={busy}
                onClick={() => void cambiar(null)}
              >
                Volver a hoy · {fechaCorta(reloj.fecha_real)}
              </button>
            )}
          </form>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="cleanup-open"
            disabled={busy}
            onClick={() => {
              if (panel.current) panel.current.open = false;
              setConfirmacion("");
              setError("");
              dialogo.current?.showModal();
            }}
          >
            Limpiar préstamos sin pagos
          </button>
        </div>
      </details>
      <dialog
        ref={dialogo}
        className="cleanup-dialog"
        aria-labelledby="cleanup-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void limpiar();
          }}
        >
          <h2 id="cleanup-title">Eliminar préstamos sin pagos</h2>
          <p>
            Se eliminarán los préstamos sin pagos y sus cuotas en las cinco
            agencias. Esta acción no se puede deshacer.
          </p>
          <p>
            Se conservan todas las fichas, los préstamos con abonos y sus
            comprobantes. Se omiten las órdenes pendientes o en revisión y las
            solicitudes vinculadas.
          </p>
          <label htmlFor="cleanup-confirmation" className="form-label">
            Escribe LIMPIAR para confirmar
          </label>
          <input
            id="cleanup-confirmation"
            className="form-input"
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.target.value)}
            autoComplete="off"
            disabled={busy}
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="action-group">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => {
                setError("");
                dialogo.current?.close();
              }}
            >
              Cancelar
            </button>
            <button
              className="btn btn-danger"
              disabled={busy || confirmacion !== "LIMPIAR"}
            >
              {busy ? "Limpiando…" : "Eliminar préstamos sin pagos"}
            </button>
          </div>
        </form>
      </dialog>
      {resultado && (
        <p className="cleanup-result" role="status">
          {resultado}{" "}
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => setResultado("")}
          >
            ×
          </button>
        </p>
      )}
    </div>
  );
}
