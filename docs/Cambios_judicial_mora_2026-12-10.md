# Detención de mora al pasar a judicial

## Regla aclarada

Si una cuota continúa impaga durante doce meses desde su vencimiento, el préstamo pasa a judicial. Un plazo de 50 cuotas no demora ese pase. Desde el día del cambio no se genera nueva mora para ninguna cuota del préstamo. La deuda y la mora acumuladas hasta el día anterior se conservan. Los judiciales siguen ocultos en inicio y consultables mediante búsqueda.

## Implementación

- La migración agrega funciones internas de cálculo y reemplaza el resumen financiero. No cambia cuotas originales, abonos, comprobantes ni la fecha de pruebas.
- El cálculo financiero procesa los abonos hasta la fecha consultada, pero genera mora únicamente antes de la fecha del pase a judicial.
- La fecha se obtiene del saldo histórico de las cuotas al cierre del día anterior a su aniversario. Una cuota cancelada antes de cumplir el año no origina el pase.
- Una vez producido el pase, pagar posteriormente la cuota que lo originó no elimina el corte ni reactiva la mora. Se conserva judicial mientras quede deuda; al cancelar todo, el estado pasa a pagado. Esto evita que mover la cuota pendiente más antigua vuelva a generar cargos.
- Las cuotas futuras conservan su capital e interés contractual, sin nuevos cargos de mora después del pase. El cronograma y su número de cuotas no cambian.
- El detalle muestra la fecha de detención y la búsqueda identifica la mora detenida.
- El retroceso de fechas de prueba sigue mostrando el estado histórico correspondiente a ese día. No altera abonos ni comprobantes.
- El nuevo resumen invalida cotizaciones antiguas: si había un formulario de pago abierto, se debe actualizar antes de cobrar.

## Ejemplo

Primera cuota impaga con vencimiento el 9 de enero de 2027:

- 8 de enero de 2028: moroso; último día que genera mora.
- 9 de enero de 2028: judicial; ya no genera mora nueva.
- Febrero de 2028 y meses posteriores sin pagos: misma mora y misma deuda total.
- Un abono posterior reduce la deuda sin reactivar la mora. No se elimina la deuda por pasar a judicial.

## Precisión pendiente

Se mantiene la consulta al profesor sobre qué fecha tomar si la cuota más antigua se paga antes de cumplir los doce meses y quedan otras atrasadas. No se cambia el criterio actual de tomar la siguiente cuota pendiente. El día de reanudación de una pausa ordinaria también sigue pendiente de confirmación; es independiente de la detención definitiva por judicial.

## Verificación

La prueba `judicial-mora.test.mjs` usa PostgreSQL efímero, con sesiones y migraciones actuales, y comprueba los límites, pagos posteriores, cincuenta cuotas, bisiesto, lectura histórica, búsqueda y conservación de datos. No registra operaciones en el proyecto real.
