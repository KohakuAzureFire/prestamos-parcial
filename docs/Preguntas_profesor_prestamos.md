# Preguntas para el profesor — Sistema de préstamos

Actualizado: 10 de diciembre de 2026. Para consultar el viernes 11 de diciembre.

Alcance: puntos 1, 2 y 3 del examen. No se amplía todavía el punto 4. Las preguntas parten de las declaraciones del profesor comunicadas por el estudiante; no son respuestas confirmadas ni instrucciones nuevas para programar.

## Aclaraciones que no se vuelven a preguntar

- La mora es del 1 % diario con capitalización, incluyendo mora acumulada.
- Cualquier abono positivo suspende nueva mora de la cuota que lo recibe, sin eliminar deuda acumulada ni estado moroso.
- Se aplica primero a la cuota atrasada más antigua; las otras cuotas conservan su mora independiente.
- La reanudación ordinaria ocurre al día siguiente del siguiente vencimiento: vence el 12, se reanuda el 13. Esto último fue aclarado por el estudiante en la conversación.
- A los doce meses de atraso se pasa a judicial, se deja de aparecer en inicio y se detiene nueva mora; el registro sigue consultable mediante búsqueda.
- Las cuotas del mismo préstamo se muestran por separado con sus propios colores. La búsqueda hasta el mes activo es una decisión del proyecto, no una nueva declaración del profesor.

## 1. Última cuota y fin de la suspensión — punto 3

**Base:** la suspensión termina en relación con el siguiente vencimiento.

**Pregunta:** si el cliente abona parcialmente la última cuota y ya no existe otro vencimiento, ¿hasta cuándo se suspende la mora y desde qué día se reanuda? ¿Qué ocurre si el abono se realiza cuando ya terminó todo el cronograma?

**Ejemplo:** la última cuota vence el 10 de marzo y recibe un abono el 15. ¿Qué fecha concreta termina la suspensión? No asumimos treinta días desde el vencimiento ni desde el abono.

## 2. Abono parcial y plazo para judicial — puntos 1 y 3

**Base:** el plazo toma como referencia la cuota vencida más antigua que siga impaga.

**Pregunta:** si esa cuota recibe un abono parcial, ¿los doce meses siguen contando desde su vencimiento original mientras quede saldo, o el abono reinicia el plazo? ¿La suspensión de mora afecta ese conteo?

**Ejemplo:** vence el 9 de enero de 2027 y recibe un abono pequeño en diciembre. ¿Sigue correspondiendo el pase el 9 de enero de 2028?

## 3. Cancelación de la cuota más antigua antes del pase — punto 1

**Pregunta:** si se cancela completamente la cuota más antigua antes de cumplir doce meses, ¿se usa el vencimiento de la siguiente cuota atrasada que siga pendiente para calcular el pase a judicial?

**Ejemplo:** la primera vence el 9 de enero de 2027 y la segunda el 8 de febrero. Si la primera se cancela antes del aniversario y la segunda sigue impaga, ¿el pase corresponde al 8 de febrero de 2028?

**Implementación actual:** toma la siguiente pendiente antes del pase; se consulta para confirmar la regla académica.

## 4. Abono tardío con varios vencimientos ya transcurridos — punto 3

**Base:** el abono se aplica primero a la más antigua y suspende solo la cuota que recibe dinero.

**Pregunta:** si se abona en marzo a una cuota de enero y el vencimiento de febrero ya pasó, ¿la pausa de enero dura hasta el siguiente vencimiento todavía futuro del cronograma? Si no, ¿qué fecha se utiliza?

**Ejemplo:** vencimientos el 9 de enero, 8 de febrero y 10 de marzo; abono a enero el 20 de febrero. ¿Su mora se reanuda el 11 de marzo?

## 5. Un abono que alcanza a más de una cuota — puntos 2 y 3

**Base:** prioridad de la más antigua y suspensión de la cuota que recibe un abono.

**Pregunta:** si un pago cancela la cuota de enero y deja un sobrante que cubre parcialmente febrero, ¿ese sobrante suspende también la mora de febrero hasta el siguiente vencimiento? ¿El excedente se distribuye automáticamente a las siguientes cuotas?

**Ejemplo:** enero debe S/ 330 y febrero S/ 320; se pagan S/ 350. Enero queda cancelada y febrero recibe S/ 20. ¿Febrero queda morosa, pero con nueva mora suspendida? Se busca confirmar la distribución; ya se aclaró que una cuota con saldo vencido conserva el rojo.

## 6. Varios abonos sobre la misma cuota — punto 3

**Pregunta:** si se hace otro abono mientras la cuota tiene mora suspendida, ¿se conserva la fecha de reanudación ya prevista? Y si se abona nuevamente después de reanudarse, ¿se abre otra suspensión hasta el siguiente vencimiento?

**Ejemplo:** abonos el 20 y 25 de enero; próximo vencimiento el 8 de febrero. ¿Ambos mantienen la reanudación el 9? Si se vuelve a abonar el 12 de febrero, ¿se pausa hasta el siguiente vencimiento del cronograma?

## 7. Redondeo de la mora compuesta — punto 3

**Base:** está confirmado el 1 % diario con capitalización; falta precisar el redondeo.

**Pregunta:** ¿se redondea cada cargo diario a dos decimales antes de calcular el siguiente día, o se conserva precisión interna y se redondea al mostrar o cobrar? Los resultados pueden diferir tras varios días.

## 8. Cuota antigua pagada y consulta histórica — puntos 1 y 2

**Base:** la cuota pagada del mes permanece visible; los préstamos totalmente pagados se consultan al buscarlos.

**Pregunta:** si hoy se cancela una cuota atrasada de un mes anterior y el préstamo aún tiene cuotas futuras, ¿esa cuota antigua desaparece inmediatamente del inicio y queda solo en búsqueda o historial, o debe permanecer visible durante el mes del cobro?

**Ejemplo:** se paga en marzo una cuota de enero y aún hay deuda futura. La pregunta es su permanencia en el inicio, no el color negro ya definido para pagadas.
