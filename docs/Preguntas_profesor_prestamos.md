# Confirmaciones para el profesor — Sistema de préstamos

Actualizado: 13 de diciembre de 2026 (hora de Perú).

Las dudas ya resueltas se retiraron. Las condiciones completas están en `Condiciones_aclaradas_profesor_prestamos.md`. Se trabaja ahora en los puntos 1, 2 y 3; la integración de pagos del punto 4 queda para el trabajo final.

## 1. Conformidad con el redondeo del acumulado — punto 3

**Criterio que vamos a usar:** conservar precisión decimal interna durante la acumulación de mora y redondear a dos decimales al determinar el importe a cobrar, sin redondear cada cargo diario. Los pagos registrados se liquidan en céntimos y no dejan fracciones invisibles al cancelar.

**Para aclarar con el profesor:** «Profesor, estamos calculando la mora con precisión interna y redondeando a dos decimales al obtener el importe a cobrar, en lugar de redondear cada día. ¿Está de acuerdo con ese criterio?».

**Ejemplo:** S/ 100,50 durante dos días al 1 % compuesto da S/ 102,52005: se cobran S/ 102,52. Redondear cada día produciría S/ 102,53.

El profesor no precisó esta elección; es una decisión del proyecto pendiente de conformidad.

## 2. Conformidad con la fecha efectiva del pago — punto 4, aplazado

**Criterio que vamos a usar al implementar pagos reales:** calcular mora con la fecha efectiva del pago verificado por el banco/proveedor y guardar por separado la fecha y hora de registro o recepción de la confirmación.

**Para aclarar con el profesor:** «Si un pago se confirma como realizado el día 10 y el sistema o el asesor lo registra el 12, usaremos el día 10 para el cálculo de mora, incluyéndolo, y conservaremos el registro del día 12 como auditoría. ¿Está de acuerdo? Para transferencias diferidas o feriados, ¿tomamos la fecha de recepción efectiva en la cuenta de destino certificada por el proveedor?».

Una captura o una fecha declarada no bastan como verificación automática. El alcance del trabajo final requiere dinero real de montos pequeños; no una simulación. Esta pregunta no autoriza a implementar todavía el punto 4.

## 3. Elección de la cuota que recibe el abono — punto 3

**Pregunta:** si hay varias cuotas vencidas de un mismo préstamo, ¿el abono debe aplicarse obligatoriamente a la más antigua o el cliente puede elegir una cuota posterior para detener la generación de nueva mora de esa cuota, dejando pendiente la anterior?

**Ejemplo:** enero y febrero están vencidos y cada uno tiene un saldo total de S/ 100, incluida su mora pendiente. El cliente abona S/ 90 y pide aplicarlos a febrero. ¿Se permite dejar enero con S/ 100 y febrero con S/ 10, suspendiendo solo la nueva mora de febrero? ¿O los S/ 90 deben cubrir enero, que quedaría con S/ 10, mientras febrero conserva sus S/ 100 y sigue generando mora?

## 4. Elección del préstamo cuando un cliente tiene dos deudas vencidas — punto 3

**Pregunta:** Si un cliente tiene dos préstamos con cuotas vencidas, ¿puede elegir a cuál abonar o debe pagar primero la cuota vencida más antigua entre ambos préstamos?

**Ejemplo:** El préstamo A tiene una cuota vencida el 10 de enero y el préstamo B, una vencida el 10 de febrero. Cada cuota tiene un saldo de S/ 100 y ambas generan mora. El cliente quiere abonar S/ 90 al préstamo B. ¿Puede el asesor aplicar el abono a B y suspender solo la mora de esa cuota, mientras A sigue acumulándola? ¿O debe aplicar los S/ 90 a A por tener el vencimiento más antiguo?

## Temas cerrados que no se repiten

- Judicial según la cuota pendiente más antigua: doce períodos de 30 días = 360 días; puede liquidarse con mora el día 360, y si persiste saldo pasa el 361. Abonos parciales no reinician el plazo; cancelar la más antigua antes del pase traslada la referencia a la siguiente pendiente. Es el criterio adoptado con el estudiante.
- El pase congela nueva mora de todo el préstamo; conserva deuda y consulta por búsqueda.
- Mora del 1 % diario compuesto, incluida mora acumulada; empieza al día siguiente e incluye día del pago.
- Cualquier abono positivo suspende solo la cuota alcanzada y conserva su estado moroso si queda saldo.
- Reanudación al día siguiente del siguiente vencimiento del ciclo; tras la última cuota se prolonga el ciclo de 30 días solo para delimitar la pausa.
- Mora anterior no pagada se incluye al reanudarse; las demás cuotas conservan sus cálculos independientes.
- Cuotas pagadas se ocultan del inicio y quedan consultables. Búsqueda no judicial hasta la fecha activa; judicial incluye futuras; detalle conserva cronograma completo.
- Adelantos no cambian fechas ni importes contractuales.