# Consultas pendientes para el profesor — Sistema de préstamos

Actualizado: 10 de diciembre de 2026.

Las preguntas anteriores se retiraron de esta lista tras las aclaraciones conversadas. Este documento conserva solo las dudas pendientes y se actualizará conforme avance la revisión.

## 1. Día exacto de reanudación de la mora después de un abono

Ya se aclaró que la mora del saldo vuelve a generarse en relación con el siguiente vencimiento, no automáticamente el primer día del siguiente mes.

**Pregunta:** Si el cliente abona el 25 de enero y el siguiente vencimiento es el 12 de febrero, ¿la mora del saldo anterior se reanuda el mismo 12 de febrero o desde el 13?

**Motivo:** La generación inicial de mora empieza al día siguiente del vencimiento. Falta precisar si esa misma regla se aplica a la reanudación de un saldo cuya mora estaba suspendida.

## 2. Pago de la primera cuota antes de cumplir doce meses de atraso

**Ya aclarado:** si la primera cuota sigue impaga doce meses, el préstamo pasa a judicial, deja de aparecer en inicio y deja de generar nueva mora. Los préstamos judiciales siguen disponibles mediante búsqueda y conservan la deuda acumulada.

**Pregunta pendiente:** si el cliente cancela completamente la cuota atrasada más antigua antes de que cumpla doce meses y todavía debe otras cuotas, ¿los doce meses se cuentan desde el vencimiento de la siguiente cuota atrasada pendiente?

**Ejemplo:** la primera cuota vence el 9 de enero de 2027 y la segunda, el 8 de febrero de 2027. Si la primera se paga completamente antes del 9 de enero de 2028 y la segunda sigue impaga, ¿el pase a judicial corresponde al 8 de febrero de 2028?

El sistema conserva este criterio para cuotas pagadas antes del pase. Una vez que el préstamo ya es judicial, un abono posterior no reactiva la mora ni lo devuelve automáticamente al inicio; este es el criterio de implementación para conservar el corte histórico.
