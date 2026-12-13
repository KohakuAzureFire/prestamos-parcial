"use client";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { codigo, fechaCorta } from "@/lib/operaciones";
import { formatImporte as money } from "@/lib/presentacion";
import type { Constancia } from "@/components/ConstanciaPDF";
export function generarConstancia(p: Constancia) {
  const d = new jsPDF();
  d.setFontSize(18);
  d.text(
    p.comprobante
      ? p.comprobante.toUpperCase() + " DE PAGO · USO ACADÉMICO"
      : "CONSTANCIA DE PAGO",
    14,
    22,
  );
  autoTable(d, {
    startY: 32,
    theme: "plain",
    body: [
      ["N.º de pago", p.id],
      ["Préstamo", codigo(p.prestamo_id)],
      ["Cliente", p.cliente],
      [p.ruc ? "RUC" : "DNI", p.ruc || p.dni || "—"],
      [
        "Fecha del cobro",
        p.fecha_operacion
          ? fechaCorta(p.fecha_operacion) +
            (p.fecha_simulada ? " (prueba)" : "")
          : new Date(p.created_at).toLocaleString("es-PE", {
              timeZone: "America/Lima",
            }),
      ],
      [
        "Registro real",
        new Date(p.created_at).toLocaleString("es-PE", {
          timeZone: "America/Lima",
        }),
      ],
      ["Agencia de origen", p.agencia_origen],
      ["Agencia de cobro", p.agencia_cobro],
      ["Asesor", p.asesor],
      ["Importe recibido", money(p.importe)],
      ["Medio de pago", p.medio_pago || "Efectivo"],
      [
        "Validación",
        p.verificado_mp
          ? "Mercado Pago"
          : p.comprobante
            ? "Asesor"
            : "Registro interno",
      ],
      ["Referencia", p.referencia_operacion || "—"],
    ],
    styles: { fontSize: 10, cellPadding: 3 },
  });
  autoTable(d, {
    startY:
      (d as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 8,
    head: [["Cuota", "Importe", "Capital", "Interés", "Mora"]],
    body: p.cuotas.map((c) => [
      c.numero,
      money(c.importe),
      money(c.capital),
      money(c.interes),
      money(c.mora || 0),
    ]),
    headStyles: { fillColor: [16, 41, 72] },
  });
  const y = (d as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY;
  d.setFontSize(9);
  if (y > 252) {
    d.addPage();
  }
  if (p.demostracion_medio) {
    d.setFontSize(9);
    d.text(
      "Medio declarado por el asesor; sin validación bancaria.",
      14,
      y > 252 ? 18 : y + 8,
    );
  }
  d.text(
    "Constancia interna del cobro registrado. No es comprobante tributario.",
    14,
    y > 252 ? 26 : y + 15,
  );
  d.save("pago_" + p.id + ".pdf");
}
