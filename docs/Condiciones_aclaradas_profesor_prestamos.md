# Condiciones aclaradas — Sistema de préstamos

Fecha de revisión: 10 de diciembre de 2026.

## Propósito y procedencia

Documento de apoyo para implementar y exponer las condiciones del sistema. Recoge el enunciado del examen y las respuestas que el estudiante transmitió durante la revisión del audio del profesor. No es una transcripción literal ni una verificación independiente del audio. Los ejemplos explican las reglas; no son citas textuales del docente.

Se distinguen las condiciones atribuidas al profesor, las decisiones de presentación propuestas por el estudiante y las precisiones que todavía faltan. Las preguntas pendientes se mantienen en `Preguntas_profesor_prestamos.md`.

## 1. Acceso y uso

- El estudiante comunicó que el profesor indicó que el sistema debe funcionar para los trabajadores de la agencia.
- Esta indicación no define por sí sola permisos específicos por cargo ni agrega un quinto punto a los cuatro puntos de evaluación del enunciado.

## 2. Pantalla inicial y filas de la tabla

| Referencia | Condición aclarada | Ejemplo o consecuencia |
|---|---|---|
| Enunciado | Mostrar inicialmente los préstamos de la sucursal del usuario vigentes en el mes actual y los morosos. | Los préstamos de otras sucursales se consultan mediante búsqueda. |
| 1.1 | Un préstamo sin cuotas del mes ni atrasos aparece inicialmente desde el mes de su primer vencimiento. | Si se otorga el 10 de diciembre y la primera cuota vence en enero, no aparece en el inicio de diciembre; aparece desde el 1 de enero. |
| 1.2 | La cuota del mes continúa visible después de pagarse, aunque queden cuotas futuras. | Se muestra como cuota pagada; eso no significa que todo el préstamo esté cancelado. |
| 2.3 | Las cuotas del mismo préstamo pueden aparecer en filas separadas, con estados independientes. | Una cuota atrasada de octubre puede aparecer roja y la cuota de diciembre en otra fila con su propio estado. No se crean dos préstamos distintos. |
| Enunciado | Los préstamos totalmente pagados, judiciales y de otras sucursales se muestran al buscarlos. | Distinguir un préstamo totalmente pagado de una cuota mensual pagada de un préstamo todavía vigente. |

## 3. Estados y colores

### Condiciones de estado atribuidas al profesor

| Situación de la cuota | Color | Regla |
|---|---|---|
| Morosa | Rojo | Conserva el estado moroso mientras quede saldo vencido, aunque un abono haya suspendido la generación de nueva mora. |
| Vence hoy | Amarillo | Corresponde al vencimiento del día. |
| Vence en la semana actual | Verde | La referencia del enunciado es la semana actual, no necesariamente los próximos siete días. |
| Cuota pagada | Negro | El pago de una cuota no cancela automáticamente las cuotas futuras. |

### Presentación propuesta por el estudiante durante la revisión

- Agregar una columna «Estado» con una etiqueta ovalada que incluya texto y color.
- Usar negro también para las cuotas vigentes que todavía no entran en su semana de vencimiento, con un texto distinto al de las pagadas.
- Textos propuestos: «Moroso», «Vence hoy», «Vence esta semana», «Cuota pagada» y «Vigente».
- Esta presentación es una decisión de diseño del proyecto; no debe presentarse como una instrucción literal del profesor sobre usar óvalos.

## 4. Cálculo diario de la mora

| Referencia | Condición aclarada |
|---|---|
| 3.1 | El 1 % diario se aplica al importe completo de la cuota vencida. Ante la respuesta «todo», se interpretó capital más interés; la aclaración posterior confirmó que también se incluye la mora acumulada. |
| 3.2 | La mora es acumulativa con capitalización diaria: la mora de días anteriores se incluye en la base del día siguiente. |
| 3.3 | La mora comienza al día siguiente del vencimiento e incluye el día en que se realiza el pago. |
| 3.10 | Sin abonos, la mora de cada cuota continúa acumulándose aunque cambie el mes o venzan otras cuotas. No se limita a treinta días. El efecto del pase a judicial está pendiente de precisión. |

**Ejemplo de acumulación sin pagos:** una cuota de S/ 300 vencida el 9 de diciembre genera S/ 3 el día 10 y queda en S/ 303. El día 11 genera S/ 3,03 y queda en S/ 306,03.

**Ejemplo de días cobrados:** si vence el 10 de enero y se paga el 13, corresponden los días 11, 12 y 13: tres días de mora.

## 5. Pagos parciales y suspensión de mora

| Referencia | Condición aclarada | Ejemplo o consecuencia |
|---|---|---|
| 3.4 | El abono suspende la generación de nueva mora, pero no elimina la mora ya acumulada. | La deuda acumulada se conserva, descontando el pago recibido. |
| 3.5 y 3.12 | Cualquier importe positivo detiene automáticamente la nueva mora de la cuota que recibe el abono, incluso si solo cubre parte de la mora acumulada. No se indicó un mínimo superior a S/ 0,01. | No se exige que el pago reduzca primero el capital para suspender la mora. |
| 3.6 | El profesor fue referido con la explicación «como es acumulado, es el total». Se interpretó que el abono se descuenta del saldo total acumulado. | Si debe S/ 330 y abona S/ 100, quedan S/ 230. No se confirmó una prioridad contable entre mora, interés y capital. |
| 3.7 | La suspensión se vincula al siguiente vencimiento; no termina automáticamente el día 1 del mes siguiente. | Falta confirmar si la reanudación ocurre el mismo día del vencimiento o al día siguiente. |
| 3.8 | Si existen varias cuotas atrasadas, el pago se aplica primero a la más antigua. | Si debe enero y febrero y el pago solo cubre parte de una cuota, se aplica a enero. |
| 3.9 | La suspensión afecta únicamente a la cuota que recibe el abono. | Las demás cuotas atrasadas siguen generando mora. |
| 3.11 | Una nueva cuota que vence durante la suspensión genera su propia mora desde el día siguiente si no se paga. | La suspensión de otra cuota del préstamo no la protege. |
| 2.2 | Suspender la generación de mora no elimina el estado moroso. | La cuota sigue roja hasta completar el pago de su saldo vencido. |

**Precisión sobre el plazo:** aunque inicialmente se habló del «resto del mes», la aclaración posterior fue «fecha de vencimiento». Para la implementación debe prevalecer esta última aclaración, con el día exacto todavía pendiente.

## 6. Pase a judicial

- El estudiante indicó que a los doce meses el préstamo pasa automáticamente a judicial y deja de aparecer en la pantalla inicial.
- Según el enunciado, los judiciales siguen disponibles mediante búsqueda. No se interpreta «desaparece» como eliminación de los registros.
- No se ha confirmado desde qué fecha se cuentan los doce meses ni si el pase a judicial detiene la generación de mora. No presentar esas dos condiciones como ya resueltas.

## 7. Medios de pago y comprobante

- El enunciado exige registrar pagos en efectivo, Yape o transferencia y entregar un comprobante al cliente.
- En la revisión de la pregunta 4.1, el estudiante indicó que esa parte no fue detallada. No quedó confirmado que el comprobante deba desglosar mora, interés y capital, saldo pendiente o fecha de suspensión.
- Cualquier detalle adicional del comprobante debe identificarse como decisión del proyecto, salvo posterior indicación del docente.

## 8. Apoyo para la exposición

Estas frases son paráfrasis para explicar las condiciones; no son citas textuales:

- «Según lo aclarado, mostramos por separado las cuotas del mismo préstamo para distinguir la atrasada de la cuota actual».
- «Aplicamos el 1 % diario incluyendo la mora acumulada del día anterior».
- «Un pago parcial detiene la nueva mora de esa cuota, pero no borra lo acumulado ni su estado moroso mientras quede saldo vencido».
- «Aplicamos los pagos primero a la cuota atrasada más antigua».
- «La columna con etiquetas ovaladas es nuestra propuesta para mostrar los estados de forma legible».

## 9. Precisiones todavía pendientes

1. Día exacto de reanudación de mora: mismo día del siguiente vencimiento o día siguiente.
2. Pase a judicial: fecha desde la que se cuentan los doce meses y continuidad o suspensión de la mora al producirse el cambio.

Este documento registra condiciones para la evaluación académica; no afirma que el software ya las implemente o que se hayan validado mediante pruebas.