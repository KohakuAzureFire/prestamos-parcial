# Pruebas del examen final

Datos ficticios, Node.js 24 y PostgreSQL aislado con PGlite. No conecta con Supabase real ni consume APIs. Desde `app/tests`: `npm.cmd ci` y `npm test`. Desde `app`: `npm.cmd run lint` y `npm.cmd run build`.

## Suite vigente

`examen-final.test.mjs` construye el esquema anterior y aplica `20261208171457_examen_final_cartera_mora_registro_manual.sql`. Usa un reloj controlado únicamente en esa base de prueba.

Comprueba registro manual, nombres/documentos, rollback, copia contractual, idempotencia, intervalos de 30 días, límite compartido, distintos representantes, mes calendario, semanas lunes–domingo, colores, mora desde el día siguiente, abonos, pausa hasta fin de mes y reactivación. También cobro cruzado, liberación de capital, comprobantes, cotización obsoleta, judicial a doce meses, ocultamiento de pagados/judiciales, búsqueda global controlada, RLS e inmutabilidad.

La regla de mora es provisional y debe cotejarse con las preguntas al profesor. Las pruebas verifican ese comportamiento concreto; no lo convierten en una respuesta oficial.

## Regresión

`npm test` incluye diez suites: documentos-empresa, agencias, borradores, ruc, representaciones, solicitudes, contrato, api-peru, ruc20-directo y examen-final. Las suites anteriores prueban su versión histórica del esquema. Sus flujos de certificados o APIs no son el flujo actual, que es manual.

No aplicar automáticamente todas las migraciones a esas suites: algunas comprueban que la versión histórica no tenía mora ni pagos parciales. La suite final sí aplica las nuevas reglas y sus permisos.

PGlite serializa transacciones; esta comprobación no equivale a carga concurrente remota. El bloqueo y los reintentos se verifican con operaciones y cotizaciones obsoletas en la base aislada.

## Interfaz aislada

`servidor-final.mjs` prepara la suite final, crea datos ficticios de cada color y sirve un contrato mínimo de Auth/REST local en `127.0.0.1:54329`. Nunca se despliega a producción. Incluye un reloj de QA fijado al 08/12/2026. El servidor anterior es histórico y no prepara el examen final.

Para prueba manual local, usar temporalmente `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329` y una clave pública ficticia en un entorno local separado. No reemplazar el .env.local de producción. Iniciar el servidor de QA con `node tests/servidor-final.mjs`, y Next en otra terminal con `npm.cmd run dev -- --port 3001`. Cuentas sintéticas del servidor: `trujillo@test.local` y `chimbote@test.local`, con cualquier contraseña ficticia. Esas cuentas no existen en el sistema real. La fecha del navegador debe corresponder al reloj del escenario para comparar las fechas de simulación.

Recorrido a verificar: login → colores de la cartera → préstamo manual → Atrás conservando monto/plazo → cronograma → confirmación → abono parcial → constancia y descargas. Recuperar ficha y revisar cronograma no deben registrar nuevas personas. Comprobar DNI/RUC 10/RUC 20, dos representantes, vistas móvil/escritorio y búsqueda desde otra sucursal. No deben existir peticiones a APIs de identidad.

## Casos límite

- Día del vencimiento, día siguiente, fin de mes, primero del siguiente y doce meses calendario.
- Semana que cruza de mes: primero manda el filtro mensual; búsqueda permite localizar la cuota verde fuera del mes inicial.
- Dos cuotas vencidas: un abono que reduce una no suspende automáticamente la otra.
- Abono que solo paga mora, dos abonos el mismo día y pago total con mora.
- DNI con ceros, RUC inválido, nombres vacíos/puntuación, sobrepago, cotización de ayer y clave reutilizada con otros datos.
- Préstamo anterior con pagos históricos: sin recálculo ni mora retroactiva y sin duplicar amortización.
- Otra sucursal sin búsqueda exacta rechazada, sin abrir RLS ni permitir leer una constancia ajena sin origen/cobro.

Antes de entregar: suite final y regresión, lint/build, revisión de documentos y npm audit. Ninguna prueba registra operaciones en producción ni acredita un despliegue. Los resultados concretos de la entrega se incluyen en VERIFICACION.txt.
