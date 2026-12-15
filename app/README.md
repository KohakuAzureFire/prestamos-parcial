# Sistema de préstamos para el examen final

Versión de trabajo actualizada el 12 de diciembre de 2026. Cubre cartera mensual, colores, mora con amortizaciones y pagos con comprobante. Los pagos digitales (Yape, transferencia por banca en línea, tarjeta y QR) se confirman automáticamente con Mercado Pago; el efectivo se confirma manualmente. Requisitos y precisiones: [REQUISITOS.md](../docs/REQUISITOS.md) y [Word](../docs/Sprint_1_Sistema_Prestamos.docx). Pruebas: [tests/README.md](tests/README.md).

## Preparar el proyecto

Node.js 24. Desde `app`, ejecutar `npm.cmd ci`, después `npm.cmd run dev`. Verificar con `npm.cmd run lint` y `npm.cmd run build`.

Variables necesarias en `app/.env.local`: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. No versionar ese archivo. La aplicación de registro manual no necesita Decolecta, API Perú ni una clave de firma externa. No borrar credenciales del entorno publicado antes de coordinar la actualización; los módulos históricos permanecen en el repositorio.

Se actualiza Next.js y eslint-config-next de 16.4.1 a 16.4.6 y las dependencias transitivas corregibles mediante npm audit. Por eso hay que ejecutar npm ci aunque ya exista node_modules. Mantener el package-lock entregado; no regenerarlo con versiones diferentes.

## Recorrido vigente

El menú contiene Préstamos y Registrar nuevo préstamo. Registro: DNI, RUC 10 o RUC 20 y datos manuales → Condiciones → Cronograma → Confirmar. No se ofrece recuperar ficha ni autocompletado; el asesor completa los datos manualmente. No hay documentos adjuntos ni consultas a proveedores. Cambiar o recuperar datos no guarda altas nuevas; Atrás conserva condiciones y personas. Confirmar registra todo o revierte todo.

El sistema valida formato y unicidad, sin afirmar existencia del DNI/RUC, estado SUNAT ni poderes legales. La fuente se identifica como registro manual académico. Cada préstamo RUC 20 conserva al representante que lo solicitó. El registro vigente no aplica cupo acumulado ni bloqueos por deuda previa.

Las cuotas nuevas vencen cada 30 días desde la fecha del préstamo. TEA 30 %, sistema francés y tasa equivalente por período `(1 + 0,30)^(30/360) − 1`. Los contratos y cronogramas anteriores no cambian. La plantilla Word histórica se conserva para regresión, fuera de las rutas publicadas.

## Cartera y cobros

Inicio muestra cuotas pendientes del mes calendario y morosas anteriores de la sucursal actual; oculta cuotas totalmente pagadas. Oculta liquidaciones y judiciales. Un campo de documento/código exacto permite buscarlos, incluyendo todas las sucursales y estados. No hay desplegables de filtros. Otra sucursal exige búsqueda exacta; no se abre su cartera indiscriminadamente.

Color por cuota: rojo al estar vencida con saldo, amarillo al vencer hoy y verde para otros vencimientos de la semana lunes–domingo. Las filas son blancas y se separan por préstamo. El distintivo y la franja lateral indican el estado. Vigentes fuera de semana: distintivo blanco con borde gris. Pagadas: negro con texto blanco, ocultas del inicio. Al pasar a judicial, el préstamo se muestra como «Moroso» con la indicación «Judicial · Mora detenida». Cada cuota mantiene el color correspondiente a su propia situación. Suspender nueva mora con un abono conserva el rojo. Primero se aplica la selección mensual. El detalle separa cuota, interés, capital, mora y pagos; el registro de abonos está dentro del detalle.

El servidor conserva una cotización con huella y fecha. Un saldo o día cambiado exige actualizar. Los cobros son transaccionales e idempotentes. Efectivo, Yape y transferencia son medios declarados; los dos últimos requieren referencia. Se confirma recepción del dinero y se emite constancia interna PDF con desglose. No valida ni ejecuta transacciones bancarias.

## Mora vigente — aclaraciones del 11 de diciembre

Fuente: [Condiciones aclaradas](../docs/Condiciones_aclaradas_profesor_prestamos.md). Las dos confirmaciones pendientes se conservan en [Preguntas](../docs/Preguntas_profesor_prestamos.md).

- 1 % diario compuesto sobre capital, interés y mora acumulada pendientes de cada cuota.
- Comienza al día siguiente del vencimiento, incluye día del cobro y todos los días calendario. Conserva precisión interna; redondea al liquidar el importe a cobrar. Un pago total no deja fracciones invisibles.
- Abono primero a cuota más antigua; dentro de ella, mora, interés y capital.
- Cualquier abono positivo pausa la nueva mora de la cuota que lo recibe hasta el siguiente vencimiento del ciclo; conserva mora acumulada y rojo si queda saldo.
- Reactiva al día siguiente del siguiente vencimiento sobre todo el saldo, incluida mora anterior. Tras la última cuota se prolonga el ciclo de 30 días sin crear cuotas ni intereses.
- Judicial académico: 360 días desde la cuota pendiente más antigua; último día pagable el 360, pase el 361. El abono parcial no reinicia plazo. El pase congela nueva mora de todo el préstamo; pagos posteriores no la reactivan.
- Los cobros usan la fecha activa del sistema; no se elige otra fecha individual ni se edita/anula un cobro confirmado. No se cobra mora retroactiva a préstamos anteriores a esta versión.

## Fechas de pruebas y nombres

El control superior permite elegir una fecha simulada compartida por las cinco sucursales. El reloj real y la seguridad de sesión no se alteran. Cartera, mora, capital y pagos usan la fecha activa. La fecha del préstamo se puede editar con reloj real o simulado, desde 2000 hasta el día activo; Atrás conserva fecha/monto/plazo. No se admite cambiar el reloj con un borrador pendiente.

Cada pago conserva fecha_operacion, fecha_simulada y created_at real. Historial y constancia muestran las dos fechas. Permite avanzar y retroceder entre 2000 y 2100, además de volver a la fecha real aunque existan pagos posteriores. Los pagos conservan sus fechas y constancias; los saldos consideran los abonos hasta la fecha elegida. Para registrar nuevos cobros se debe volver al menos a la fecha del último pago global. No se puede cobrar antes del préstamo. El modo usa la misma base académica; no borra datos ni crea un entorno separado.

El cambio del reloj y los cobros/préstamos comparten el bloqueo transaccional. Una revisión invalida cotizaciones aunque se vuelva al mismo día. El reloj no cambia cronogramas ni comprobantes confirmados. Cada préstamo conserva la indicación de que se registró en pruebas.

La migración completa solo nombres vacíos: Lucía Torres Valdivia (Trujillo), Carlos Mendoza Ramos (Chimbote), Jorge Silva Paredes (Chiclayo), María Fernández Ruiz (Piura) y Pedro Castillo Vega (Tumbes). Conserva nombres personalizados, claves, correos y sucursales.

## Flujo mínimo del examen

Se conservan cartera mensual y morosos de la sucursal, búsqueda de excepciones, colores, mora con amortizaciones y cobros con efectivo/Yape/transferencia y constancia PDF. Se mantiene el registro manual DNI/RUC y el reloj de pruebas.

Se retiran de Next las secciones anteriores de clientes, solicitudes, representaciones y configuración; las APIs de RENIEC/SUNAT/certificados/solicitudes y el contrato Word. También 25 componentes antiguos y sus estilos. El generador histórico de contratos y los snapshots de endpoints bajo tests/historico solo sirven para regresión; no se publican como rutas. PizZip queda como dependencia de desarrollo para esas pruebas. Los datos y RPC históricos se conservan para no romper operaciones previas.

El proxy usa getClaims para verificar JWT y renovar cookies. En proyectos con claves simétricas todavía consulta Auth; no se presupone validación sin red. La autorización central de cada RPC conserva asesor activo, sesión única, cierre manual y permisos. Se evita la consulta control_sesion previa a cada pantalla; final_panel devuelve el estado de la sesión. El endpoint de sesión confía en la verificación JWT de PostgREST y el RPC protegido, conserva control de origen y no permite acceso anónimo.

Se retiran contador, sondeos sin actividad, recargas por minuto y refresh duplicado después de navegar. Solo actividad real envía un latido como máximo cada minuto; el vencimiento se comprueba con hora real. La cartera se refresca al volver a la pestaña, buscar o pulsar Actualizar. Loading permite mostrar el cambio de página mientras llegan datos. No se cachean saldos ni identidades entre usuarios.

Medición del ajuste anterior con Chromium aislado y 120 ms simulados por consulta: Nuevo préstamo pasó de 5 a 2 consultas y 1,26 a 0,86 s hasta quedar inactivo en red. Cartera y constancia: 6 a 3 consultas. CSS fuente: 55,7 a 30,9 KB. No garantiza el mismo tiempo remoto.

Las funciones de Vercel se sitúan en pdx1 (Oregón), junto a Supabase us-west-2. Se usa una sola región para evitar el trayecto anterior desde iad1 (Virginia) por cada consulta. La mejora remota debe comprobarse tras desplegar; no está incluida en la medición local.

## Observaciones de registro y rendimiento

Cliente a Condiciones es local: no consulta el historial, no guarda fichas y no necesita el SDK de Supabase. Al confirmar se valida y guarda todo en una transacción. Se retiran del flujo activo el cupo acumulado de S/ 10 000 y los bloqueos de préstamo por atraso, conciliación o verificaciones de identidad anteriores. DNI/RUC conservan su identidad global y cada préstamo guarda la identidad declarada para sus comprobantes. No se agregan verificaciones de identidad por cada registro manual.

La fecha del préstamo se edita directamente, incluso sin activar el modo simulado, desde 2000 hasta la fecha activa del sistema. El cronograma sigue cada 30 días. Monto positivo de hasta dos decimales; diez dígitos enteros es un límite técnico de entrada, no un cupo comercial acumulado. Se mantienen controles contra valores inválidos, reintentos duplicados y pagos superiores a la deuda.

Confirmación e impresión: número, vencimiento, cuota, interés y capital, con sus totales. Sin columna Saldo ni Capital después del préstamo. Botones separados verticalmente del contenido. La cartera muestra monto prestado y deuda pendiente por separado.

El SDK del navegador se importa al confirmar préstamo/pago, cambiar fecha o cerrar sesión. Leer la cartera no carga el SDK. El PDF sigue bajo demanda. Se retira un índice no único duplicado únicamente cuando se comprueba que existe su equivalente y que no respalda restricciones. No se eliminan tablas ni datos históricos.

Medición Chromium local con 120 ms simulados por consulta: cartera 208 014 a 140 555 bytes de JavaScript comprimido inicial; Cliente a Condiciones una consulta a ninguna, 230 a 63 ms. Una prueba PostgreSQL aislada con veinte préstamos previos de sesenta cuotas confirmó que ya no se recorre su historial al crear otro. Los tiempos remotos dependen también de la red y los servicios.

## Migración de esta actualización

Aplicar una vez supabase/migrations/20261208231937_alcance_final_sin_cupo_y_fecha_manual.sql después de simplificar_sesion_panel_examen, publicada con versión 20261208230120. Cambia solo las funciones de registro manual y retira el índice redundante comprobado. Conserva las filas existentes, autorización, mora, cuotas y pagos. No ejecutar limpiezas ni repetir las migraciones anteriores. El código y el esquema deben desplegarse juntos para admitir fechas manuales y montos sin cupo acumulado.

## Actualización publicada el 12 de diciembre

Las siguientes migraciones se aplicaron a Supabase el 12/12/2026, después de `detener_mora_al_pasar_a_judicial`. Para preparar otro entorno, conservar este orden:

1. `20261212010000_aclaraciones_mora_precision_judicial_360.sql`.
2. `20261212011000_cartera_pagadas_y_busqueda_judicial.sql`.

Reemplazan funciones, sin escribir filas de negocio ni el reloj. Las consultas usarán el nuevo cálculo; por ello se invalidan cotizaciones anteriores. Pagos y constancias confirmados conservan sus registros. En producción quedaron registradas con versiones `20261212202441` y `20261212202442`, respectivamente. La huella de datos de negocio y del reloj fue idéntica antes y después.

Las cuotas ya liquidadas con el cálculo anterior permanecen pagadas. El cambio de precisión no reabre una cuota cuyo capital e interés fueron cubiertos por cobros confirmados, que se aplican después de la mora.

El código funcional `3d1cb80` se integró en `main` y Vercel lo publicó en producción con estado `READY`, conservando https://prestamos-parcial.vercel.app. La búsqueda por DNI, RUC o código muestra las cuotas hasta la fecha activa y las pendientes que vencen en el resto del mes. La judicial incluye todo el cronograma. Detalle e impresión conservan cronograma completo. El punto 4 sigue aplazado: se conserva la interfaz manual existente y se documenta el objetivo futuro de dinero real y confirmación automática.

Ejecutar `npm run test:aclaraciones --prefix tests`, además de regresión, lint y build. Las suites históricas verifican sus migraciones respectivas; `aclaraciones-diciembre` verifica estas reglas nuevas.

## Consultas de cartera y detalle

Aplicar `20261213153004_cartera_visible_y_detalle_compacto.sql` después de las dos migraciones anteriores y antes de publicar la interfaz. La cartera usa `final_cartera_visible` con la fecha activa y la agencia de la sesión. El detalle web consume `final_detalle_web` sin duplicar el cronograma; impresión conserva `final_detalle`. No se reutilizan saldos entre peticiones.

Aplicar después `20261213163000_historial_por_cuota.sql` antes de publicar el detalle con mora generada y total abonado. La consulta incluye los importes por cuota sin modificar la cotización.

## Publicación

El código se revisa y se sube a GitHub por el usuario o por el asistente autorizado. Después confirma para verificar el commit y coordinar Supabase/Vercel con raíz `app`. No usar el flujo nuevo hasta completar esquema y código. Nunca registrar operaciones ficticias en producción para verificar una entrega.

La entrega incluye instrucciones de commits y verificaciones. Las reglas provisionales deben revisarse con el profesor; no implica garantía de una calificación. Conservar las cuatro piezas de documentación: este README, tests/README.md, requisitos y su Word. Las preguntas se mantienen en el archivo de trabajo independiente del usuario.

## Caja y Checkout Pro con Orders

Aplicar una sola vez 20261213221500_cobros_orders.sql tras historial_por_cuota. Hasta entonces el detalle conserva el formulario anterior. No borrar registros. El entorno Production necesita MERCADOPAGO_ACCESS_TOKEN y MERCADOPAGO_WEBHOOK_SECRET solo en servidor, además de IDENTITY_SIGNING_SECRET ya sincronizado con private.configuracion. El mensaje firmado a la base lleva el prefijo mp:v1: y expira en 120 segundos. No se necesita service_role.

Configurar Order (Mercado Pago) en /api/mercadopago/webhook. La notificación firmada solo inicia la consulta de la orden. La acreditación requiere coincidencia de orden vinculada, vendedor, importe, PEN y transacción única. Si solo se conoce la actualización y no se puede determinar el día efectivo de Lima, queda en revisión. Una reserva abierta bloquea otros cobros del préstamo hasta resolverla. Si se corta la creación, reintentar con el mismo correo. Ante una discrepancia, conciliar con el proveedor antes de liberar la reserva. No se revierten automáticamente devoluciones ni contracargos.

La caja muestra confirmación manual solo para efectivo. La caja ofrece efectivo, Yape, tarjeta y QR. Tarjeta abre Checkout Pro en una pestaña independiente de la PC o en el teléfono del titular mediante QR. El servidor consulta el catálogo y solicita excluir medios ajenos a tarjeta. El QR general permite elegir entre las opciones habilitadas por Mercado Pago. La aplicación no recibe el número ni el CVV. La caja consulta el estado cada 6,5 segundos mientras esté visible y al volver a la pestaña. Mantenerla abierta hasta el cierre para que se solicite el envío del comprobante. La disponibilidad de medios la determina Mercado Pago. Si se ofrece un código compatible con la app del banco, el cliente lo paga como servicio. La emisión del código deja la deuda intacta hasta la acreditación verificada. La opción «Transferencia · banca en línea» crea una orden que solo admite PagoEfectivo o transferencia bancaria (mínimo publicado S/ 25, comprobado con el catálogo de la cuenta). El cliente paga el código CIP desde la app de su banco y el abono se registra como transferencia solo si el pago acreditado proviene de la banca; otro medio deja la orden en revisión. Una transferencia directa a cuenta o CCI queda fuera de este flujo y requiere una integración bancaria independiente. El historial anterior de transferencias se conserva. La disponibilidad de Yape depende del proveedor. No se ha acreditado la autorización del proveedor para recaudar préstamos simulados. Los PDF académicos no son comprobantes electrónicos SUNAT. Probar sin dinero con npm test --prefix tests (Node 24).

## Pago híbrido y deuda judicial

Aplicar `20261214190000_caja_hibrida_judicial.sql` después de los folios. Usar «Agregar medio de pago» para combinar o repetir hasta 20 medios en el formulario. La caja procesa la primera fila y actualiza el saldo al confirmar cada parte. Los abonos quedan agrupados por atención, cada uno con su clave y referencia. Si se cierra la pestaña se pierden las filas sin enviar. Los cobros confirmados y la reserva digital se conservan.

Aplicar `20261214233000_abonos_cronologicos.sql` después de cobranza judicial. Cada abono se aplica a la cuota pendiente más antigua y el excedente cubre las siguientes en orden. Se mantiene el cronograma original al adelantar cuotas. Solo se pausa la nueva mora de una cuota vencida que recibió un abono y conserva saldo. Las reservas digitales anteriores a la migración mantienen su distribución original.

Mientras un cliente tenga un préstamo judicial con deuda, se bloquea la confirmación de nuevos préstamos en cualquier sucursal. Los otros préstamos conservan sus estados.

## Pruebas y limpieza selectiva

En Pruebas se cambia la fecha compartida y se accede a Limpiar préstamos sin pagos. La confirmación LIMPIAR afecta a las cinco sucursales. Se conservan todas las fichas, cualquier préstamo con pagos incluso parciales o posteriores al reloj, sus comprobantes y los vínculos con solicitudes históricas. Las órdenes en curso o en revisión protegen su préstamo. Solo se eliminan los préstamos elegibles, sus cuotas y las órdenes canceladas sin movimiento. La instalación de la migración no ejecuta la limpieza.

En el QR, «Cancelar cobro» consulta la orden del asesor, solicita la cancelación solo si sigue abierta y verifica el resultado antes de desbloquear el préstamo. Si se acreditó durante la operación se registra el abono. La reserva se conserva ante errores o estados inciertos. Las nuevas órdenes excluyen el saldo de Mercado Pago y se comprueban los límites de Yape si el catálogo de la cuenta los proporciona. El QR es de Checkout Pro y no garantiza que Yape esté disponible para cada comprador.

## Comprobante por atención

Aplicar `20261214203000_comprobante_atencion.sql` después de la migración de caja híbrida. La última fila confirmada cierra la atención y genera un comprobante con el total de los medios acreditados. «Cerrar con lo cobrado» descarta solo filas pendientes de envío. Si se interrumpe la sesión, el asesor puede usar «Revisar atención» desde el historial. Debe resolver antes cualquier orden digital pendiente. Los folios emitidos previamente se conservan.

El estado del cliente considera todos sus préstamos, dando prioridad a Judicial y luego a Moroso. El detalle muestra además el estado del préstamo consultado y la situación de cada cuota por separado.

Para activar el envío opcional de PDF en Vercel, configurar `BREVO_API_KEY` y `COMPROBANTES_FROM` (solo la dirección del remitente verificado en Brevo) en el servidor y volver a desplegar. El correo del pagador se conserva durante la atención y se utiliza para el pago digital y el envío del PDF. Es obligatorio si hay algún medio digital y opcional si solo se cobra en efectivo. Hay un intento de envío al cerrar desde caja, con descarga disponible si falla. El cierre recuperado desde el historial solo emite el documento. No se guarda el destinatario en la base.


Con la migración `20261214033000_folios_pago.sql`, los cobros con boleta (B001, ticket de 80 mm) y factura (F001, A4) tienen correlativos independientes. Las reimpresiones conservan el número asignado al registrar el pago. Los pagos previos con comprobante se numeran por registro dentro de cada serie. La numeración es interna y no tiene valor tributario.

Desde el historial de cobros se puede descargar o imprimir el PDF. El desglose incluye los abonos de la atención, con capital, interés y mora por cuota. La boleta omite la mora en cero. El QR abre el registro original y requiere acceso de asesor de la agencia de origen o de cobro.

«Consultar pago» y la actualización automática muestran el estado de la orden y las operaciones que Mercado Pago devuelve en transactions.payments. Una orden abierta puede incluir intentos fallidos. Si no hay intentos o falta un motivo conocido, no se infiere la causa. La consulta no solicita la cancelación del QR.

### Yape directo en pruebas

En Mercado Pago Developers abre **Tus integraciones → aplicación → Credenciales → Prueba**.
Comprueba que la aplicación admite Checkout API con Orders. Copia la Public Key en
`MP_YAPE_TEST_PUBLIC_KEY` y el Access Token en `MP_YAPE_TEST_ACCESS_TOKEN` del servidor.
En Vercel guarda ambas para el entorno que vas a probar y vuelve a desplegar.
No cambies las variables del QR existente. No publiques las claves en Git.

Solo en desarrollo local con `npm run dev`, en un préstamo con saldo y sin cobros en curso, abre **Registrar pago → Medio de pago → Yape directo · Solo pruebas**.
Ingresa un importe dentro del saldo. Usa 111111111 para aprobación o 111111113 para fondos insuficientes.
El servidor usa el código ficticio 123456 y genera un token nuevo por intento.
El resultado muestra la orden y, si se acredita, el saldo proyectado. Cada prueba parte
del saldo guardado. Nunca registra pagos, emite constancias ni cambia cuotas.
Los números reales se rechazan. Si faltan claves, se informa sin sustituir al proveedor por una simulación local.

Prueba local con respuestas controladas: `node tests/yape-prueba.test.mjs`.
[Guía oficial de Mercado Pago](https://www.mercadopago.com.pe/developers/es/docs/checkout-api-orders/payment-integration/websites/yape).

### Yape directo con dinero real

Usar solo para operaciones admitidas por Mercado Pago. Comprobar que la aplicación
de producción permite Checkout API con Orders y Yape, que las claves corresponden
a esa aplicación y que está suscrita a notificaciones de Orders en
`/api/mercadopago/webhook`. El catálogo confirma disponibilidad técnica del medio,
pero no acredita autorización para recaudar cuotas o realizar demostraciones.
La clave pública se incorpora al compilar. Al cambiarla hay que volver a desplegar.

1. Usar la fecha real y seleccionar **Registrar pago → Yape**.
2. Indicar el importe y correo del pagador. Al continuar, el servidor consulta el
   catálogo y los límites de Yape sin generar un cobro.
3. El titular ingresa personalmente su celular y el código de aprobación en el formulario
   y confirma el importe. MercadoPago.js envía el código al proveedor. El servidor
   recibe un token de un solo uso y el teléfono para la orden. Nunca pedir la clave de acceso.
4. Con la orden acreditada y verificada, la caja registra el abono y habilita la
   constancia académica. Se puede continuar con otro medio para el saldo restante.

Si se pierde la confirmación, usar **Consultar pago**. No repetir el cobro.
La reserva se mantiene hasta recibir un resultado verificable. Si no se recibió
el ID de orden ni llegó el webhook, conciliar la referencia con el proveedor
antes de intervenir. Un fallo de red no demuestra rechazo. El QR de Checkout Pro
sigue disponible por separado.

Validación local sin usar credenciales reales ni mover fondos desde el directorio app:
`node tests/yape-directo.test.mjs`. El ensayo usa respuestas controladas de Mercado Pago
y Supabase. La suite completa incluye la base efímera y las comprobaciones de caja.

## Cobranza judicial

Tras aplicar `20261214213000_cobranza_judicial.sql`, el pase a judicial bloquea la caja ordinaria y la creación de órdenes digitales para ese préstamo. Las órdenes reservadas previamente admiten conciliación. Los otros préstamos mantienen su propio estado. Las consultas, el cronograma, el historial y los comprobantes siguen disponibles.

La administración de la base autoriza individualmente al personal legal mediante el identificador de asesor en `private.personal_legal`. La tabla empieza vacía. Retirar esa autorización impide nuevas recuperaciones. El formulario exclusivo registra fondos ya recuperados, exige una referencia documental única por préstamo y emite un comprobante académico. La cancelación total actualiza el estado sin modificar los demás préstamos.

## Importes mínimos en caja

Aplicar `20261214235500_minimos_caja.sql` después de los abonos cronológicos. En efectivo se admiten múltiplos de S/ 0,10 desde S/ 0,10. Yape, tarjeta y código requieren al menos S/ 1,00 por operación y admiten dos decimales. El proveedor puede aplicar límites adicionales.

Cada abono, incluso dentro de un pago híbrido, debe dejar la deuda en cero, en al menos S/ 1,00 o en un múltiplo de S/ 0,10 pagable en efectivo. Se valida el saldo del préstamo completo en el orden de cobro. Las sugerencias requieren selección explícita y nunca ajustan la deuda. Una orden digital previamente reservada sigue su conciliación original. Las recuperaciones judiciales documentadas se tramitan por separado.
