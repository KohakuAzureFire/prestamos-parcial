# Condiciones aclaradas — Sistema de préstamos

Fecha de revisión: 11 de diciembre de 2026.

Documento de apoyo para implementar y exponer las condiciones del sistema. Recoge el enunciado del examen y las respuestas que el estudiante transmitió durante la revisión del audio del profesor. No es una transcripción literal ni una verificación independiente del audio. Los ejemplos explican las reglas; no son citas textuales del docente.

Las condiciones están organizadas según los cuatro puntos del examen. Se distinguen las aclaraciones atribuidas al profesor, las decisiones de presentación del proyecto y lo que todavía falta confirmar. Las preguntas pendientes se mantienen en [Preguntas_profesor_prestamos.md](Preguntas_profesor_prestamos.md).

**Condición general de uso:** el estudiante precisó que la web es de uso interno para los trabajadores o asesores de la agencia. Los clientes no tienen acceso a la página ni una sesión propia. El asesor consulta la deuda, gestiona el registro y validación del cobro y entrega el comprobante; el cliente realiza el pago por el medio correspondiente y recibe su documento. Esto no define por sí solo permisos específicos por cargo ni agrega un quinto punto de evaluación.

## 1. Préstamos que deben aparecer inicialmente

- Mostrar inicialmente los préstamos de la sucursal del usuario con cuotas del mes actual, más los morosos.
- Un préstamo sin cuotas del mes ni atrasos aparece inicialmente desde el mes de su primer vencimiento. Si se otorga el 10 de diciembre y la primera cuota vence en enero, no aparece en el inicio de diciembre; aparece desde el 1 de enero.
- La cuota del mes continúa visible después de pagarse, aunque queden cuotas futuras. Se muestra como cuota pagada; eso no significa que todo el préstamo esté cancelado.
- Las cuotas del mismo préstamo pueden aparecer en filas separadas, con estados independientes. Por ejemplo, una cuota atrasada de octubre puede aparecer roja y la cuota de diciembre en otra fila con su propio estado. No se crean dos préstamos distintos.
- Los préstamos totalmente pagados, judiciales y de otras sucursales se muestran al buscarlos. Debe distinguirse una cuota mensual pagada de un préstamo totalmente pagado.
- **Criterio de presentación acordado para el proyecto:** al buscar por DNI, RUC o código, mostrar cuotas de meses anteriores y del mes de la fecha activa, sin adelantar cuotas de meses futuros. El cronograma completo se consulta en el detalle. Este ajuste de búsqueda fue solicitado por el estudiante; no se atribuye como una nueva aclaración del profesor.
- Sobre el pase a judicial, el estudiante indicó que a los doce meses el préstamo pasa automáticamente a ese estado y deja de aparecer en la pantalla inicial.
- Los judiciales siguen disponibles mediante búsqueda. «Desaparece» no significa que se eliminen los registros.
- **Precisión comunicada por el estudiante durante la conversación:** los doce meses se cuentan desde el vencimiento de la cuota más antigua que siga impaga, sea la primera, segunda u otra. No se espera al final del cronograma. Sigue pendiente precisar el efecto de los abonos parciales y de cancelar completamente esa cuota antes del pase.
- **Aclaración posterior del profesor comunicada por el estudiante:** al cumplir doce meses de atraso y pasar a judicial, deja de generarse nueva mora para todo el préstamo. Se conserva la deuda y la mora acumulada hasta ese momento.
- El plazo contractual no retrasa el pase: un préstamo de 50 cuotas con primera cuota impaga en enero de 2027 pasa a judicial en enero de 2028. No se espera a que venzan las 50 cuotas.

## 2. Colores y estados de las cuotas

- **Rojo — Morosa o judicial:** el estudiante ratificó que ambos estados usan rojo. El estado y color de una cuota con saldo vencido cuya nueva mora se suspende por un abono se reabrieron como consulta pendiente; no se dan por resueltos hasta responder la pregunta 2.1.
- **Amarillo — Vence hoy:** corresponde al vencimiento del día.
- **Verde — Vence esta semana:** corresponde al vencimiento de la semana actual; no es una ventana móvil de siete días.
- **Negro — Vigente o cuota pagada:** el estudiante ratificó que ambos usan negro. En vigentes, se conservan las alertas amarilla para hoy y verde para la semana actual. El pago de una cuota no cancela automáticamente las cuotas futuras.
- Si se cancela una cuota atrasada y queda otra pendiente de la semana actual, cada una puede mostrarse por separado con su propio estado.

**Presentación propuesta por el estudiante:**

- Agregar una columna «Estado» con una etiqueta ovalada que incluya texto y color.
- El uso de negro para cuotas vigentes fuera de su semana de vencimiento fue ratificado por el estudiante como color ya establecido; se distingue de las pagadas por el texto del estado.
- Textos propuestos: «Moroso», «Judicial», «Vence hoy», «Vence esta semana», «Cuota pagada» y «Vigente».
- Las etiquetas ovaladas son una decisión de diseño del proyecto; no deben presentarse como una instrucción literal del profesor.

## 3. Mora del 1 % diario y pagos parciales

**Cálculo de la mora:**

- El 1 % diario se aplica al importe completo de la cuota vencida. Ante la respuesta «todo», se interpretó capital más interés; la aclaración posterior confirmó que también se incluye la mora acumulada.
- La mora es acumulativa con capitalización diaria: la mora de días anteriores se incluye en la base del día siguiente.
- La mora comienza al día siguiente del vencimiento e incluye el día en que se realiza el pago.
- Sin abonos, la mora de cada cuota continúa acumulándose aunque cambie el mes o venzan otras cuotas. No se limita a treinta días.
- Desde el día del pase a judicial se detiene la generación de nueva mora de todas las cuotas, incluidas las que venzan después. Lo acumulado no se elimina y los abonos posteriores reducen el saldo.

**Ejemplos:**

- Una cuota de S/ 300 vencida el 9 de diciembre genera S/ 3 el día 10 y queda en S/ 303. El día 11 genera S/ 3,03 y queda en S/ 306,03.
- Si una cuota vence el 10 de enero y se paga el 13, corresponden los días 11, 12 y 13: tres días de mora.

**Abonos y suspensión:**

- El abono suspende la generación de nueva mora, pero no elimina la mora ya acumulada. La deuda acumulada se conserva, descontando el pago recibido.
- Cualquier importe positivo detiene automáticamente la nueva mora de la cuota que recibe el abono, incluso si solo cubre parte de la mora acumulada. No se indicó un mínimo superior a S/ 0,01.
- No se exige que el pago reduzca primero el capital para suspender la mora.
- Sobre la distribución del abono, el profesor fue referido con la explicación «como es acumulado, es el total». Se interpretó que el abono se descuenta del saldo total acumulado: si debe S/ 330 y abona S/ 100, quedan S/ 230.
- No se confirmó una prioridad contable entre mora, interés y capital.
- Si existen varias cuotas atrasadas, el pago se aplica primero a la más antigua. Si debe enero y febrero y el pago solo cubre parte de una cuota, se aplica a enero.
- La suspensión afecta únicamente a la cuota que recibe el abono. Las demás cuotas atrasadas siguen generando mora.
- Una nueva cuota que vence durante la suspensión genera su propia mora desde el día siguiente si no se paga. La suspensión de otra cuota del préstamo no la protege.
- **Pendiente de confirmación, pregunta 2.1:** se había registrado que suspender la mora conservaba el estado moroso y el rojo hasta cancelar el saldo vencido. Durante esta conversación se reabrió expresamente esa regla: falta confirmar si durante la suspensión continúa roja o pasa a negro. La suspensión de nuevos cargos y la conservación de la deuda acumulada sí están aclaradas.

**Reanudación:**

- La suspensión se vincula al siguiente vencimiento; no termina automáticamente el día 1 del mes siguiente.
- Aunque inicialmente se habló del «resto del mes», la aclaración posterior fue «fecha de vencimiento». Para la implementación debe prevalecer esta última aclaración.
- **Aclarado por el estudiante durante la conversación:** la mora del saldo pendiente se reanuda al día siguiente del próximo vencimiento. Si vence el 12 de febrero, se reanuda el 13; el día 12 todavía es el último día para pagar.
- **Pendiente:** si el abono corresponde a la última cuota o se realiza después de terminar el cronograma, no se ha definido otra fecha de vencimiento para terminar la suspensión. No se da por confirmado un plazo adicional de treinta días.

## 4. Medios de pago y comprobante

- El enunciado exige registrar pagos en efectivo, Yape o transferencia.
- Debe entregarse un comprobante al cliente mediante la atención del asesor; no se presupone acceso del cliente a la web.
- **Precisión del estudiante sobre la entrega:** el comprobante debe generarse con un formato preparado para su entrega e impresión. Durante la exposición no se imprimirá físicamente; se mostrará el documento generado. Se propone conservarlo como PDF descargable e imprimible, sin dar por resueltos su tipo ni el desglose requerido.
- **Aclaración del profesor comunicada por el estudiante:** se exige validar dinero real. Para la demostración, el dinero debe verse recibido y disponible en una cuenta de los integrantes, no solo como una operación simulada o un cobro pendiente de depósito posterior.
- **Precisión temporal comunicada por el estudiante:** el dinero debe recibirse y validarse durante la misma atención presencial y el mismo día. Se admite una espera de uno o dos minutos; no cumple trasladar la confirmación al día siguiente. Es un requisito de aceptación, no una garantía técnica ya verificada de una integración.
- **Regla precisada por el estudiante:** no se permiten cobros ni abonos registrados superiores a la deuda total pendiente. El límite se aplica también a la suma de los componentes de un pago mixto y debe volver a validarse al confirmar. Es una condición para el sistema; no afirma que la web pueda impedir una transferencia externa enviada directamente a la cuenta receptora.
- El registro y la validación se gestionan desde la sesión del asesor. No se está solicitando un portal de pagos para clientes.
- En la revisión de la pregunta sobre el comprobante de una amortización, el estudiante indicó que esa parte no fue detallada.
- No quedó confirmado que el comprobante deba desglosar mora, interés y capital, saldo pendiente o fecha de suspensión.
- Cualquier detalle adicional del comprobante debe identificarse como decisión del proyecto, salvo posterior indicación del docente.

## Apoyo para la exposición

Estas frases son paráfrasis para explicar las condiciones; no son citas textuales:

- «Según lo aclarado, mostramos por separado las cuotas del mismo préstamo para distinguir la atrasada de la cuota actual».
- «Aplicamos el 1 % diario incluyendo la mora acumulada del día anterior».
- «Un pago parcial detiene la nueva mora de esa cuota y no borra la deuda acumulada; su estado y color durante la suspensión se consultarán al profesor».
- «Aplicamos los pagos primero a la cuota atrasada más antigua».
- «La columna con etiquetas ovaladas es nuestra propuesta para mostrar los estados de forma legible».

Este documento registra condiciones para la evaluación académica; no afirma que el software ya las implemente o que se hayan validado mediante pruebas.

## Organización y decisiones técnicas del proyecto

Los documentos vigentes de esta carpeta son requisitos, sprint, contrato, condiciones aclaradas y preguntas pendientes. Los informes técnicos de cambios se consolidaron aquí; sus versiones anteriores permanecen en el historial de Git.

- Cartera: una fila por cuota; búsqueda limitada hasta el mes activo y cronograma completo en el detalle.
- Controles de demostración: selector de fecha compacto, limpieza con confirmación y revisión de fecha, cinco accesos por agencia. La limpieza conserva usuarios, agencias y configuración. La sesión mantiene autenticación, sesión única y cierre manual; se retiró el cierre por inactividad.
- Judicial: la implementación conserva el corte histórico de mora una vez producido; los abonos posteriores reducen deuda sin reactivarla. Antes del pase, usa la siguiente cuota pendiente si la anterior se cancela. Estos detalles de implementación no sustituyen las respuestas pendientes del profesor.
- Las migraciones conservan sus archivos en app/supabase/migrations. Las pruebas técnicas de estos cambios están en app/tests/controles-prueba.test.mjs, busqueda-mensual.test.mjs y judicial-mora.test.mjs. Esta consolidación documental no modifica código, base de datos ni reglas financieras.
