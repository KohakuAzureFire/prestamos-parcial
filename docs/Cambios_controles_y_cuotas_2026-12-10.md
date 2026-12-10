# Controles de pruebas, cuotas y acceso por agencia

## Comportamiento

- El encabezado contiene el botón compacto de fecha y la limpieza. El panel de fecha se abre sobre el contenido, sin desplazar el listado. El diseño del buscador y la tabla se conserva.
- La cartera presenta una fila por cuota visible: las del mes de trabajo y todas las anteriores pendientes. Al buscar, muestra el cronograma completo, incluidos préstamos pagados, judiciales o de otras agencias.
- Cada fila muestra número, vencimiento, saldo pendiente y mora incluida en ese saldo. El monto prestado es una referencia del préstamo; no se suma como deuda por cada fila. Los colores y estados corresponden a la cuota.
- Una cuota del mes pagada permanece visible mientras el préstamo conserve deuda futura. Los préstamos completamente pagados y judiciales se consultan mediante búsqueda.
- Se conserva el motor financiero actualizado en Supabase el 10 de diciembre. Se incorpora su migración al repositorio para que las instalaciones nuevas reproduzcan el estado publicado.
- Se elimina el temporizador del navegador y el rechazo por inactividad en la base. Se conservan autenticación, asesor activo, sesión única y cierre manual.
- El ingreso habitual continúa. Debajo aparecen cinco accesos rápidos para Trujillo, Chimbote, Chiclayo, Piura y Tumbes. Solo aceptan esas cuentas y usan la contraseña compartida mediante `DEMO_AGENCY_PASSWORD`, una variable privada del servidor. No se versiona ni se envía en el código del navegador. El endpoint exige origen propio.

## Limpieza

El botón abre un diálogo que exige escribir `LIMPIAR`. El servidor valida al asesor, la sesión, la confirmación y la revisión de la fecha. La operación se coordina con registro de préstamos, pagos y cambios de fecha mediante el mismo bloqueo transaccional.

Se eliminan clientes, préstamos, cuotas, pagos y sus relaciones de historial, verificaciones y representaciones. Se conservan usuarios, asesores, agencias, parámetros, permisos, configuración y fecha de trabajo. La revisión se incrementa para invalidar formularios anteriores. Se usa una lista explícita de tablas, sin `CASCADE`, sin deshabilitar protecciones permanentes y sin ejecutar la limpieza al instalar la migración.

## Verificación

- `npx tsc --noEmit` y `npm run lint`.
- Suite histórica y `tests/controles-prueba.test.mjs` sobre PostgreSQL efímero con datos ficticios.
- Casos: dos atrasos anteriores y cuota actual; hoy, semana, vigente y pagada; búsqueda del cronograma completo; saldo individual; mora compuesta preservada; sesión tras treinta días sin actividad; cierre manual; limpieza rechazada sin confirmación o con revisión antigua; cuentas y configuración intactas después de limpiar.
- La prueba destructiva se ejecuta únicamente en la base efímera. Publicar el botón no borra los datos actuales.

## Migraciones

1. `20261210192934_aclaraciones_profesor_cuotas_mora_compuesta.sql`: ya aplicada en Supabase, recuperada para sincronizar el repositorio.
2. `20261210200116_controles_prueba_y_sesion_sin_inactividad.sql`: funciones nuevas de sesión y limpieza, sin eliminación de datos durante su instalación.
