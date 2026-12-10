# Búsqueda de cuotas hasta el mes activo

## Comportamiento

- La vista inicial conserva las cuotas de la sucursal del asesor: las del mes y las morosas anteriores. Los préstamos pagados completos y judiciales siguen fuera de inicio.
- Al buscar por DNI, RUC o código, se consultan los estados y sucursales permitidos, pero las filas se limitan a vencimientos anteriores al primer día del mes siguiente a la fecha activa.
- La búsqueda incluye cuotas pagadas de meses anteriores. No muestra cuotas futuras de otros meses, aunque correspondan a la misma semana calendario.
- Si el préstamo solo tiene cuotas en meses posteriores, la búsqueda no devuelve un préstamo con una lista vacía de cuotas.
- El detalle conserva el cronograma entero, deuda, cotización y operación de cobro. El corte se aplica a la lista, no al saldo financiero ni a la posibilidad de consultar el detalle.
- El título de búsqueda indica el mes de corte. La ayuda remite al detalle para ver el cronograma completo.
- El formulario de pago deja de indicar «reducir la cuota» y «hasta fin de mes». Explica que cualquier abono positivo suspende la nueva mora de la cuota afectada hasta el siguiente vencimiento y que lo acumulado no se elimina.

## Base de datos

Migración: `20261210231920_busqueda_cuotas_hasta_mes_activo.sql`.

Reemplaza únicamente `private.final_cartera_ligera(jsonb)`. Conserva autorización, filtros, cálculos financieros y permisos existentes. No cambia filas de clientes, préstamos, cuotas, pagos, abonos ni el reloj de pruebas.

Este criterio de búsqueda fue solicitado por el usuario para la presentación del sistema. No se atribuye como respuesta nueva del profesor ni resuelve las preguntas pendientes sobre judicial o día de reanudación de mora.

## Validación

`npm run test:busqueda --prefix tests` prueba la migración con datos sintéticos en PostgreSQL efímero. Compara datos y detalle antes y después y verifica los casos de búsqueda, fechas, estados y permisos. El servidor local de QA incorpora la misma migración.
