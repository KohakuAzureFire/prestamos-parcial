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

## 4. Registro presencial de pagos y entrega del comprobante

### 4.1. Combinación de medios y varias operaciones del mismo medio

**Pregunta:** ¿el asesor debe poder registrar el pago de una misma cuota combinando efectivo, Yape y transferencia, incluyendo varias operaciones del mismo medio durante una atención?

**Ejemplo:** para pagar S/ 300 en la agencia, el cliente entrega S/ 50 en efectivo, hace dos Yapes de S/ 50 y una transferencia de S/ 150. ¿Se debe admitir esa combinación?

### 4.2. Fecha del abono cuando la confirmación llega después

**Pregunta:** si el dinero se recibió en la cuenta de la agencia un día, pero el sistema obtiene la confirmación al día siguiente, ¿qué fecha se utiliza para registrar el abono, calcular la mora y emitir el comprobante?

**Ejemplo:** el banco acredita un pago el día 12 a las 11:59 p. m. y el sistema recibe su confirmación el día 13 a las 12:01 a. m. ¿El abono corresponde al día 12 o al 13?

### 4.3. Dinero recibido por encima de la deuda total

**Pregunta:** si por error llega más dinero que toda la deuda pendiente del préstamo, ¿el excedente debe devolverse, registrarse como saldo a favor o atenderse mediante otro procedimiento?

**Ejemplo:** al cliente le quedan S/ 80 de deuda total, pero durante la atención realiza dos pagos de S/ 50 y ambos llegan a la cuenta receptora. Se aplican S/ 80 al préstamo. ¿Qué debe hacerse con los S/ 20 restantes?

### 4.4. Tipo y contenido del comprobante

**Pregunta:** ¿se exige una constancia de pago del sistema o algún documento tributario específico? ¿Qué datos y desglose deben aparecer obligatoriamente: cliente, préstamo, cuotas atendidas, medios y referencias, importe abonado, capital, interés, mora, saldo restante, fecha, asesor y sucursal?

**Ejemplo:** el asesor registra un abono real de S/ 150 a una cuota con mora y entrega un PDF numerado que identifica al cliente, el préstamo, el importe, la fecha y los medios utilizados. ¿Eso cumple o debe incluir otro desglose o validación externa?

### 4.5. Comprobante para varias operaciones de un mismo cobro

**Pregunta:** cuando el cliente paga mediante varias operaciones durante una misma atención, ¿se entrega un comprobante por cada abono confirmado o puede emitirse uno conjunto con el detalle de las operaciones recibidas?

**Ejemplo:** el cliente hace dos Yapes de S/ 100 y una transferencia de S/ 100 para cubrir S/ 300. Solo los Yapes se confirman mientras está en la agencia. ¿El asesor entrega dos comprobantes o uno por los S/ 200 recibidos? Si la transferencia se confirma después, ¿se emite otro comprobante o se incorpora mediante un documento complementario?

### 4.6. Entrega del comprobante durante la atención

**Pregunta:** ¿el asesor debe entregar obligatoriamente un comprobante impreso o basta con entregarle al cliente el PDF por un medio digital?

**Ejemplo:** al terminar el cobro presencial, el asesor descarga el comprobante y se lo comparte al cliente. ¿Esa entrega digital cumple el enunciado o también debe imprimirse?
