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

## Punto 2. Colores y estados de las cuotas

### 2.1. Presentación del judicial al buscarlo

**Base:** judicial queda fuera del inicio, pero se puede consultar mediante búsqueda. Rojo, amarillo, verde y negro ya tienen significado para las cuotas.

**Pregunta:** al buscar un préstamo judicial, ¿qué color y etiqueta deben mostrarse? ¿Judicial reemplaza visualmente los estados de todas sus cuotas, o se mantiene el color individual de cada cuota y se identifica judicial por separado a nivel del préstamo?

**Ejemplo:** un préstamo judicial conserva una cuota antigua impaga y cuotas futuras. ¿Todas sus filas muestran judicial o cada cuota conserva su estado con una identificación adicional del préstamo?

No se propone un color como si ya estuviera confirmado.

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

## Recuento

Doce consultas principales: seis del punto 1, una del punto 2 y cinco del punto 3. Las ocho consultas anteriores se conservan, reorganizadas; se incorporan las dos preguntas aprobadas sobre judicial y dos adicionales sobre el estado después del pase y su presentación visual. No se agregan preguntas solo para igualar cantidades entre puntos.
