# Sistema de préstamos para el examen final

Versión de trabajo del 8 de diciembre de 2026, optimizada sobre `3871aac`. Prioriza cartera mensual, colores y mora con amortizaciones. Los medios de pago digitales son una demostración de registro manual, sin integración bancaria. Requisitos y precisiones: [REQUISITOS.md](../docs/REQUISITOS.md) y [Word](../docs/Sprint_1_Sistema_Prestamos.docx). Pruebas: [tests/README.md](tests/README.md).

## Preparar el proyecto

Node.js 24. Desde `app`, ejecutar `npm.cmd ci`, después `npm.cmd run dev`. Verificar con `npm.cmd run lint` y `npm.cmd run build`.

Variables necesarias en `app/.env.local`: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. No versionar ese archivo. La aplicación de registro manual no necesita Decolecta, API Perú ni una clave de firma externa. No borrar credenciales del entorno publicado antes de coordinar la actualización; los módulos históricos permanecen en el repositorio.

Se actualiza Next.js y eslint-config-next de 16.4.1 a 16.4.6 y las dependencias transitivas corregibles mediante npm audit. Por eso hay que ejecutar npm ci aunque ya exista node_modules. Mantener el package-lock entregado; no regenerarlo con versiones diferentes.

## Recorrido vigente

El menú contiene Préstamos y Registrar nuevo préstamo. Registro: DNI, RUC 10 o RUC 20 y datos manuales → Condiciones → Cronograma → Confirmar. No se ofrece recuperar ficha ni autocompletado; el asesor completa los datos manualmente. No hay documentos adjuntos ni consultas a proveedores. Cambiar o recuperar datos no guarda altas nuevas; Atrás conserva condiciones y personas. Confirmar registra todo o revierte todo.

El sistema valida formato y unicidad, sin afirmar existencia del DNI/RUC, estado SUNAT ni poderes legales. La fuente se identifica como registro manual académico. Cada préstamo RUC 20 conserva al representante que lo solicitó. Se mantiene el límite global S/ 10 000, compartido con sus préstamos personales y otras empresas en las cinco sucursales; solo capital amortizado libera cupo.

Las cuotas nuevas vencen cada 30 días desde la fecha del préstamo. TEA 30 %, sistema francés y tasa equivalente por período `(1 + 0,30)^(30/360) − 1`. Los contratos y cronogramas anteriores no cambian. La plantilla Word del profesor se conserva y termina en firmas.

## Cartera y cobros

Inicio muestra préstamos con cuota del mes calendario y morosos anteriores de la sucursal actual. Oculta liquidaciones y judiciales. Un campo de documento/código exacto permite buscarlos, incluyendo todas las sucursales y estados. No hay desplegables de filtros. Otra sucursal exige búsqueda exacta; no se abre su cartera indiscriminadamente.

Color por préstamo: rojo ante cualquier cuota vencida, amarillo al vencer hoy, verde al vencer durante la semana lunes–domingo. Negro para liquidado o cuotas del mes ya pagadas sin atraso; resto neutro. Primero se aplica la selección mensual. El detalle separa cuota, interés, capital, mora y pagos; el registro de abonos está dentro del detalle.

El servidor conserva una cotización con huella y fecha. Un saldo o día cambiado exige actualizar. Los cobros son transaccionales e idempotentes. Efectivo, Yape y transferencia son medios declarados; los dos últimos requieren referencia. Se confirma recepción del dinero y se emite constancia interna PDF con desglose. No valida ni ejecuta transacciones bancarias.

## Mora provisional

Estas precisiones están pendientes de respuesta del profesor y se documentan con sus preguntas. No deben presentarse como reglas oficiales confirmadas.

- 1 % diario simple sobre capital más interés pendiente de la cuota vencida, sin aplicar mora sobre mora.
- Comienza al día siguiente del vencimiento, incluye día del cobro y todos los días calendario. Redondea la mora diaria a céntimos.
- Abono primero a cuota más antigua; dentro de ella, mora, interés y capital.
- Si reduce capital o interés de una cuota vencida, conserva la mora acumulada y pausa la nueva hasta fin de ese mes calendario. Si solo paga mora no hay pausa.
- Reactiva el día 1 del siguiente mes sobre el saldo ordinario. Otras cuotas sin amortizar continúan su propio cálculo.
- Judicial académico a los doce meses calendario desde la cuota impaga más antigua de ese préstamo; un abono no cambia el vencimiento.
- Los cobros usan la fecha activa del sistema; no se elige otra fecha individual ni se edita/anula un cobro confirmado. No se cobra mora retroactiva a préstamos anteriores a esta versión.

## Fechas de pruebas y nombres

El control superior permite elegir una fecha simulada compartida por las cinco sucursales. El reloj real y la seguridad de sesión no se alteran. Cartera, mora, capital y pagos usan la fecha activa. Solo con simulación se puede editar la fecha del préstamo, entre 2000 y 2100 y hasta el día activo; Atrás conserva fecha/monto/plazo. No se admite cambiar el reloj con un borrador pendiente.

Cada pago conserva fecha_operacion, fecha_simulada y created_at real. Historial y constancia muestran las dos fechas. No permite retroceder antes del último pago global; después de un cobro futuro no se puede volver a una fecha real anterior. No se puede cobrar antes del préstamo. El modo usa la misma base académica; no borra datos ni crea un entorno separado.

El cambio del reloj y los cobros/préstamos comparten el bloqueo transaccional. Una revisión invalida cotizaciones aunque se vuelva al mismo día. El reloj no cambia cronogramas ni comprobantes confirmados. Cada préstamo conserva la indicación de que se registró en pruebas.

La migración completa solo nombres vacíos: Lucía Torres Valdivia (Trujillo), Carlos Mendoza Ramos (Chimbote), Jorge Silva Paredes (Chiclayo), María Fernández Ruiz (Piura) y Pedro Castillo Vega (Tumbes). Conserva nombres personalizados, claves, correos y sucursales.

## Optimización del flujo del examen

Los cuatro puntos, sus reglas y permisos se conservan. No se cachean saldos ni identidades entre peticiones. final_panel reúne asesor/sucursal/reloj; React.cache evita repetir esa consulta en layout y página dentro del mismo render. final_cartera_ligera selecciona candidatos antes del cálculo, evalúa un resumen por préstamo y entrega solo campos de la lista. El detalle mantiene su cronograma completo y reutiliza el resumen para la cotización.

El PDF de constancia se importa al descargar. Los enlaces no precargan pantallas especulativamente; el login va directo a Préstamos. Se retira la animación inicial y date-fns sin uso. El proxy delega /api/sesion al handler que ya autentica y valida origen/sesión, evitando un getUser duplicado. Sondeos visibles cada 30 s, sin repetir una respuesta reciente; no cambia el límite de inactividad de 15 minutos ni el reloj real.

Medición aislada con build de producción: Nuevo préstamo, 14→5 consultas; constancia, 352 730→209 259 bytes comprimidos iniciales de JavaScript. Una lista de 20 préstamos de 60 cuotas baja de aproximadamente 554 KB a 9,9 KB JSON. La red y el arranque de servicios pueden variar; estos valores no prometen un tiempo absoluto remoto.

## Migración de esta actualización

`supabase/migrations/20261208222753_optimizar_cartera_y_contexto_panel.sql` agrega dos RPC de lectura, un índice y reutilización del resumen en el detalle. No cambia importes, personas, pagos ni cronogramas. Se aplica una vez después de fechas_prueba_busqueda_simple_nombres_asesores, ya publicada con versión remota 20261208193102. No repetir las dos migraciones anteriores ni limpiar tablas.

Las funciones públicas son invoker; las implementaciones privadas comprueban asesor/sesión y mantienen búsqueda exacta entre sucursales. El RPC anterior de cartera permanece compatible mientras se coordina código/esquema. El código nuevo requiere los RPC nuevos. No se cambian claves, cuentas, contratos ni el modo de pruebas. La entrega local por sí sola no acredita la publicación remota.

## Publicación

El código se revisa y se sube a GitHub por el usuario o por el asistente autorizado. Después confirma para verificar el commit y coordinar Supabase/Vercel con raíz `app`. No usar el flujo nuevo hasta completar esquema y código. Nunca registrar operaciones ficticias en producción para verificar una entrega.

La entrega incluye instrucciones de commits y verificaciones. Las reglas provisionales deben revisarse con el profesor; no implica garantía de una calificación. Conservar las cuatro piezas de documentación: este README, tests/README.md, requisitos y su Word. Las preguntas se mantienen en el archivo de trabajo independiente del usuario.
