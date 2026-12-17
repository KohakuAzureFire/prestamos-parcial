# Condiciones aclaradas — Sistema de préstamos

## Enunciado principal del examen final

1. El sistema debe mostrar inicialmente todas los prestamos de la sucursal del usuario; vigentes en el mes actual mas los morosos (los pagados y los judiciales, no deben verse a menos que los busque así como también los prestamos de clientes de otras sucursales).

2. Los prestamos morosos deben aparecer en color rojo, los que vencen en la semana actual en color verde y los que vencen el dia actual en color amarillo; dicho color cambiara a negro si es que se paga

3. Las deudas atrasadas tienen una mora de 1% diario, si amortiza una parte de la deuda, se detiene el cobro de la mora de ese mes, pero al siguiente mes se vuelve a aplicar la mora para el saldo

4. Se debe poder registrar el pago de las cuotas con diferentes medios de pago (efectivo, yape, transferencia) y darle al cliente su comprobante

---

Aclaraciones del 12 de diciembre de 2026 (hora de Perú).

## Procedencia y alcance

Consolida el enunciado, las aclaraciones del profesor transmitidas por el estudiante y la revisión conversada del audio `Voz 261211_112041.m4a`, más las decisiones de la conversación de hoy. No es una transcripción literal ni una nueva verificación independiente del audio. Las interpretaciones y decisiones del proyecto se identifican expresamente. Las precisiones posteriores sustituyen formulaciones anteriores incompatibles.

**Trabajo actual:** puntos 1, 2 y 3. El punto 4 se conserva como requisito del trabajo final; su integración y sus pruebas reales quedan aplazadas. Este documento distingue requisitos de comportamiento implementado y no acredita un despliegue.

## 1. Cartera, consultas y pase a judicial

### Vista inicial y búsqueda

- Inicio muestra los préstamos de la sucursal del asesor con cuotas del mes calendario activo y las cuotas morosas anteriores. El mes de la vista es calendario; el cronograma usa períodos exactos de 30 días.
- Un préstamo sin cuotas del mes ni atrasos aparece desde el mes de su primer vencimiento, no desde el mes de creación.
- **Ajuste al enunciado (17/12):** la cartera muestra **una fila por préstamo**, como dice el punto 2 ("los préstamos morosos en rojo"). El color del préstamo es el de su cuota pendiente más urgente: rojo si alguna está vencida con saldo; si no, amarillo si alguna vence hoy; si no, verde si alguna vence esta semana; si no, vigente. Negro cuando ya no tiene saldo (solo en búsqueda). Columnas: Préstamo (con su sucursal), Cliente (con DNI o RUC), Monto prestado, Estado, Situación (explica el color en palabras: cuota vencida y días de atraso, o cuota que vence y días que faltan), Debe a la fecha (con la mora incluida) y Ver detalle. Cada cuota conserva su propio estado y color dentro de «Ver detalle». Esto sustituye la regla anterior de una fila por cuota.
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

Las etiquetas ovaladas con texto y color son una decisión visual del proyecto. No se atribuyen literalmente al profesor. En la cartera el préstamo toma el color de su cuota más urgente; en el detalle cada cuota muestra el suyo. Suspender mora no equivale a cancelar la cuota.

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

## 4. Pagos y comprobante

- El asesor atiende al cliente presencialmente. Debe poder combinar dos o más operaciones con efectivo, Yape y transferencia, y entregar una boleta o factura por operación.
- Se pidió demostrar el ingreso real y su validación automática. Una captura o un número declarado no acreditan el depósito.
- Criterio de trabajo: distinguir la fecha efectiva de la fecha de registro y evitar cobrar mora por retrasos de notificación. La fecha certificada por el proveedor queda por confirmar.

### Alcance implementado para la demostración

Actualizado el 15 de diciembre de 2026. El asesor registra desde la caja, en una misma atención, efectivo (confirmación manual de recepción) y pagos digitales con validación automática de Mercado Pago:

| Medio | Cómo paga el cliente en la agencia | Validación |
|---|---|---|
| Efectivo | Entrega el dinero al asesor | Manual: el asesor confirma la recepción |
| Yape | Celular y código de aprobación en la caja | Automática: webhook firmado y consulta de la orden |
| Transferencia · banca en línea | Escanea el QR, elige PagoEfectivo y paga el código CIP desde la app o web de su banco | Automática: solo se acredita si el pago confirmado proviene de la banca (PagoEfectivo o transferencia bancaria) |
| Tarjeta / QR general | Checkout Pro en la PC o en su celular | Automática |

Límites por pago, avisados en la caja y comprobados en el servidor antes de crear la orden: efectivo desde S/ 0,10; Yape de S/ 1,50 a S/ 2 000 (Mercado Pago rechazó al crear S/ 1,00–1,10 y aprobó S/ 1,40 y S/ 1,50; se adopta S/ 1,50 con margen); tarjeta y QR de S/ 1,50 a S/ 30 000 (Mercado Pago publica S/ 1; se usa el mismo mínimo que Yape por prudencia); transferencia de S/ 25 a S/ 10 000. Un importe mayor se divide en varios abonos de la misma atención. El saldo que quede tras cada abono debe ser cero, múltiplo de S/ 0,10 (pagable en efectivo) o de al menos S/ 1,50 (pagable con Yape); la caja sugiere importes que cumplen esa regla.

Una orden que queda en revisión bloquea nuevos cobros digitales del préstamo. El botón «Verificar y liberar orden» vuelve a consultar Mercado Pago y solo la cierra si informa un cierre definitivo sin importe cobrado, sin pagos aprobados o en curso y sin reembolsos; no registra abonos. Si Mercado Pago no lo confirma, la orden sigue en revisión.

Cada pago digital se registra con la fecha y el identificador del proveedor; una captura o un número declarado no generan abono. La transferencia usa la página de Mercado Pago: el mínimo publicado para PagoEfectivo es S/ 25 y el servidor lo vuelve a comprobar con el catálogo de la cuenta. Una transferencia directa a cuenta o CCI sigue sin verificación automática y no se ofrece en la caja. Se conserva el mismo identificador de atención hasta finalizar y se emite un comprobante por atención. Los PDF son académicos, no documentos fiscales.

**Pendiente:** probar con dinero real una transferencia de al menos S/ 25 desde la app de un banco, aplicar la migración `20261215190000_transferencia_verificada.sql` en Supabase y publicar. Hasta entonces, este medio está implementado y probado solo en el entorno aislado.

## Aclaraciones pendientes para llevar al profesor

Quedan cuatro confirmaciones en `Preguntas_profesor_prestamos.md`: redondeo sobre el acumulado, fecha efectiva del pago verificado, elección de cuota dentro de un préstamo y alcance del pase a judicial cuando un cliente tiene dos préstamos. Actualmente el sistema evalúa cada préstamo por separado; falta confirmar este criterio con el profesor. Sobre el orden de pago dentro de un préstamo, el audio del 10/12 (8:20–8:50) apunta a la más antigua; se mantiene ese orden. Judicial de 360 días y oportunidad de pago en el último día quedan resueltos con el estudiante y no se vuelven a preguntar.

## Implementación y conservación

- Nuevas migraciones sobre las existentes; conservar cronogramas, pagos, comprobantes, usuarios, agencias y reloj. No ejecutar limpiezas ni crear operaciones reales para probar estas reglas.
- Probar en PostgreSQL aislado los días 359, 360 y 361, abonos que no reinician plazo, cancelación el último día, siguiente cuota pendiente, corte histórico y retroceso de fecha; acumulación decimal y liquidación sin residuos; filas por cuota, pagadas ocultas, búsqueda normal y judicial.
- La sesión mantiene autenticación, sesión única y cierre manual. Se había retirado el cierre por inactividad; esta entrega no lo cambia.
- Los cambios de código se revisan y prueban localmente antes de aplicar Supabase o publicar en Vercel. Las reglas de este documento no certifican por sí solas que estén desplegadas.

### Estado de publicación — 12 de diciembre de 2026

Los cambios de los puntos 1–3 se integraron en `main` desde el código funcional `3d1cb80`. Supabase tiene aplicadas `aclaraciones_mora_precision_judicial_360` y `cartera_pagadas_y_busqueda_judicial` (versiones remotas `20261212202441` y `20261212202442`). Vercel publicó ese código en producción con estado `READY` y el enlace habitual. La comprobación de integridad confirmó datos de negocio y reloj sin cambios. Las 18 suites, lint y compilación se verificaron antes de publicar; los escenarios con cuotas se probaron en PostgreSQL aislado. El punto 4 de pagos reales permanece aplazado y no se presenta como implementado.
