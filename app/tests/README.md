# Pruebas del examen final

Datos ficticios, Node.js 24 y PostgreSQL aislado con PGlite. No conecta con Supabase real ni consume APIs. Desde `app/tests`: `npm.cmd ci` y `npm test`. Desde `app`: `npm.cmd run lint` y `npm.cmd run build`.

## Suite vigente

`examen-final.test.mjs` construye el esquema anterior y aplica `20261208171457_examen_final_cartera_mora_registro_manual.sql`. Usa un reloj controlado únicamente en esa base de prueba.

Comprueba registro manual, nombres/documentos, rollback, copia contractual, idempotencia, intervalos de 30 días, límite compartido, distintos representantes, mes calendario, semanas lunes–domingo, colores, mora desde el día siguiente, abonos, pausa hasta fin de mes y reactivación. También cobro cruzado, liberación de capital, comprobantes, cotización obsoleta, judicial a doce meses, ocultamiento de pagados/judiciales, búsqueda global controlada, RLS e inmutabilidad.

La regla de mora es provisional y debe cotejarse con las preguntas al profesor. Las pruebas verifican ese comportamiento concreto; no lo convierten en una respuesta oficial.

## Regresión

`npm test` incluye trece suites: documentos-empresa, agencias, borradores, ruc, representaciones, solicitudes, contrato, api-peru, ruc20-directo examen-final, fechas-prueba, optimizacion y alcance-final. Las suites anteriores prueban su versión histórica del esquema. Sus flujos de certificados o APIs no son el flujo actual, que es manual.

No aplicar automáticamente todas las migraciones a esas suites: algunas comprueban que la versión histórica no tenía mora ni pagos parciales. La suite final sí aplica las nuevas reglas y sus permisos.

PGlite serializa transacciones; esta comprobación no equivale a carga concurrente remota. El bloqueo y los reintentos se verifican con operaciones y cotizaciones obsoletas en la base aislada.

## Interfaz aislada

`servidor-final.mjs` prepara la suite final, crea datos ficticios de cada color y sirve un contrato mínimo de Auth/REST local en `127.0.0.1:54329`. Nunca se despliega a producción. Incluye un reloj real de QA fijado al 08/12/2026, aplica la segunda migración y permite usar el control de fechas de la aplicación. Limpia solo su base efímera antes de crear cuatro préstamos sintéticos. El servidor anterior es histórico y no prepara el examen final.

Para prueba manual local, usar temporalmente `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329` y una clave pública ficticia en un entorno local separado. No reemplazar el .env.local de producción. Iniciar el servidor de QA con `node tests/servidor-final.mjs`, y Next en otra terminal con `npm.cmd run dev -- --port 3001`. Cuentas sintéticas del servidor: `trujillo@test.local` y `chimbote@test.local`, con cualquier contraseña ficticia. Esas cuentas no existen en el sistema real. El control de fechas usa el reloj del servidor de QA; no requiere cambiar la fecha del navegador.

Recorrido a verificar: login → colores de la cartera → préstamo manual → Atrás conservando monto/plazo → cronograma → confirmación → abono parcial → constancia y descargas. No debe aparecer Recuperar ficha existente. Revisar cronograma no debe registrar personas nuevas. Comprobar DNI/RUC 10/RUC 20, dos representantes, vistas móvil/escritorio y búsqueda desde otra sucursal. No deben existir peticiones a APIs de identidad.

## Casos límite

- Día del vencimiento, día siguiente, fin de mes, primero del siguiente y doce meses calendario.
- Semana que cruza de mes: primero manda el filtro mensual; búsqueda permite localizar la cuota verde fuera del mes inicial.
- Dos cuotas vencidas: un abono que reduce una no suspende automáticamente la otra.
- Abono que solo paga mora, dos abonos el mismo día y pago total con mora.
- DNI con ceros, RUC inválido, nombres vacíos/puntuación, sobrepago, cotización de ayer y clave reutilizada con otros datos.
- Préstamo anterior con pagos históricos: sin recálculo ni mora retroactiva y sin duplicar amortización.
- Otra sucursal sin búsqueda exacta rechazada, sin abrir RLS ni permitir leer una constancia ajena sin origen/cobro.

Antes de entregar: suite final y regresión, lint/build, revisión de documentos y npm audit. Ninguna prueba registra operaciones en producción ni acredita un despliegue. Los resultados concretos de la entrega se incluyen en VERIFICACION.txt.

## Fechas controlables

`fechas-prueba.test.mjs` aplica la segunda migración sobre la base histórica de la suite final. Verifica que completa nombres vacíos y preserva nombres personalizados, que las sucursales comparten reloj y que no altera fecha_peru ni los timestamps reales. Cubre fecha de préstamo editable solo con simulación, límites de fecha, treinta días, colores, mora, pausa/reactivación, constancia congelada, abonos con fecha efectiva, cotización obsoleta, cambio concurrente y retroceso antes del último pago rechazado.

Prueba manual: activar fecha, registrar préstamo con una fecha anterior, volver sin perder fecha/monto/plazo, confirmar, avanzar hasta vencimiento/día siguiente, amortizar y avanzar al mes siguiente. Verificar que no se puede cambiar el reloj con un borrador, cobrar antes del préstamo ni retroceder antes de un pago. La búsqueda única debe encontrar también otras sucursales, pagados y judiciales. Todo este recorrido debe ejecutarse en QA con datos sintéticos.

## Rendimiento y compatibilidad

optimizacion.test.mjs agrega 20 préstamos de 60 cuotas en su base efímera. Compara resultados completos normalizados del RPC anterior contra final_cartera_ligera para inicio, estados, DNI, empresas y sucursales; verifica detalle/cotización idénticos, permisos, reloj y asesor separado. Imprime tamaños JSON y medianas de tres consultas locales. Exige menos del 20 % del JSON anterior, sin convertir el tiempo de CPU en un umbral dependiente del host.

El servidor local ofrece /__metricas para contar peticiones y /__fixture para recuperar IDs sintéticos de préstamo/constancia. Nunca publicar esas rutas: pertenecen al servidor efímero de QA, no a Next ni a Supabase remoto. El escenario incluye un abono sintético para probar PDF bajo demanda.

Verificación de navegador en build de producción: lectura, nuevo préstamo, cronograma, descarga PDF real, sesión anónima rechazada, origen ajeno rechazado, expiración por inactividad y cambio de asesor sin datos compartidos. Contar JavaScript inicial antes de pulsar Descargar; la librería PDF debe llegar después del clic. Comparar consultas con el mismo estado de autenticación, ruta, caché fría y datos.

## Simplificación al flujo del examen

Las cuatro fuentes de endpoints históricos se conservan como .fixture.txt en historico para mantener la regresión de las migraciones anteriores; no forman parte de Next ni de sus rutas publicadas. La suite optimizacion también aplica simplificar_sesion_panel_examen y exige vencimiento real, sesión obligatoria y rechazo de inactividad aun sin validación previa del proxy.

QA_LATENCIA_MS solo afecta al servidor local de pruebas y permite comparar con igual latencia artificial. Chromium comprobó nuevo préstamo confirmado, cobros efectivo/Yape/transferencia, PDF descargado, rutas antiguas 404, origen ajeno y anónimos rechazados, separación de asesores y 61 s virtuales sin sondeos. Tras actividad real sí se renueva la sesión. Los tiempos medidos no son una promesa de carga en Internet.

## Alcance exclusivo del examen final

La suite alcance-final aplica la migración de fecha manual y registro sin cupo después del esquema de fechas. Comprueba nuevos préstamos sobre S/ 10 000 acumulados, con atraso/judicial/historial previo, DNI y RUC unificados, representante por empresa, fecha anterior sin reloj simulado, intervalos de 30 días, rollback, idempotencia, valores inválidos y permisos. Elimina un índice duplicado sin modificar filas y verifica que no se consulte final_situacion al confirmar ni se agreguen verificaciones manuales repetidas. También cobra una amortización, pausa la mora y comprueba la reactivación del mes siguiente y el comprobante inmutable.

Las suites históricas mantienen las restricciones que existían en su versión. La suite alcance-final prueba la regla vigente sin cupo; no se deben interpretar sus predecesoras como requisitos actuales. Chromium comprobó las cinco columnas, separación de botones, fecha editable y vuelta sin perder datos en PC/móvil, dos préstamos del mismo DNI con deuda previa, tres medios de pago y PDF bajo demanda. El SDK también se carga bajo demanda.

`fechas-retroceso.test.mjs` verifica la migración de retroceso libre: fecha anterior a pagos confirmados, regreso al reloj real, saldos según la fecha elegida, conservación de pagos y constancias, límites de fecha y revisión concurrente.

## Búsqueda hasta el mes activo

Ejecutar `npm run test:busqueda --prefix tests` desde app. La suite aplica la migración nueva sobre PostgreSQL efímero con sesiones y control de agencias vigentes. Cubre DNI, RUC10, RUC20, representante y código; corte a fin del mes activo; cambio de mes/año y semana entre meses; primera cuota futura sin resultados vacíos; historial pagado; judiciales; otras agencias; saldo, cotización y cronograma completo del detalle; abono mínimo y pausa; RLS y sesión. Compara una huella de las filas de negocio y del reloj antes y después de la migración. No conecta al Supabase remoto.

La prueba histórica controles-prueba conserva su expectativa anterior de búsqueda completa, anterior a esta migración. La suite busqueda-mensual define el comportamiento nuevo.

## Detención de mora por pase a judicial

Ejecutar `npm run test:judicial --prefix tests`. La suite nueva aplica las migraciones vigentes sobre una instancia PostgreSQL en memoria. Cubre 50 cuotas; el día anterior, exacto y posterior al aniversario de doce meses; conservación de capital e intereses del cronograma; detención global de mora; cuotas futuras; cuota cancelada antes del aniversario; pago parcial y cancelación después del pase sin reactivar cargos; cancelación total; búsqueda entre agencias; ocultamiento inicial; años bisiestos; retroceso de pruebas; cotizaciones obsoletas; constancias inmutables; datos intactos en la migración y funciones auxiliares sin permisos públicos.

Las suites anteriores conservan las reglas de la migración histórica que verifican. La suite judicial-mora conserva las expectativas de esa versión histórica; las aclaraciones posteriores se verifican en la suite descrita a continuación.


## Aclaraciones del 11 de diciembre — reglas actuales

Ejecutar `npm run test:aclaraciones --prefix tests` desde app. La suite `aclaraciones-diciembre.test.mjs` aplica las dos migraciones nuevas después del corte judicial histórico. Verifica 360 días exactos y pase en el 361, pago completo el último día, abono parcial sin reinicio, siguiente cuota pendiente, año bisiesto y conservación del corte después de pagos. Cubre pagadas ocultas del inicio, búsqueda ordinaria hasta hoy y judicial con futuras, detalle completo, redondeo acumulado (S/ 102,52), liquidación sin residuos, abonos repetidos y en la fecha que termina la suspensión, última cuota, reanudación con mora previa, independencia de cuotas, adelantos sin cambiar el cronograma, sobrepago rechazado, semana entre meses, vencimiento en feriado, cotizaciones invalidadas, constancia inmutable, migraciones sin escritura de datos y funciones internas protegidas.

La suite también crea un cobro con el cálculo anterior antes de migrar: comprueba que su constancia no cambia, que los registros permanecen intactos y que la cuota liquidada no vuelve a aparecer como morosa por diferencias de redondeo.

Las expectativas de doce meses calendario, redondeo diario y cuota mensual pagada visible en suites anteriores pertenecen a esas versiones históricas. No describen las reglas vigentes. Ninguna prueba de esta actualización conecta al proyecto remoto ni mueve dinero real. La integración del punto 4 permanece aplazada.


La suite `aclaraciones-diciembre` compara las filas visibles de ambas consultas en siete fechas, dos agencias y búsquedas por documento y código. Verifica cotización, permisos y datos antes y después de la migración. La mediana de siete consultas en PGlite es orientativa: no mide red ni navegador.
