# Preguntas para el profesor — Sistema de préstamos

Actualizado: 10 de diciembre de 2026. Para consultar el viernes 11 de diciembre.

Alcance: puntos 1, 2 y 3 del examen. No se amplía todavía el punto 4. Las preguntas parten de las declaraciones del profesor comunicadas por el estudiante; no son respuestas confirmadas ni instrucciones nuevas para programar. Se agrupan por su punto principal; se indica cuando afectan a otro.

## Aclaraciones que no se vuelven a preguntar

- La mora es del 1 % diario con capitalización, incluyendo mora acumulada.
- Cualquier abono positivo suspende nueva mora de la cuota que lo recibe, sin eliminar deuda acumulada ni estado moroso.
- Se aplica primero a la cuota atrasada más antigua; las otras cuotas conservan su mora independiente.
- La reanudación ordinaria ocurre al día siguiente del siguiente vencimiento: vence el 12, se reanuda el 13. Esto último fue aclarado por el estudiante en la conversación.
- A los doce meses de atraso se pasa a judicial, se deja de aparecer en inicio y se detiene nueva mora; el registro sigue consultable mediante búsqueda.
- Las cuotas del mismo préstamo se muestran por separado con sus propios colores. Una cuota con saldo vencido conserva el rojo aunque tenga mora suspendida.
- La cuota pagada del mes permanece visible mientras el préstamo conserve deuda futura. Los préstamos totalmente pagados se consultan mediante búsqueda.
- La búsqueda hasta el mes activo es una decisión del proyecto, no una nueva declaración del profesor.

## Punto 1. Préstamos visibles, búsqueda y pase a judicial

### 1.1. Abono parcial y plazo para judicial

**Base:** el plazo toma como referencia la cuota vencida más antigua que siga impaga.

**Pregunta:** si esa cuota recibe un abono parcial, ¿los doce meses siguen contando desde su vencimiento original mientras quede saldo, o el abono reinicia el plazo? ¿La suspensión de mora afecta ese conteo?

**Ejemplo:** vence el 9 de enero de 2027 y recibe un abono pequeño en diciembre. ¿Sigue correspondiendo el pase el 9 de enero de 2028?

**También afecta:** punto 3.

### 1.2. Cancelación de la cuota más antigua antes del pase

**Pregunta:** si se cancela completamente la cuota más antigua antes de cumplir doce meses, ¿se usa el vencimiento de la siguiente cuota atrasada que siga pendiente para calcular el pase a judicial?

**Ejemplo:** la primera vence el 9 de enero de 2027 y la segunda el 8 de febrero. Si la primera se cancela antes del aniversario y la segunda sigue impaga, ¿el pase corresponde al 8 de febrero de 2028?

**Implementación actual:** toma la siguiente pendiente antes del pase; se consulta para confirmar la regla académica.

### 1.3. Cuota antigua pagada durante el mes actual

**Base:** la cuota pagada del mes permanece visible; los préstamos totalmente pagados se consultan al buscarlos.

**Pregunta:** si hoy se cancela una cuota atrasada de un mes anterior y el préstamo aún tiene cuotas futuras, ¿esa cuota antigua desaparece inmediatamente del inicio y queda solo en búsqueda o historial, o debe permanecer visible durante el mes del cobro?

**Ejemplo:** se paga en marzo una cuota de enero y aún hay deuda futura. La pregunta es su permanencia en el inicio, no el color negro ya definido para pagadas.

### 1.4. Un cliente con dos préstamos y solo uno judicial

**Pregunta:** si un cliente tiene dos préstamos y uno cumple doce meses de atraso, ¿el pase a judicial afecta únicamente a ese préstamo o al cliente y todos sus préstamos? ¿El otro conserva su visibilidad y su cálculo de mora independiente?

**Ejemplo:** un préstamo tiene doce meses de atraso y el otro está al día. ¿El segundo permanece en inicio si tiene cuotas del mes?

**También afecta:** punto 3. No se pregunta por bloquear nuevos préstamos.

### 1.5. Pago el mismo día del pase a judicial

**Pregunta:** si el cliente paga la cuota que origina el pase justamente el día en que cumple doce meses de atraso, ¿todavía puede evitar el estado judicial o el cambio ya se aplica desde el inicio de ese día?

**Ejemplo:** la cuota vence el 9 de enero de 2027 y se cancela el 9 de enero de 2028, quedando otras cuotas pendientes. ¿El préstamo ya es judicial? ¿Ese día corresponde generar mora?

**También afecta:** punto 3. No se vuelve a preguntar si judicial detiene la mora; se precisa el orden del pago y el cambio de estado en la misma fecha.

### 1.6. Pago de la cuota que originó judicial después del pase

**Pregunta:** si el préstamo ya pasó a judicial y después se cancela completamente la cuota que lo originó, pero quedan otras cuotas con menos de doce meses de atraso, ¿permanece judicial hasta liquidar el préstamo o vuelve a moroso/vigente y al inicio cuando corresponda? Si vuelve, ¿se reactiva la mora?

**Implementación actual:** conserva el corte histórico de mora después del pase y no lo reactiva con un abono posterior. Se consulta para distinguir esa decisión técnica de una regla expresamente confirmada por el profesor.

**También afecta:** punto 3.


### 1.7. Cuotas futuras cuando el préstamo pasa a judicial

**Base:** judicial detiene la nueva mora de todo el préstamo; eso no aclara por sí solo si cambia el calendario de exigibilidad.

**Pregunta:** cuando pasa a judicial, ¿las cuotas futuras conservan sus vencimientos originales o toda la deuda pendiente se vuelve exigible inmediatamente? ¿Se conserva íntegro el interés programado de esas cuotas?

**Ejemplo:** un préstamo de 50 cuotas pasa a judicial después de doce meses de atraso y aún tiene muchas cuotas futuras. ¿El asesor debe distinguir saldo vencido y saldo por vencer, o exigir todo el pendiente?

**También afecta:** punto 3. No se está preguntando otra vez si judicial detiene la mora; se distingue mora de interés contractual y deuda vencida de deuda futura.

## Punto 2. Colores y estados de las cuotas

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

## Punto 3. Mora diaria, abonos y suspensión

### 3.1. Última cuota y fin de la suspensión

**Base:** la suspensión termina en relación con el siguiente vencimiento.

**Pregunta:** si el cliente abona parcialmente la última cuota y ya no existe otro vencimiento, ¿hasta cuándo se suspende la mora y desde qué día se reanuda? ¿Qué ocurre si el abono se realiza cuando ya terminó todo el cronograma?

**Ejemplo:** la última cuota vence el 10 de marzo y recibe un abono el 15. ¿Qué fecha concreta termina la suspensión? No asumimos treinta días desde el vencimiento ni desde el abono.

### 3.2. Abono tardío con varios vencimientos ya transcurridos

**Base:** el abono se aplica primero a la más antigua y suspende solo la cuota que recibe dinero.

**Pregunta:** si se abona a una cuota de enero cuando el vencimiento de febrero ya pasó, ¿la pausa de enero dura hasta el siguiente vencimiento todavía futuro del cronograma? Si no, ¿qué fecha se utiliza?

**Ejemplo:** vencimientos el 9 de enero, 8 de febrero y 10 de marzo; abono a enero el 20 de febrero. ¿Su mora se reanuda el 11 de marzo?

### 3.3. Un abono que alcanza a más de una cuota

**Base:** prioridad de la más antigua y suspensión de la cuota que recibe un abono.

**Pregunta:** si un pago cancela la cuota de enero y deja un sobrante que cubre parcialmente febrero, ¿ese sobrante suspende también la mora de febrero hasta el siguiente vencimiento? ¿El excedente se distribuye automáticamente a las siguientes cuotas?

**Ejemplo:** enero debe S/ 330 y febrero S/ 320; se pagan S/ 350. Enero queda cancelada y febrero recibe S/ 20. ¿Febrero queda morosa, pero con nueva mora suspendida?

Se busca confirmar la distribución; ya se aclaró que una cuota con saldo vencido conserva el rojo.

### 3.4. Varios abonos sobre la misma cuota

**Pregunta:** si se hace otro abono mientras la cuota tiene mora suspendida, ¿se conserva la fecha de reanudación ya prevista? Y si se abona nuevamente después de reanudarse, ¿se abre otra suspensión hasta el siguiente vencimiento?

**Ejemplo:** abonos el 20 y 25 de enero; próximo vencimiento el 8 de febrero. ¿Ambos mantienen la reanudación el 9? Si se vuelve a abonar el 12 de febrero, ¿se pausa hasta el siguiente vencimiento del cronograma?

### 3.5. Redondeo de la mora compuesta

**Base:** está confirmado el 1 % diario con capitalización; falta precisar el redondeo.

**Pregunta:** ¿se redondea cada cargo diario a dos decimales antes de calcular el siguiente día, o se conserva precisión interna y se redondea al mostrar o cobrar? Los resultados pueden diferir tras varios días.


### 3.6. Excedente aplicado a cuotas futuras y cancelación anticipada

**Base:** pagar primero las cuotas atrasadas no define el tratamiento de dinero que alcanza cuotas que aún no vencen.

**Pregunta:** si el pago cubre todos los atrasos y sobra dinero, ¿el excedente adelanta cuotas completas con sus intereses originales o amortiza capital y recalcula las cuotas futuras? Si se permite recalcular, ¿se reduce el plazo o el importe de las cuotas? Si se cancela todo anticipadamente, ¿se cobra el interés futuro completo o se ajusta?

**Ejemplo:** debe S/ 330 vencidos, paga S/ 1 000 y aún tiene diez cuotas por vencer. ¿Qué ocurre con los S/ 670 restantes y con el cronograma?

No se propone modificar el cronograma sin respuesta. Es distinto de 3.3, que trata el sobrante aplicado a otra cuota ya vencida.

### 3.7. Abono antes de que la cuota venza

**Base:** se aclaró la suspensión por abono sobre deuda vencida. Falta precisar si un abono previo al vencimiento produce una suspensión futura.

**Pregunta:** si se paga parcialmente una cuota antes de su vencimiento y después no se completa, ¿el saldo comienza a generar mora al día siguiente de ese vencimiento, o el abono anticipado ya concede una suspensión hasta el vencimiento posterior?

**Ejemplo:** una cuota de S/ 300 vence el 9 de enero. Se abonan S/ 100 el 5 y no se paga más. ¿Los S/ 200 generan mora desde el 10 de enero o quedan protegidos hasta el siguiente vencimiento?

Es distinta de 3.6: aquí no se pregunta por reducción de intereses o recálculo, sino por el inicio de la mora del saldo.

### 3.8. Abono el día que termina la suspensión

**Base:** una pausa ordinaria termina en relación con el siguiente vencimiento y la mora se reanuda al día siguiente. Los abonos posteriores pueden abrir otra pausa, pendiente de precisar en 3.4.

**Pregunta:** si el cliente vuelve a abonar a la cuota antigua precisamente el día del siguiente vencimiento, ¿ese abono renueva la suspensión hasta el vencimiento posterior o la pausa anterior termina igual y la mora se reanuda al día siguiente?

**Ejemplo:** enero quedó con saldo y mora suspendida hasta el vencimiento del 8 de febrero. Otro abono se aplica a enero el mismo 8. ¿La mora vuelve el 9 de febrero o se suspende hasta el siguiente vencimiento de marzo?

El pago sigue aplicándose a la más antigua; no se presupone que también cubra febrero. Esta pregunta precisa el límite entre dos ciclos.

### 3.9. Vencimientos en domingo o feriado

**Base:** se trabaja con cuotas cada treinta días y mora desde el día siguiente del vencimiento. No se ha comunicado una excepción por días no laborables.

**Pregunta:** si el vencimiento cae en domingo o feriado, ¿se conserva la fecha y se genera mora desde el día siguiente calendario, o se concede hasta el siguiente día hábil para pagar sin mora?

**Ejemplo:** una cuota vence un domingo y se paga el lunes. ¿Debe cobrarse un día de mora o sigue dentro del plazo? Si se desplaza el límite, ¿cambian también «Vence hoy» y la fecha de reanudación de un saldo suspendido?

**También afecta:** punto 2. Se consulta la regla académica del profesor; no se afirma una obligación legal ni se introduce automáticamente un calendario de feriados.

## Prioridad para la consulta

Primero resolver 3.1 (última cuota), 1.1 (abonos y judicial), 1.4 (alcance por préstamo o cliente), 1.5 (pago el día del pase), 1.7 (deuda futura), 3.6 (anticipos) y 3.7 (abono antes del vencimiento). Cambian cálculos, fechas o alcance de la deuda.

Después revisar los demás límites temporales y distribución de abonos. Las consultas de presentación 2.1 y 2.2 pueden dejarse para el final si falta tiempo.

No repetir como duda lo ya aclarado: 1 % compuesto, cualquier abono positivo, prioridad de la cuota más antigua, rojo mientras quede saldo vencido, mora desde el día siguiente, y detención de mora al pasar a judicial.

## Recuento

Dieciocho consultas principales: siete del punto 1, dos del punto 2 y nueve del punto 3. Se conservan las doce anteriores y se añaden seis. La numeración cuenta temas principales; algunos incluyen preguntas relacionadas para resolver la misma regla. La lista no garantiza agotar todos los casos: las respuestas pueden resolver varias consultas a la vez o revelar una nueva incompatibilidad.
