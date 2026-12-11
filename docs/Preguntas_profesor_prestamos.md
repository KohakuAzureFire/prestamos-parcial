# Preguntas pendientes para el profesor — Sistema de préstamos

Revisión: 11 de diciembre de 2026. Alcance: puntos 1, 2 y 3; el punto 4 queda fuera de esta revisión.

Documento depurado después de leer primero [Condiciones_aclaradas_profesor_prestamos.md](Condiciones_aclaradas_profesor_prestamos.md) y contrastar después las dieciocho entradas anteriores. No se añaden nuevos casos en esta revisión.

Las aclaraciones atribuidas al profesor son las que el estudiante comunicó; no se dispone aquí de una nueva comprobación del audio original. Una regla implementada o una deducción no se presenta como respuesta expresa del profesor.

## Base ya aclarada: no volver a preguntar

- Mora del 1 % diario con capitalización sobre el total de la cuota vencida, incluida la mora acumulada.
- La mora empieza al día siguiente del vencimiento e incluye el día del pago. No se limita a treinta días.
- Cualquier abono positivo suspende la nueva mora de la cuota que recibe el dinero; no exige reducir capital ni pagar toda la mora.
- Lo acumulado se conserva descontando el abono. Una cuota con saldo vencido sigue morosa y roja, aunque su mora esté suspendida.
- Los pagos se aplican primero a la cuota atrasada más antigua. Las otras cuotas que no reciben abono siguen generando su propia mora.
- Una cuota nueva impaga empieza a generar su propia mora al día siguiente; la suspensión de otra cuota no la protege.
- Según la precisión del estudiante, la reanudación ordinaria es al día siguiente del siguiente vencimiento: si vence el 12, se reanuda el 13.
- El pase a judicial ocurre a los doce meses de atraso y detiene nueva mora de todo el préstamo, sin borrar deuda. No se espera al final de las 50 cuotas de un préstamo largo.
- Judiciales, préstamos totalmente pagados y préstamos de otras sucursales se consultan mediante búsqueda.
- Inicio muestra la sucursal del usuario, cuotas del mes y atrasos. La cuota pagada del mes permanece si queda deuda futura. Los estados se distinguen por cuota.
- Rojo: morosa; amarillo: vence hoy; verde: vence en la semana actual; negro: pagada.
- Buscar solo hasta el mes activo y usar negro también para «Vigente» son decisiones o propuestas del proyecto, no nuevas declaraciones del profesor.

## Punto 1. Dudas pendientes sobre visibilidad y judicial

### 1.1. Abono parcial y plazo para judicial

**Base:** el plazo toma como referencia la cuota vencida más antigua que siga impaga.

**Pregunta:** si esa cuota recibe un abono parcial, ¿los doce meses siguen contando desde su vencimiento original mientras quede saldo, o el abono reinicia el plazo? ¿La suspensión de mora afecta ese conteo?

**Ejemplo:** vence el 9 de enero de 2027 y recibe un abono pequeño en diciembre. ¿Sigue correspondiendo el pase el 9 de enero de 2028?

**También afecta:** punto 3.

### 1.2. Cuota antigua pagada durante el mes actual

**Base:** la cuota pagada del mes permanece visible; los préstamos totalmente pagados se consultan al buscarlos.

**Pregunta:** si hoy se cancela una cuota atrasada de un mes anterior y el préstamo aún tiene cuotas futuras, ¿esa cuota antigua desaparece inmediatamente del inicio y queda solo en búsqueda o historial, o debe permanecer visible durante el mes del cobro?

**Ejemplo:** se paga en marzo una cuota de enero y aún hay deuda futura. La pregunta es su permanencia en el inicio, no el color negro ya definido para pagadas.

### 1.3. Un cliente con dos préstamos y solo uno judicial

**Pregunta:** si un cliente tiene dos préstamos y uno cumple doce meses de atraso, ¿el pase a judicial afecta únicamente a ese préstamo o al cliente y todos sus préstamos? ¿El otro conserva su visibilidad y su cálculo de mora independiente?

**Ejemplo:** un préstamo tiene doce meses de atraso y el otro está al día. ¿El segundo permanece en inicio si tiene cuotas del mes?

**También afecta:** punto 3. No se pregunta por bloquear nuevos préstamos.

### 1.4. Pago el mismo día del pase a judicial

**Pregunta:** si el cliente paga la cuota que origina el pase justamente el día en que cumple doce meses de atraso, ¿todavía puede evitar el estado judicial o el cambio ya se aplica desde el inicio de ese día?

**Ejemplo:** la cuota vence el 9 de enero de 2027 y se cancela el 9 de enero de 2028, quedando otras cuotas pendientes. ¿El préstamo ya es judicial? ¿Ese día corresponde generar mora?

**También afecta:** punto 3. No se vuelve a preguntar si judicial detiene la mora; se precisa el orden del pago y el cambio de estado en la misma fecha.

### 1.5. Pago de la cuota que originó judicial después del pase

**Pregunta:** si el préstamo ya pasó a judicial y después se cancela completamente la cuota que lo originó, pero quedan otras cuotas con menos de doce meses de atraso, ¿permanece judicial hasta liquidar el préstamo o vuelve a moroso/vigente y al inicio cuando corresponda? Si vuelve, ¿se reactiva la mora?

**Implementación actual:** conserva el corte histórico de mora después del pase y no lo reactiva con un abono posterior. Se consulta para distinguir esa decisión técnica de una regla expresamente confirmada por el profesor.

**También afecta:** punto 3.

### 1.6. Cuotas futuras cuando el préstamo pasa a judicial

**Base:** judicial detiene la nueva mora de todo el préstamo; eso no aclara por sí solo si cambia el calendario de exigibilidad.

**Pregunta:** cuando pasa a judicial, ¿las cuotas futuras conservan sus vencimientos originales o toda la deuda pendiente se vuelve exigible inmediatamente? ¿Se conserva íntegro el interés programado de esas cuotas?

**Ejemplo:** un préstamo de 50 cuotas pasa a judicial después de doce meses de atraso y aún tiene muchas cuotas futuras. ¿El asesor debe distinguir saldo vencido y saldo por vencer, o exigir todo el pendiente?

**También afecta:** punto 3. No se está preguntando otra vez si judicial detiene la mora; se distingue mora de interés contractual y deuda vencida de deuda futura.

## Punto 2. Estados ya aclarados; presentación opcional

No se repiten preguntas sobre rojo, amarillo, verde, negro para pagadas, ni sobre conservar rojo durante la suspensión: ya están cubiertas.

Estas dos consultas son de aceptación visual, no dos reglas financieras pendientes. Se mantienen separadas de la lista principal y solo se revisan si el profesor desea validar la presentación.

### 2.1. Presentación del judicial al buscarlo

**Base:** judicial queda fuera del inicio, pero se puede consultar mediante búsqueda. Rojo, amarillo, verde y negro ya tienen significado para las cuotas.

**Pregunta:** al buscar un préstamo judicial, ¿qué color y etiqueta deben mostrarse? ¿Judicial reemplaza visualmente los estados de todas sus cuotas, o se mantiene el color individual de cada cuota y se identifica judicial por separado a nivel del préstamo?

**Ejemplo:** un préstamo judicial conserva una cuota antigua impaga y cuotas futuras. ¿Todas sus filas muestran judicial o cada cuota conserva su estado con una identificación adicional del préstamo?

No se propone un color como si ya estuviera confirmado.

### 2.2. Color de las cuotas vigentes fuera de la semana

**Base:** el profesor asignó negro a pagadas. Usar también negro para vigentes fuera de la semana fue una propuesta del estudiante, no una indicación confirmada del docente.

**Pregunta:** ¿el negro debe reservarse exclusivamente para cuotas pagadas, o acepta que una cuota pendiente que vence más adelante también aparezca negra con la etiqueta «Vigente»? Si debe diferenciarse, ¿se admite un color neutro distinto?

**Ejemplo:** al inicio del mes hay una cuota pagada y otra pendiente cuyo vencimiento no es hoy ni en la semana actual. ¿Deben distinguirse por color además del texto?

Esta es una consulta de aceptación visual de una decisión propuesta; no contradice los estados ya aclarados.

## Punto 3. Dudas pendientes sobre límites y aplicación de pagos

### 3.1. Última cuota y fin de la suspensión

**Base:** la suspensión termina en relación con el siguiente vencimiento.

**Pregunta:** si el cliente abona parcialmente la última cuota y ya no existe otro vencimiento, ¿hasta cuándo se suspende la mora y desde qué día se reanuda? ¿Qué ocurre si el abono se realiza cuando ya terminó todo el cronograma?

**Ejemplo:** la última cuota vence el 10 de marzo y recibe un abono el 15. ¿Qué fecha concreta termina la suspensión? No asumimos treinta días desde el vencimiento ni desde el abono.

### 3.2. Abono tardío con varios vencimientos ya transcurridos

**Base:** el abono se aplica primero a la más antigua y suspende solo la cuota que recibe dinero.

**Pregunta:** si se abona a una cuota de enero cuando el vencimiento de febrero ya pasó, ¿la pausa de enero dura hasta el siguiente vencimiento todavía futuro del cronograma? Si no, ¿qué fecha se utiliza?

**Ejemplo:** vencimientos el 9 de enero, 8 de febrero y 10 de marzo; abono a enero el 20 de febrero. ¿Su mora se reanuda el 11 de marzo?

### 3.3. Fecha de reanudación con varios abonos

**Ya aclarado:** todo abono positivo sobre una cuota vencida suspende su nueva mora. No se vuelve a preguntar si existe ese beneficio.

**Precisión pendiente:** ¿qué fecha final se asigna a la suspensión cuando hay varios abonos, especialmente si uno coincide con el vencimiento que terminaba la pausa anterior?

**Ejemplo conjunto:** enero quedó con saldo y pausa hasta el vencimiento del 8 de febrero. Se abona otra vez:
- El 25 de enero: ¿se mantiene la reanudación del 9 de febrero?
- El mismo 8 de febrero: ¿se mantiene el 9 o se desplaza al siguiente vencimiento?
- El 12 de febrero, después de reanudarse: ¿la nueva pausa termina en el próximo vencimiento de marzo?

Son variantes de una sola regla de asignación de fecha, no tres preguntas independientes. Reúne las anteriores 3.4 y 3.8.

### 3.4. Redondeo de la mora compuesta

**Base:** está confirmado el 1 % diario con capitalización; falta precisar el redondeo.

**Pregunta:** ¿se redondea cada cargo diario a dos decimales antes de calcular el siguiente día, o se conserva precisión interna y se redondea al mostrar o cobrar? Los resultados pueden diferir tras varios días.

### 3.5. Distribución del sobrante y pagos anticipados

**Ya aclarado:** se atiende primero la cuota atrasada más antigua. Si otra cuota recibe un abono positivo y sigue vencida, su nueva mora se suspende y conserva el rojo. No se repite esa consulta.

**Lo no descrito expresamente:** cómo se distribuye automáticamente un importe que cancela la primera cuota y sobra, y cómo se trata la parte que alcanza cuotas futuras.

**Pregunta:** al cancelar la cuota más antigua, ¿se continúa automáticamente con la siguiente pendiente hasta agotar el pago? Una vez cubiertos los atrasos, ¿el excedente adelanta cuotas completas con intereses originales o amortiza capital y recalcula el cronograma? Si se permite recalcular, ¿se reduce plazo o importe? En la cancelación total anticipada, ¿se conserva o se ajusta el interés futuro?

**Ejemplos:**
- Enero debe S/ 330 y febrero S/ 320; se pagan S/ 350. Solo falta confirmar la asignación automática de los S/ 20 a febrero; el efecto de un abono efectivamente asignado ya está aclarado.
- Se pagan S/ 1 000 frente a S/ 330 vencidos y existen diez cuotas futuras. Falta definir el tratamiento de los S/ 670 restantes.

Consolida la parte pendiente de las anteriores 3.3 y 3.6. No exige modificar el cronograma sin respuesta.

### 3.6. Abono antes de que la cuota venza

**Base:** se aclaró la suspensión por abono sobre deuda vencida. Falta precisar si un abono previo al vencimiento produce una suspensión futura.

**Pregunta:** si se paga parcialmente una cuota antes de su vencimiento y después no se completa, ¿el saldo comienza a generar mora al día siguiente de ese vencimiento, o el abono anticipado ya concede una suspensión hasta el vencimiento posterior?

**Ejemplo:** una cuota de S/ 300 vence el 9 de enero. Se abonan S/ 100 el 5 y no se paga más. ¿Los S/ 200 generan mora desde el 10 de enero o quedan protegidos hasta el siguiente vencimiento?

Es distinta de 3.6: aquí no se pregunta por reducción de intereses o recálculo, sino por el inicio de la mora del saldo.

### 3.7. Vencimientos en domingo o feriado

**Base:** se trabaja con cuotas cada treinta días y mora desde el día siguiente del vencimiento. No se ha comunicado una excepción por días no laborables.

**Pregunta:** si el vencimiento cae en domingo o feriado, ¿se conserva la fecha y se genera mora desde el día siguiente calendario, o se concede hasta el siguiente día hábil para pagar sin mora?

**Ejemplo:** una cuota vence un domingo y se paga el lunes. ¿Debe cobrarse un día de mora o sigue dentro del plazo? Si se desplaza el límite, ¿cambian también «Vence hoy» y la fecha de reanudación de un saldo suspendido?

**También afecta:** punto 2. Se consulta la regla académica del profesor; no se afirma una obligación legal ni se introduce automáticamente un calendario de feriados.

## Confirmación secundaria del punto 1: no contar como duda nueva

La anterior 1.2 preguntaba si, al cancelar completamente la cuota atrasada más antigua antes del pase, se toma el vencimiento de la siguiente pendiente. Eso se desprende del criterio «cuota más antigua que siga impaga».

El documento de condiciones todavía marca ese efecto como pendiente y la implementación ya toma la siguiente pendiente. Por tanto, puede confirmarse brevemente si hay tiempo, sin presentarlo como una respuesta expresa nueva del profesor ni repetir toda la explicación de los doce meses.

Ejemplo: primera cuota del 9 de enero de 2027 cancelada antes de su aniversario; segunda del 8 de febrero todavía impaga. La interpretación actual toma el 8 de febrero de 2028.

## Prioridad

1. Última cuota sin próximo vencimiento (3.1).
2. Efecto del abono parcial sobre el plazo judicial (1.1).
3. Pago el mismo día del pase y situación después del pase (1.4 y 1.5).
4. Fecha final de suspensión con pagos tardíos o repetidos (3.2 y 3.3).
5. Distribución y anticipos, incluidos abonos antes del vencimiento (3.5 y 3.6).
6. Los demás casos; después, confirmación secundaria y aceptación visual.

La reanudación al día siguiente del vencimiento ya está resuelta. En 3.2 y 3.3 se pregunta qué vencimiento sirve de referencia en casos especiales, no si la mora empieza el mismo día o al siguiente.

## Control de depuración

| Entrada anterior | Resultado |
| --- | --- |
| 1.1 | Conservada: efecto del abono sobre el plazo judicial no definido expresamente. |
| 1.2 | Separada como confirmación secundaria de una interpretación; no contada como duda nueva. |
| 1.3 | Conservada como 1.2: no se equipara cuota antigua recién pagada con cuota del mes pagada. |
| 1.4–1.7 | Conservadas como 1.3–1.6: límites o efectos adicionales de judicial, no repetición de la detención de mora. |
| 2.1–2.2 | Separadas como aceptación visual opcional. |
| 3.1–3.2 | Conservadas: falta definir la fecha de fin de pausa en esos casos. |
| 3.3 | Retiradas las preguntas sobre suspensión y rojo, ya respondidas. La distribución del sobrante se reúne en 3.5. |
| 3.4 y 3.8 | Unidas en 3.3, con variantes de fecha en un solo caso. |
| 3.5 | Conservada como 3.4: precisión de redondeo. |
| 3.6 | Reunida con distribución del sobrante en 3.5. |
| 3.7 | Conservada como 3.6: efecto de un abono previo al vencimiento. |
| 3.9 | Conservada como 3.7, secundaria: no se ha comunicado excepción por día no laborable. |

**Recuento:** trece temas principales pendientes (seis del punto 1 y siete del punto 3), dos consultas visuales opcionales del punto 2 y una confirmación secundaria. No se presentan como dieciséis dudas nuevas ni se fuerza una cantidad igual por punto.

No se incorporan los ejemplos propuestos oralmente de una cuota futura pagada mientras queda una anterior pendiente ni del 29 de febrero: el primero necesita justificar cómo ocurriría con la prioridad de pago vigente; el segundo es una precisión excepcional que no se añade durante esta depuración.

Esta revisión modifica solo el documento de preguntas. No cambia las condiciones aclaradas, código, base de datos ni comportamiento del sistema.
