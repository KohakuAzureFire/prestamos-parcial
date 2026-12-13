# Condiciones aclaradas — Sistema de préstamos

Actualizado: 12 de diciembre de 2026 (hora de Perú).

## Procedencia y alcance

Consolida el enunciado, las aclaraciones del profesor transmitidas por el estudiante y la revisión conversada del audio `Voz 261211_112041.m4a`, más las decisiones de la conversación de hoy. No es una transcripción literal ni una nueva verificación independiente del audio. Las interpretaciones y decisiones del proyecto se identifican expresamente. Las precisiones posteriores sustituyen formulaciones anteriores incompatibles.

**Trabajo actual:** puntos 1, 2 y 3. El punto 4 se conserva como requisito del trabajo final; su integración y sus pruebas reales quedan aplazadas. Este documento distingue requisitos de comportamiento implementado y no acredita un despliegue.

## 1. Cartera, consultas y pase a judicial

### Vista inicial y búsqueda

- Inicio muestra los préstamos de la sucursal del asesor con cuotas del mes calendario activo y las cuotas morosas anteriores. El mes de la vista es calendario; el cronograma usa períodos exactos de 30 días.
- Un préstamo sin cuotas del mes ni atrasos aparece desde el mes de su primer vencimiento, no desde el mes de creación.
- Cada cuota tiene su propia fila y su propio estado. Un mismo préstamo puede mostrar una cuota antigua morosa y otra vigente o que vence esta semana.
- **Aclaración posterior:** las cuotas completamente pagadas se ocultan del inicio, incluidas las del mes activo. Esto sustituye la regla anterior que mantenía visible la cuota mensual pagada. No se borran: siguen en el detalle y en la consulta histórica.
- Los préstamos totalmente pagados, judiciales y de otras sucursales se recuperan mediante búsqueda exacta por DNI, RUC o código; no aparecen en la cartera inicial ordinaria.
- En búsqueda de un préstamo no judicial, las filas de cuotas llegan hasta la fecha activa inclusive. En búsqueda judicial se muestra también lo futuro. Esto sustituye el corte anterior de búsqueda al final del mes. El detalle y la impresión conservan el cronograma completo.
- La consulta de otra sucursal conserva el origen del préstamo y los permisos del asesor.

### Plazo de judicial acordado hoy

- La referencia es el vencimiento original de la cuota más antigua que conserve saldo, incluida su mora. No es la fecha de creación, el último abono ni el final del cronograma.
- **Criterio adoptado con el estudiante:** doce períodos de 30 días equivalen a **360 días de atraso**. No se usan doce meses calendario ni una constante de 365 días. Esta equivalencia es la decisión acordada al precisar el cronograma; no se presenta como una cita literal del profesor.
- Día de vencimiento = día 0. El día `vencimiento + 360 días` es todavía el último día para cancelar completamente esa cuota, incluida la mora. Si termina con saldo pendiente, el préstamo pasa a judicial el día `vencimiento + 361 días`.
- Un abono parcial o la suspensión temporal de nueva mora no cambian el vencimiento ni reinician los 360 días.
- Si se cancela la cuota más antigua antes de producirse el pase, se toma la siguiente pendiente con su propio vencimiento. El plazo no empieza desde cero en la fecha del pago.
- El número de cuotas contratadas no retrasa el pase: también se aplica a préstamos de una cuota o de 50 cuotas.
- Una vez producido el pase, se detiene nueva mora de **todo el préstamo**, incluidas cuotas que venzan después; quedan exigibles los importes del cronograma y la mora acumulada. No se eliminan registros.
- Los pagos posteriores reducen la deuda y no reactivan la mora ni deshacen el corte histórico. Al cancelar toda la deuda, el préstamo queda pagado. El reloj de pruebas permite consultar el estado histórico anterior sin alterar pagos.

**Ejemplo de límite:** cuota vencida el día V. Hasta V + 360 puede liquidarse y evitar que esa cuota cause judicial. En V + 361 se evalúa el saldo al cierre de V + 360. Si queda deuda, judicial empieza en V + 361 y la mora se congela desde ese día. El último día con posible cargo es V + 360.

## 2. Estados y colores por cuota

| Situación | Color | Comportamiento |
|---|---|---|
| Cuota vencida con saldo | Rojo | Sigue morosa aunque un abono suspenda nueva mora. |
| Vence hoy | Amarillo | El vencimiento es el último día para pagar sin nueva mora inicial. |
| Vence esta semana | Verde | Semana calendario actual de lunes a domingo; hoy tiene prioridad amarilla. |
| Vigente fuera de esa semana | Negro | Etiqueta «Vigente». |
| Cuota completamente pagada | Negro | Se consulta en detalle/historial o búsqueda; se oculta del inicio. |

Las etiquetas ovaladas con texto y color son una decisión visual del proyecto. No se atribuyen literalmente al profesor. Un préstamo puede tener varias filas de colores diferentes. Suspender mora no equivale a cancelar la cuota.

## 3. Mora, abonos, suspensión y redondeo

### Base y días

- Mora del **1 % diario con capitalización** sobre el saldo total impago: capital, interés y mora acumulada.
- Empieza al día siguiente del vencimiento e incluye el día del pago. Se consideran días calendario.
- No se limita a 30 días de cobro: sin abonos continúa hasta cancelación o corte judicial.
- Cada cuota es independiente. Una cuota nueva impaga genera su propia mora desde el día siguiente aunque otra esté suspendida.
- Ejemplo: cuota de S/ 300 vencida el día 9; el 10 debe S/ 303 y el 11 S/ 306,03, sin pagos.

### Abonos y reanudación

- Cualquier abono positivo suspende la generación de nueva mora de la cuota que recibe dinero, aunque solo alcance a parte de la mora acumulada. No borra deuda anterior ni el estado rojo si queda saldo vencido.
- El pago se aplica primero a la cuota pendiente más antigua. Si alcanza varias, se distribuye en orden; cada cuota que recibe un abono tiene su tratamiento independiente. Una cuota no alcanzada por el dinero sigue generando mora.
- Distribuir contablemente primero a mora, luego interés y capital es una decisión técnica existente. No se presenta como prioridad contable expresamente indicada por el profesor; el importe abonado se descuenta íntegro del total.
- La suspensión llega hasta el siguiente vencimiento del ciclo de 30 días. La nueva mora se reanuda **al día siguiente**, no el propio vencimiento ni el día 1 del mes calendario.
- Un abono tardío usa el siguiente vencimiento del ciclo que todavía sea futuro respecto del abono; no una fecha ya transcurrida. Varios abonos dentro del mismo ciclo conservan el mismo límite; un abono posterior a la reanudación abre la pausa del ciclo correspondiente.
- **Última cuota o cronograma terminado:** se prolonga el ciclo de vencimientos cada 30 días únicamente para delimitar la suspensión. No se crean cuotas, capital ni intereses contractuales adicionales.
- Al reanudarse, se calcula el 1 % sobre **todo el saldo restante**, incluida la mora anterior no pagada. Una suspensión parcial del mes anterior no elimina esa mora.
- Ejemplo: saldo acumulado S/ 330 menos un abono de S/ 100 = S/ 230. Durante la pausa no crece; al reanudarse, la base es S/ 230, incluida la parte de mora que conserve.
- Los adelantos no recalculan las fechas ni los importes del cronograma confirmado.

### Redondeo adoptado, pendiente de conformidad del profesor

- El profesor no precisó el método. Se adopta conservar precisión decimal interna durante los días de acumulación y redondear a dos decimales al obtener un importe monetario a cobrar. No se redondea el cargo de cada día a céntimos.
- Consultar o mostrar una cifra con dos decimales no altera la base interna del cálculo del día siguiente.
- Al registrar un pago, el importe liquidado y sus conceptos se fijan a céntimos. La cuota cancelada no conserva fracciones invisibles que vuelvan a generar deuda. El tramo siguiente parte del saldo monetario restante e incluye la mora no pagada.
- Ejemplo, sin abonos: S/ 100,50 × 1,01² = S/ 102,52005; importe a cobrar S/ 102,52. El redondeo diario habría dado S/ 102,53.
- Referencia orientativa: BBVA Perú publica para cuentas de ahorro factores con ocho dígitos, intereses con cuatro y liquidación a dos. No prueba una regla uniforme de mora de préstamos ni sustituye la decisión académica. Fuente: https://www.bbva.pe/content/dam/public-web/peru/documents/personas/cuentas/cuenta-digital/Liquidacion-de-Interes-Calculo-de-Tasa-de-Rendimiento-Efectiva-Anual.pdf (actualización enero de 2025).

## 4. Pagos y comprobante — conservado para el trabajo final

**No implementar todavía la integración de este punto.** La autorización de hoy es documentar lo conversado y programar los puntos 1–3.

- Medios requeridos: efectivo, Yape y transferencia, con comprobante al cliente.
- Para el punto 4, permitir combinar al menos dos medios en una atención y emitir boleta o factura por cada operación. La constancia interna actual no sustituye ese requisito.
- El objetivo del trabajo final incluye **movimientos de dinero real**, de montos pequeños, con validación automática de pagos digitales. El estudiante acepta crear cuentas y asumir los costes necesarios; no se ha elegido proveedor ni se ha contratado, creado una cuenta o efectuado un cobro por esta conversación.
- Para confirmar automáticamente un ingreso, el sistema necesita una fuente bancaria o del proveedor de pagos. Una captura, referencia manual o lectura de voucher por sí sola no confirma que llegó el dinero.
- Una confirmación válida debe permitir comprobar operación, importe, moneda, destinatario y fecha efectiva, vincular el pago al préstamo e impedir su aplicación duplicada.
- Criterio adoptado para registro tardío: usar la fecha efectiva del pago verificado para calcular mora y guardar aparte el momento real de registro. Si paga el 10 y se registra el 12, calcular hasta el 10 inclusive. La fecha exacta que certifique el proveedor sigue pendiente de conformidad; no basta una fecha declarada por el cliente.
- Un aviso recibido con retraso no debe generar mora adicional atribuible al retraso del sistema. La solución de eventos fuera de orden y recálculo se diseñará al abordar el punto 4; no se habilita ahora registro retroactivo arbitrario.
- Mercado Pago se investigó como **candidato**, por soporte de Yape y notificaciones automáticas. Falta confirmar admisión del uso para cuotas de préstamos, requisitos, importe mínimo, comisiones e impuestos. No se considera aprobado ni contratado. Cobrar desde una pasarela no equivale a detectar transferencias libres a una cuenta BCP.
- El registro manual y la constancia interna PDF existentes se conservan mientras se trabaja en los puntos 1–3; no se presentan como validación bancaria automática ni como comprobante tributario.
- El desglose actual del comprobante es una decisión del proyecto. No se atribuyen al profesor campos que no detalló. No se ha acordado un tratamiento bancario especial de feriados; debe prevalecer la fecha efectiva verificada que se confirme.

## Aclaraciones pendientes para llevar al profesor

Quedan cuatro confirmaciones en `Preguntas_profesor_prestamos.md`: redondeo sobre el acumulado, fecha efectiva del pago verificado, elección de cuota dentro de un préstamo y alcance del pase a judicial cuando un cliente tiene dos préstamos. Actualmente el sistema evalúa cada préstamo por separado; falta confirmar este criterio con el profesor. Sobre el orden de pago dentro de un préstamo, el audio del 10/12 (8:20–8:50) apunta a la más antigua; se mantiene ese orden. Judicial de 360 días y oportunidad de pago en el último día quedan resueltos con el estudiante y no se vuelven a preguntar.

## Implementación y conservación

- Nuevas migraciones sobre las existentes; conservar cronogramas, pagos, comprobantes, usuarios, agencias y reloj. No ejecutar limpiezas ni crear operaciones reales para probar estas reglas.
- Probar en PostgreSQL aislado los días 359, 360 y 361, abonos que no reinician plazo, cancelación el último día, siguiente cuota pendiente, corte histórico y retroceso de fecha; acumulación decimal y liquidación sin residuos; filas por cuota, pagadas ocultas, búsqueda normal y judicial.
- La sesión mantiene autenticación, sesión única y cierre manual. Se había retirado el cierre por inactividad; esta entrega no lo cambia.
- Los cambios de código se revisan y prueban localmente antes de aplicar Supabase o publicar en Vercel. Las reglas de este documento no certifican por sí solas que estén desplegadas.

### Estado de publicación — 12 de diciembre de 2026

Los cambios de los puntos 1–3 se integraron en `main` desde el código funcional `3d1cb80`. Supabase tiene aplicadas `aclaraciones_mora_precision_judicial_360` y `cartera_pagadas_y_busqueda_judicial` (versiones remotas `20261212202441` y `20261212202442`). Vercel publicó ese código en producción con estado `READY` y el enlace habitual. La comprobación de integridad confirmó datos de negocio y reloj sin cambios. Las 18 suites, lint y compilación se verificaron antes de publicar; los escenarios con cuotas se probaron en PostgreSQL aislado. El punto 4 de pagos reales permanece aplazado y no se presenta como implementado.
