# Examen final del sistema de préstamos

> Documento base de requisitos y decisiones técnicas. Las reglas provisionales históricas que contradigan las aclaraciones posteriores se consideran sustituidas por [Condiciones_aclaradas_profesor_prestamos.md](Condiciones_aclaradas_profesor_prestamos.md). Las dudas vigentes están exclusivamente en [Preguntas_profesor_prestamos.md](Preguntas_profesor_prestamos.md); las referencias antiguas a P01–P28 ya no son vigentes.

El asesor consulta rápidamente los préstamos de su sucursal y registra préstamos y amortizaciones. El trabajo actual se concentra en los puntos 1, 2 y 3: cartera, colores y mora. Se conserva el registro manual de pagos existente. Para el trabajo final, el punto 4 requiere movimientos reales de importes pequeños y confirmación automática; esa integración queda aplazada.

## Requisitos del profesor

1. Mostrar inicialmente préstamos de la sucursal del usuario vigentes en el mes actual más los morosos. Pagados, judiciales y préstamos de otras sucursales deben aparecer solo al buscarlos.
2. Morosos en rojo, vencimientos de la semana actual en verde, vencimientos de hoy en amarillo y pagados en negro. La semana es de lunes a domingo.
3. Mora del 1 % diario para deudas atrasadas. Amortizar parte de la deuda detiene la mora de ese mes; al siguiente vuelve a aplicarse al saldo.
4. Registrar pagos con efectivo, Yape o transferencia y entregar comprobante. Actualización del 15/12: Yape y transferencia por banca en línea (PagoEfectivo) se confirman automáticamente con Mercado Pago; el efectivo, manualmente. Detalle y pendientes en [Condiciones_aclaradas_profesor_prestamos.md](Condiciones_aclaradas_profesor_prestamos.md).

## Decisiones confirmadas con el usuario

- Las aclaraciones del 11/12 sustituyen mora simple, pausa a fin de mes, redondeo diario y judicial por meses calendario. Las cuotas completamente pagadas se ocultan del inicio. La integración de pagos reales del punto 4 queda aplazada.

- Menú con Préstamos y Registrar nuevo préstamo, además del cierre de sesión.
- Registro manual de DNI, RUC 10 o RUC 20, nombres y datos de empresa/representante. El flujo vigente no consulta APIs de verificación ni pide documentos adjuntos.
- Cronogramas nuevos con intervalos exactos de 30 días calendario. No se mantiene el mismo número de día del mes.
- Cartera con una fila por préstamo, coloreada según su cuota más urgente, con texto que identifica el estado; colores por cuota en el detalle.
- Atención en cinco sucursales: Chimbote, Trujillo, Chiclayo, Piura y Tumbes. Asesor y sucursal provienen de la sesión.
- Los cambios se entregan para revisión antes de aplicar Supabase y Vercel. No se crean operaciones ficticias en producción.

## Reglas vigentes tras las aclaraciones del 11 de diciembre

Sustituyen las reglas provisionales anteriores. Solo quedan las dos conformidades de `Preguntas_profesor_prestamos.md`: redondeo y fecha efectiva del pago. La definición completa y su procedencia están en `Condiciones_aclaradas_profesor_prestamos.md`.

| Tema | Regla vigente |
| --- | --- |
| Mes de inicio | Préstamos con alguna cuota en el mes calendario actual y préstamos morosos anteriores, solo de la sucursal del asesor. Excluye pagados y judiciales. |
| Búsqueda | Documento o código exacto incluye pagados, judiciales y otras sucursales. No judicial: cuotas hasta la fecha activa; judicial: también futuras. Detalle con cronograma completo. |
| Color de cada cuota | Vencida con saldo: rojo, incluso durante suspensión de mora. Vence hoy: amarillo. Otro vencimiento de esta semana: verde. Vigente fuera de semana o pagada: negro. No hereda el estado de otras cuotas. Pagadas fuera del inicio. |
| Semana entre meses | El filtro del mes se aplica primero. No se agrega una cuota del mes siguiente solo por estar en la misma semana. La búsqueda ordinaria también excluye cuotas posteriores a la fecha activa; el detalle conserva todo el cronograma. |
| Base y días de mora | 1 % diario compuesto sobre capital, interés y mora pendiente, desde el día siguiente al vencimiento hasta el día de pago inclusive; todos los días calendario. Corte global al pasar a judicial. |
| Redondeo | Precisión interna durante el tramo y redondeo a dos decimales al liquidar el importe monetario. No redondeo diario; no residuos invisibles tras cancelación. Conformidad del profesor pendiente. |
| Aplicación del abono | Cuota pendiente más antigua; primero mora, después interés y capital. Permite cubrir varias cuotas consecutivas. |
| Pausa | Cualquier abono positivo suspende nueva mora solo de la cuota que recibe dinero, hasta el siguiente vencimiento del ciclo de 30 días. Conserva mora anterior y estado moroso si queda saldo. |
| Reactivación | Al día siguiente del siguiente vencimiento del ciclo sobre todo el saldo restante, incluida mora anterior. Tras la última cuota se prolonga el ciclo de 30 días solo para delimitar pausa, sin crear cuotas ni intereses. |
| Judicial académico | 360 días desde la cuota pendiente más antigua; día 360 todavía pagable, pase el 361 si queda saldo. Un abono parcial no reinicia plazo; cancelar antes del pase usa la siguiente pendiente. Mora congelada de todo el préstamo desde el pase. |
| Fechas y errores | Zona de Perú. El cobro usa la fecha activa del sistema; no permite elegir otra fecha individual, editarlo ni anularlo después de confirmar. La confirmación sobre redondeo permanece en el MD de preguntas. |
| Datos anteriores | Preserva cuotas y cobros anteriores. No agrega mora retroactiva a préstamos de versiones anteriores. |

## Acceso e identidad

Solo un asesor activo con sesión vigente opera. Se conserva la sesión única y el cierre manual; el cierre por inactividad y su contador se habían retirado. No se muestran credenciales de prueba.

El registro manual valida estructura, longitud y unicidad. No certifica existencia de identidad, estado SUNAT, fallecimiento ni facultades de representación. No se crean verificaciones oficiales ficticias: se guarda como origen manual académico. El flujo manual no consulta verificaciones previas ni las usa para bloquear préstamos.

DNI: ocho dígitos; RUC: once, prefijo 10 o 20 y dígito verificador. Conserva ceros iniciales. Nombres de 2 a 100 caracteres y apellidos de 2 a 120, con letras, espacios y puntuación habitual; razón social de 2 a 200. DNI y RUC 10 comparten persona. Cada préstamo RUC 20 guarda su representante y sus datos originales; otro representante posterior no recibe deudas previas.

## Registro del préstamo

Cliente → Condiciones → Cronograma → Confirmar. Los datos se ingresan manualmente, sin botón de recuperar ficha ni autocompletado. Antes de confirmar, personas y empresa nuevas permanecen en memoria. Atrás conserva nombres, monto y plazo. Salir advierte del borrador sin confirmar.

Agencia y asesor provienen de la sesión. La fecha del préstamo se edita directamente, hasta la fecha activa del sistema. Monto positivo en soles, hasta dos decimales y diez dígitos enteros como rango técnico. Plazo de 1 a 60 cuotas y TEA fija del 30 %. Se retiran el cupo acumulado de S/ 10 000 y los bloqueos para nuevos préstamos por deudas, historial o verificaciones anteriores.

La confirmación guarda persona, empresa si corresponde, préstamo, identidad declarada y cuotas en una transacción. Repite validaciones de monto, plazo, fecha y documentos; un error revierte todo. No consulta cupo ni saldos anteriores. La clave permite reintentar sin duplicar y no puede reutilizarse para otra operación.

## Cronograma

Sistema francés, TEA 30 %, tasa por período `(1 + 0,30)^(30/360) − 1`, aproximadamente 2,210445 %. La última cuota ajusta el saldo a cero. Se preservan importes y fechas originales después de confirmar. No se añaden comisiones ni seguros.

| Fecha del préstamo | Vencimientos de ejemplo |
| --- | --- |
| 08/12/2026 | 07/01/2027, 06/02/2027, 08/03/2027 |
| 31/01/2028 | 01/03/2028, 31/03/2028, 30/04/2028 |

Confirmación e impresión conservan cinco columnas: número, vencimiento, cuota, interés y capital, con sus totales. Se retiran Saldo, Capital después del préstamo y el contrato Word. Los botones tienen una zona separada de la tabla. Los datos y cronogramas ya confirmados se conservan.

## Cartera y detalle

La pantalla inicial usa la fecha actual de Perú y distingue el mes calendario del período de 30 días del préstamo. Se actualiza al volver a la pestaña, buscar o pulsar Actualizar, sin recargas periódicas. Un único campo de búsqueda, sin desplegables de estado, sucursal ni tipo de cliente. Búsqueda exacta por DNI, RUC o código PR- de ocho hexadecimales.

La consulta explícita de otra sucursal conserva su origen. Los permisos de las tablas siguen limitados: una búsqueda global no abre la lectura indiscriminada de tablas. El detalle y las descargas requieren sesión; las constancias solo se entregan a la sucursal de origen o de cobro.

La cartera distingue monto prestado de deuda pendiente y mora. El detalle conserva capital e interés pendientes, pausas de mora, cuotas e historial de cobros. El pago se registra dentro del detalle; no hay una tercera sección en el menú.

## Pagos y trazabilidad

Admite importe positivo de hasta la deuda actual, con dos decimales. Valida fecha y huella de la cotización; si cambia el saldo o pasa el día exige actualizar antes de cobrar. El servidor repite controles y serializa las operaciones para impedir exceder deuda o duplicar cobros.

Cada abono conserva cuota, capital, interés, mora, fecha, importe, asesor, sucursal de cobro y referencia. No se editan ni eliminan abonos confirmados. El pago total del saldo ordinario y la mora liquida el préstamo. Un pago en otra sucursal no cambia el origen.

Efectivo, Yape y transferencia se registran como medios declarados. Yape/transferencia requieren referencia alfanumérica con guion o barra, de 4 a 80 caracteres. Es una demostración sin confirmación bancaria. La constancia interna conserva nombre, documento, agencia, medio y desglose de esa operación y permite descargar PDF. No es comprobante tributario.

## Fechas para la demostración

El asesor puede activar una fecha de pruebas compartida por las cinco sucursales. La pantalla identifica el modo activo y conserva la fecha real como referencia. Cartera mensual, semana, mora y cobros usan el mismo día. Sesión y timestamps de auditoría usan la hora real.

La fecha del préstamo es editable con reloj real o simulado, entre 2000 y la fecha activa del sistema. El cronograma parte de ella cada 30 días. Volver conserva fecha, monto y plazo. Cambiar la fecha global exige terminar o descartar el borrador.

Cada pago conserva fecha_operacion y la indicación de simulación, además de created_at real. La constancia y el historial muestran ambas fechas. No se puede cobrar antes de la fecha del préstamo. Los pagos anteriores conservan su fecha efectiva y sus importes.

La fecha global permite avanzar y retroceder entre 2000 y 2100, y volver a la fecha real incluso después de pagos futuros. Los saldos consideran los abonos hasta la fecha elegida, sin modificar pagos ni constancias. Para registrar nuevos cobros se mantiene la validación de no cobrar antes del último pago global. El modo usa la misma base académica y no borra ni separa sus registros.

Los cambios de reloj y las operaciones comparten bloqueo transaccional. Cada cambio incrementa una revisión: una cotización anterior se rechaza incluso si se vuelve al mismo día. El cliente debe actualizar antes de confirmar. Cambiar el reloj no recalcula cronogramas confirmados ni altera constancias.

Nombres de las cuentas académicas: Trujillo, Lucía Torres Valdivia; Chimbote, Carlos Mendoza Ramos; Chiclayo, Jorge Silva Paredes; Piura, María Fernández Ruiz; Tumbes, Pedro Castillo Vega. Solo se completan nombres vacíos; se conservan nombres personalizados, correos, claves, roles y sucursales.

## Historias de usuario y aceptación

### HU01 Acceder y cerrar sesión

- A01. Solo asesores activos operan; la sucursal se toma de la cuenta.
- A02. Conserva sesión única y cierre manual, sin cierre por inactividad.
- A03. Acceso por URL o RPC exige autorización; anon no puede confirmar préstamos ni abonos.
- A04. Cerrar o salir advierte si hay borrador y conserva lo confirmado.

### HU02 Registrar datos manuales

- A01. Permite DNI, RUC 10 y RUC 20 sin consultar proveedores externos.
- A02. Valida dígitos, longitudes, prefijo y dígito verificador, conservando ceros.
- A03. Ingresa datos manuales sin recuperar ficha y mantiene unicidad por DNI/RUC.
- A04. RUC 20 conserva representante por préstamo y no traslada deudas al cambiarlo.
- A05. No atribuye verificación oficial al dato manual; conserva trazabilidad del asesor.

### HU03 Confirmar un préstamo

- A01. Conserva tres pasos y permite volver sin perder datos.
- A02. Monto positivo con dos decimales, plazo entero 1–60 y tasa fija.
- A03. Permite nuevos préstamos sin cupo acumulado ni bloqueo por deudas o verificaciones previas.
- A04. No guarda altas nuevas antes de confirmar; fallo revierte la transacción completa.
- A05. Clave idempotente y controles repetidos en servidor; RPC antiguos no eluden el motor.

### HU04 Generar documentos

- A01. Fechas nuevas a intervalos de 30 días, con cambios de mes, año y bisiestos.
- A02. Capital amortizado suma el monto y la última cuota termina en cero.
- A03. Cronograma original no cambia al consultar o pagar.
- A04. Permite imprimir el cronograma original sin crear operaciones; la constancia del cobro se descarga por separado.

### HU05 Consultar cartera

- A01. Inicio combina cuotas pendientes del mes y morosas anteriores de la sucursal; oculta cuotas pagadas y préstamos judiciales.
- A02. Mes desde el día 1 hasta el último y semana de lunes a domingo.
- A03. Un campo de búsqueda recupera pagados, judiciales y coincidencias de otras sucursales.
- A04. Sin documento/código no se explora cartera ajena; se mantiene RLS de tablas.
- A05. Un resultado vacío informa sin mostrar otra identidad.

### HU06 Reconocer colores

- A01. Cada cuota vencida aparece roja; otra cuota del mismo préstamo conserva su propio color.
- A02. Cada cuota que vence hoy aparece amarilla y las otras de la semana verdes, sin heredar el rojo de otra cuota.
- A03. Negro identifica vigente o pagada; las pagadas permanecen en detalle/historial y búsqueda, fuera del inicio.
- A04. Los colores incluyen texto accesible y cambian con fecha y pagos.

### HU07 Registrar amortizaciones

- A01. Importe válido, sin sobrepago, aplicado a cuotas antiguas en el orden documentado.
- A02. Mora al 1 % diario compuesto sobre saldo total, incluida mora previa, desde el día siguiente; precisión interna y liquidación a céntimos.
- A03. Cualquier abono positivo conserva mora previa y pausa nueva mora de esa cuota hasta el siguiente vencimiento del ciclo.
- A04. Reactiva al día siguiente del vencimiento sobre todo el saldo restante; otras cuotas siguen independientes y última cuota mantiene ciclo de 30 días.
- A05. Cada abono reduce los conceptos que cubre; el pago total deja saldo cero.
- A06. Huella y fecha impiden cobrar una cotización obsoleta; reintento no duplica.
- A07. Abonos inmutables y cobro cruzado con origen y responsables conservados.

### HU08 Emitir constancia y registrar medio en demostración

- A01. Permite efectivo, Yape y transferencia declarados; exige referencia cuando corresponde.
- A02. Advierte que no verifica ni ejecuta transacciones bancarias.
- A03. Constancia conserva identidad, importe, cuota, capital, interés, mora y medio del cobro.
- A04. PDF recuperable solo por sucursal de origen o cobro, sin crear otro pago.

### HU09 Controlar fechas de pruebas y reconocer al asesor

- A01. El reloj de pruebas es compartido, exige asesor activo y no cambia la hora de seguridad.
- A02. Permite elegir la fecha del préstamo con reloj real o simulado; valida rango y cronograma cada 30 días.
- A03. Cartera, mora y pagos usan la fecha activa; comprobantes conservan fecha efectiva y registro real.
- A04. Cambiar el reloj invalida cotizaciones previas y rechaza cambios concurrentes desactualizados.
- A05. Impide retroceder antes del último pago y cobrar antes de la fecha del préstamo.
- A06. Completa nombres vacíos de las cinco cuentas sin modificar sus credenciales ni nombres personalizados.

## Rendimiento del flujo del examen

Se conservan los cuatro puntos del examen: cartera mensual y búsqueda de excepciones, colores, mora con amortizaciones y constancia con medios declarados. La optimización no cambia importes, cuotas, fechas confirmadas ni decisiones pendientes del profesor.

El panel obtiene asesor, sucursal, reloj y vencimiento de sesión en una consulta por petición. El proxy verifica el JWT y renueva cookies; cada RPC comprueba asesor activo, sesión única y permisos. Se evita consultar la sesión otra vez antes de cargar cada pantalla. No se cachean identidades ni saldos entre usuarios.

La lista filtra candidatos y calcula cada resumen una vez. Se elimina la consulta al historial entre Cliente y Condiciones y al confirmar. La búsqueda mantiene pagados, judiciales y otras sucursales. No se crean verificaciones de identidad por cada préstamo manual ni se mantienen índices duplicados.

El SDK de Supabase y el generador PDF se cargan al operar o descargar. La cartera conserva actualización al volver a la pestaña, buscar o pulsar Actualizar; no hay recargas periódicas. La sesión solo envía actividad real, como máximo una vez por minuto. Los permisos se verifican en el servidor.

En Chromium local, la cartera pasó de 208 014 a 140 555 bytes de JavaScript comprimido inicial. Cliente a Condiciones pasó de una consulta a ninguna y de 230 a 63 ms, con 120 ms de latencia simulada por consulta. En PostgreSQL aislado, confirmar dejó de recorrer las 1 200 cuotas de veinte préstamos previos. Son pruebas con datos ficticios; no garantizan el mismo tiempo en Internet.

## Verificación y publicación

Las pruebas automatizadas usan datos ficticios y PostgreSQL aislado. El modo académico de la aplicación permite controlar las fechas de la demostración sin modificar la hora de seguridad. Cubren mes/semana, varios atrasos, pausa y reactivación, judicial a doce meses, pagos cruzados, claves, permisos y rollback. No usan producción.

Las reglas provisionales de mora deben contrastarse con el profesor. La migración retira cupo y bloqueos para nuevos préstamos y permite fecha manual; no cambia filas existentes. Se verifican código, esquema y despliegue.


## Detalle de cuotas y pagos

Por cuota se muestra vencimiento, importe original, mora generada (pagada más pendiente), total abonado, saldo a pagar y estado. Los abonos incluyen solo lo aplicado a esa cuota hasta la fecha activa. Un abono que solo cubre mora también se identifica como parcial si queda saldo. En la cartera, «Saldo pendiente» suma el total pendiente de las cuotas mostradas del préstamo, mora adeudada incluida. El estado conserva la fecha de suspensión cuando corresponde. El desglose se consulta en «Ver detalle».
