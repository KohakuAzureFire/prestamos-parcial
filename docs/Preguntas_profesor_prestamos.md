# Preguntas para el profesor — Sistema de préstamos

## 1. Préstamos que deben aparecer inicialmente

### 1.1. Abono parcial y plazo para pasar a judicial

**Pregunta:** si la cuota vencida más antigua recibe un abono parcial, ¿los doce meses para pasar a judicial siguen contando desde su vencimiento original mientras quede saldo, o se cuentan desde el último abono?

**Ejemplo:** una cuota vence el 9 de enero de 2027 y recibe un abono parcial en diciembre de 2027. Si todavía queda saldo, ¿el préstamo pasa a judicial el 9 de enero de 2028?

### 1.2. Cuota antigua pagada durante el mes actual

**Pregunta:** si se cancela una cuota atrasada de un mes anterior y el préstamo todavía tiene cuotas futuras, ¿esa cuota antigua desaparece del inicio o permanece visible durante el mes en que se pagó?

**Ejemplo:** en marzo se cancela una cuota de enero y todavía quedan cuotas futuras. ¿La cuota de enero queda solamente en búsqueda o historial, o sigue apareciendo en el inicio de marzo?

### 1.3. Pago el día en que se cumplen doce meses de atraso

**Pregunta:** si se cancela la cuota más antigua justo el día en que cumple doce meses de atraso, ¿todavía se evita el pase a judicial o el cambio ya se aplica desde el inicio de ese día?

**Ejemplo:** una cuota vence el 9 de enero de 2027 y se cancela el 9 de enero de 2028, quedando otras cuotas pendientes con menos de doce meses de atraso. ¿Ese préstamo ya debe aparecer como judicial al buscarlo?

### 1.4. Visibilidad de una cuota antigua con mora suspendida

**Pregunta:** si un abono parcial suspende la mora de una cuota de un mes anterior y se determina que durante esa pausa deja de considerarse morosa, ¿su saldo pendiente sigue apareciendo en la pantalla inicial o solamente mediante búsqueda?

**Ejemplo:** la última cuota de un préstamo venció en enero y en febrero todavía debe S/ 330. El cliente abona S/ 0,01 y quedan S/ 329,99 con nueva mora suspendida. Si durante la suspensión esa cuota deja de considerarse morosa, ¿la deuda de enero sigue visible en el inicio de febrero o hay que buscarla para verla?

## 2. Colores y estados

### 2.1. Color de una cuota con mora suspendida por un abono parcial

**Pregunta:** si un cliente realiza un abono parcial que suspende la generación de nueva mora, ¿la cuota pasa a negro durante la suspensión o sigue roja como morosa hasta cancelar todo el saldo vencido?

**Ejemplo:** una cuota vencida tiene una deuda total acumulada de S/ 330. El cliente abona S/ 0,01, se suspende la nueva mora y quedan S/ 329,99 pendientes. Mientras dure la suspensión, ¿esa cuota debe mostrarse negra o roja?

## 3. Mora del 1 % diario y pagos parciales

### 3.1. Abono parcial de la última cuota

**Pregunta:** si se abona parcialmente la última cuota y ya no existe otro vencimiento, ¿hasta qué fecha se suspende la mora y desde qué día vuelve a generarse sobre el saldo?

**Ejemplo:** la última cuota vence el 10 de marzo y recibe un abono parcial el 15. ¿En qué fecha vuelve a generar mora el saldo pendiente?

### 3.2. Nuevo abono en la fecha que termina una suspensión

**Pregunta:** si se vuelve a abonar a una cuota atrasada el mismo día del vencimiento que terminaba su suspensión, ¿la mora del saldo se reanuda al día siguiente o el nuevo abono extiende la suspensión hasta el vencimiento posterior?

**Ejemplo:** una cuota de enero tiene mora suspendida hasta el vencimiento del 8 de febrero. Si recibe otro abono parcial el mismo 8, ¿la mora vuelve el 9 de febrero o después del siguiente vencimiento de marzo?

### 3.3. Redondeo de la mora compuesta

**Pregunta:** ¿la mora diaria se redondea a dos decimales antes de calcular el día siguiente, o se conserva toda la precisión y se redondea únicamente al mostrar o cobrar?

**Ejemplo:** una cuota de S/ 100,40 acumula dos días de mora del 1 %. ¿Cada incremento diario se redondea primero a céntimos o se calcula todo con decimales y se redondea al final?

### 3.4. Distribución del sobrante y cuotas futuras

**Pregunta:** cuando un pago cancela la cuota más antigua, ¿el sobrante se aplica automáticamente a las siguientes cuotas pendientes? Si alcanza cuotas que aún no vencen, ¿se permite adelantarlas y se mantienen sus importes originales, o corresponde reducir capital y recalcular el cronograma?

**Ejemplo:** las cuotas vencidas suman S/ 330 y el cliente paga S/ 1 000, teniendo todavía diez cuotas futuras. ¿Cómo se aplican los S/ 670 restantes y qué ocurre con el cronograma?

### 3.5. Abono antes del vencimiento

**Pregunta:** si se abona parcialmente una cuota antes de que venza y después no se completa, ¿el saldo genera mora desde el día siguiente de su vencimiento o ese abono anticipado también suspende la mora hasta el vencimiento posterior?

**Ejemplo:** una cuota de S/ 300 vence el 9 de enero. El cliente abona S/ 100 el 5 y no paga más. ¿Los S/ 200 generan mora desde el 10 de enero o quedan suspendidos hasta el siguiente vencimiento?

### 3.6. Vencimiento en domingo o feriado

**Pregunta:** si una cuota vence en domingo o feriado, ¿se mantiene esa fecha como último día para pagar sin mora o se permite pagar hasta el siguiente día hábil?

**Ejemplo:** una cuota vence un domingo y se paga el lunes. ¿Corresponde un día de mora o el pago todavía está dentro del plazo?

## 4. Registro de pagos y entrega del comprobante

### 4.1. Combinación de medios y varias operaciones del mismo medio

**Pregunta:** ¿el asesor debe poder registrar el pago de una misma cuota combinando efectivo, Yape y transferencia, incluyendo varias operaciones del mismo medio en un solo cobro?

**Ejemplo:** para pagar S/ 300, el cliente entrega S/ 50 en efectivo, hace dos Yapes de S/ 50 y una transferencia de S/ 150. ¿El sistema debe permitir registrar esa combinación como un cobro?

### 4.2. Pagos realizados por otras personas

**Pregunta:** ¿se permite pagar la deuda de un cliente desde cuentas de otras personas? Si se permite, ¿debemos registrar quién realizó cada operación y a nombre de quién se entrega el comprobante?

**Ejemplo:** una cuota de Mauricio se paga con un Yape suyo, otro de su madre y una transferencia de un tercero. ¿Se acepta y el comprobante se emite a nombre de Mauricio, de quienes enviaron el dinero o debe identificar a ambos?

### 4.3. Confirmación parcial de un pago mixto

**Pregunta:** si un cobro tiene varias operaciones y solo algunas se confirman, ¿cada importe recibido debe aplicarse inmediatamente como abono parcial o debe permanecer recibido pendiente de aplicación hasta completar el total solicitado? ¿Desde cuál de esos momentos se considera realizado el abono para suspender la mora?

**Ejemplo:** se pretende pagar S/ 300 mediante tres operaciones de S/ 100. Dos se confirman y la tercera falla o queda pendiente. ¿Los S/ 200 recibidos reducen la deuda y suspenden la nueva mora de la cuota afectada inmediatamente, aunque el cliente no complete la tercera operación?

### 4.4. Fecha del pago cuando la confirmación llega después

**Pregunta:** para aplicar el abono y calcular la mora, ¿se utiliza la fecha de la operación exitosa informada por el banco o proveedor, la fecha en que el dinero estuvo disponible en la cuenta receptora o la fecha en que el sistema recibió la confirmación?

**Ejemplo:** el banco informa que un pago se realizó y quedó recibido el día 12 a las 11:59 p. m., pero la web recibe la confirmación el día 13 a las 12:01 a. m. ¿El abono corresponde al día 12 o al 13 y qué fecha debe figurar en el comprobante?

### 4.5. Operaciones recibidas antes de iniciar el registro del cobro

**Pregunta:** ¿el asesor debe poder localizar y vincular Yapes o transferencias que el cliente ya envió directamente a la cuenta receptora, o debe generar previamente una solicitud de cobro en la web para que el sistema pueda validar la operación?

**Ejemplo:** el cliente llega y dice que transfirió S/ 100 hace diez minutos. ¿El asesor puede localizar y validar ese ingreso real para aplicarlo al préstamo o debía haber generado previamente una solicitud de cobro?

### 4.6. Dinero recibido por encima de la deuda total

**Pregunta:** si se recibe más dinero que toda la deuda pendiente del préstamo, ¿qué tratamiento debe darse al excedente: devolución, saldo a favor u otro procedimiento? ¿El comprobante debe distinguir lo recibido, lo aplicado a deuda y lo pendiente de devolver?

**Ejemplo:** quedan S/ 80 para liquidar el préstamo, pero llegan dos pagos reales de S/ 50 antes de que el asesor vea actualizado el saldo y comunique al cliente que la deuda quedó cubierta. ¿Qué se hace con los S/ 20 que exceden la deuda total?

### 4.7. Comisiones de la pasarela o del medio de pago

**Pregunta:** si el cliente paga un importe y el proveedor descuenta una comisión al receptor, ¿la deuda se reduce por todo lo pagado por el cliente o por el importe neto recibido? ¿Quién debe asumir esa diferencia?

**Ejemplo:** el cliente paga S/ 100 y una comisión hipotética de S/ 3 deja S/ 97 disponibles para la agencia. ¿Se registra un abono de S/ 100 o de S/ 97 y cómo se refleja la diferencia en el comprobante?

### 4.8. Validación de los pagos en efectivo

**Pregunta:** para efectivo, ¿es suficiente que el asesor confirme haber recibido físicamente el dinero y el sistema registre al responsable, o se exige algún control adicional antes de aplicar el abono y emitir el comprobante?

**Ejemplo:** el cliente entrega S/ 100 en billetes en ventanilla. ¿La confirmación del asesor permite registrar inmediatamente el pago o debe intervenir otro trabajador o registrarse un depósito en una cuenta?

### 4.9. Una operación para varios préstamos

**Pregunta:** ¿un solo Yape o transferencia puede distribuirse entre varios préstamos del mismo cliente, o cada préstamo debe cobrarse mediante operaciones independientes? Si se permite repartir, ¿el asesor puede indicar cuánto corresponde a cada préstamo?

**Ejemplo:** el cliente tiene dos préstamos y envía una transferencia de S/ 200 para abonar S/ 120 a uno y S/ 80 al otro. ¿Se admite ese reparto conservando una sola operación bancaria de origen?

### 4.10. Corrección de un pago confirmado

**Pregunta:** si un pago real confirmado se aplica por error al préstamo equivocado, ¿debe permitirse corregir su asignación? ¿Quién puede hacerlo y cómo se corrige el comprobante sin borrar el ingreso original ni contabilizarlo dos veces?

**Ejemplo:** una transferencia real de S/ 100 para el préstamo A se registra por error en el préstamo B. El cliente ya recibió el comprobante. ¿Se permite trasladar el abono, anular su aplicación y emitir un documento corregido, o se exige otro procedimiento?

### 4.11. Tipo de comprobante exigido

**Pregunta:** ¿el comprobante que debemos entregar es una constancia de pago emitida por el sistema o se exige algún documento tributario específico con validación externa?

**Ejemplo:** después de confirmar un pago real de S/ 100, el sistema genera un PDF numerado con los datos de la operación. ¿Eso cumple lo solicitado o debe emitirse otro tipo de documento?

### 4.12. Comprobante de pagos mixtos y parciales

**Pregunta:** ¿se entrega un comprobante por cada abono confirmado o uno conjunto por el cobro mixto? Si parte del cobro sigue pendiente, ¿qué documento se entrega por el dinero que ya se recibió?

**Ejemplo:** un cobro previsto de S/ 300 incluye dos Yapes de S/ 100 confirmados y una transferencia de S/ 100 pendiente. ¿El cliente recibe dos comprobantes, uno por S/ 200 y otro cuando llegue el resto, o un documento conjunto que distinga importes confirmados y pendientes?

### 4.13. Datos y desglose obligatorio del comprobante

**Pregunta:** ¿qué datos debe contener obligatoriamente el comprobante: cliente y documento, préstamo y cuotas atendidas, importe recibido y aplicado, medios y referencias de cada operación, fecha, asesor, sucursal, saldo restante y desglose de capital, interés y mora?

**Ejemplo:** un abono de S/ 150 cubre parte de una cuota con mora acumulada y se paga con efectivo y Yape. ¿Basta identificar cliente, préstamo, total y medios, o debe detallarse cuánto corresponde a cada concepto y cuánto queda pendiente?

### 4.14. Forma de entrega del comprobante

**Pregunta:** ¿basta que el asesor descargue o imprima el comprobante para entregárselo al cliente, o debe poder enviárselo desde el sistema por un canal digital específico? ¿Debe poder recuperarlo para entregar una copia después?

**Ejemplo:** el asesor registra un pago confirmado y el cliente solicita su comprobante por WhatsApp. ¿Basta que el asesor descargue el PDF y lo comparta por su cuenta o se exige un botón de envío integrado? El cliente recibe el documento sin ingresar a la web.

### 4.15. Pago recibido sin validación automática disponible

**Pregunta:** si el dinero ya aparece recibido en la cuenta de la agencia, pero la validación automática no está disponible, ¿el pago debe permanecer pendiente hasta recuperarse el servicio o se permite una verificación manual autorizada? Si se permite, ¿quién la realiza y qué constancia debe quedar?

**Ejemplo:** el cliente realizó un Yape real y el receptor ve el ingreso en su cuenta, pero el sistema aún no puede comprobarlo automáticamente. ¿El asesor debe esperar o puede validar el movimiento recibido y registrar el abono mediante un procedimiento autorizado?
