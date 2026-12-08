# Sistema de préstamos para el examen final

Versión de trabajo del 8 de diciembre de 2026, basada en `944ca89`. Prioriza cartera mensual, colores y mora con amortizaciones. Los medios de pago digitales son una demostración de registro manual, sin integración bancaria. Requisitos y precisiones: [REQUISITOS.md](../docs/REQUISITOS.md) y [Word](../docs/Sprint_1_Sistema_Prestamos.docx). Pruebas: [tests/README.md](tests/README.md).

## Preparar el proyecto

Node.js 24. Desde `app`, ejecutar `npm.cmd ci`, después `npm.cmd run dev`. Verificar con `npm.cmd run lint` y `npm.cmd run build`.

Variables necesarias en `app/.env.local`: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. No versionar ese archivo. La aplicación de registro manual no necesita Decolecta, API Perú ni una clave de firma externa. No borrar credenciales del entorno publicado antes de coordinar la actualización; los módulos históricos permanecen en el repositorio.

Se actualiza Next.js y eslint-config-next de 16.4.1 a 16.4.6 y las dependencias transitivas corregibles mediante npm audit. Por eso hay que ejecutar npm ci aunque ya exista node_modules. Mantener el package-lock entregado; no regenerarlo con versiones diferentes.

## Recorrido vigente

El menú contiene Préstamos y Registrar nuevo préstamo. Registro: DNI, RUC 10 o RUC 20 y datos manuales → Condiciones → Cronograma → Confirmar. Recuperar ficha consulta solo la base interna. No hay documentos adjuntos ni consultas a proveedores. Cambiar o recuperar datos no guarda altas nuevas; Atrás conserva condiciones y personas. Confirmar registra todo o revierte todo.

El sistema valida formato y unicidad, sin afirmar existencia del DNI/RUC, estado SUNAT ni poderes legales. La fuente se identifica como registro manual académico. Cada préstamo RUC 20 conserva al representante que lo solicitó. Se mantiene el límite global S/ 10 000, compartido con sus préstamos personales y otras empresas en las cinco sucursales; solo capital amortizado libera cupo.

Las cuotas nuevas vencen cada 30 días desde la fecha del préstamo. TEA 30 %, sistema francés y tasa equivalente por período `(1 + 0,30)^(30/360) − 1`. Los contratos y cronogramas anteriores no cambian. La plantilla Word del profesor se conserva y termina en firmas.

## Cartera y cobros

Inicio muestra préstamos con cuota del mes calendario y morosos anteriores de la sucursal actual. Oculta liquidaciones y judiciales. Documento/código exacto y filtros permiten buscarlos. Otra sucursal exige búsqueda exacta; no se abre su cartera indiscriminadamente.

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
- No se admiten fechas retroactivas ni edición/anulación de cobros. No se cobra mora retroactiva a préstamos anteriores a esta versión.

## Migración pendiente

Aplicar una sola vez `supabase/migrations/20261208171457_examen_final_cartera_mora_registro_manual.sql` sobre el esquema publicado hasta `ruc20_directo_representante`. No aplicar los SQL históricos de nuevo ni limpiar datos. La entrega no ejecuta Supabase ni Vercel.

Agrega registro manual, modo final, desglose inmutable de abonos y RPC `final_*`. Las implementaciones privilegiadas están en private; las funciones públicas son invoker y solo authenticated puede ejecutarlas. El asesor y la sesión se validan en cada operación. RLS de tablas conserva la cartera local. La búsqueda global se implementa como consulta explícita controlada.

Se conservan pagos anteriores y su aplicación. Los préstamos anteriores mantienen su cronograma y no reciben nueva mora retroactiva; pueden seguir pagándose con el motor de abonos. El cronograma original y el capital/interés pagados se reconocen sin duplicarlos. Las rutas antiguas de Clientes/Solicitudes/Representaciones redirigen a Préstamos; los RPC antiguos de creación quedan bloqueados para evitar préstamos sin el nuevo motor.

No se modifican cuentas, sesiones, agencias ni archivos privados anteriores. Para una instalación nueva, seguir el orden de migraciones de la versión anterior y después esta migración; las pruebas construyen expresamente ese esquema compatible.

## Publicación

El usuario copia cambios, revisa, hace commits y sube a GitHub. Después confirma para verificar el commit y coordinar Supabase/Vercel con raíz `app`. No usar el flujo nuevo hasta completar esquema y código. Nunca registrar operaciones ficticias en producción para verificar una entrega.

La entrega incluye instrucciones de commits y verificaciones. Las reglas provisionales deben revisarse con el profesor; no implica garantía de una calificación. Conservar las cuatro piezas de documentación: este README, tests/README.md, requisitos y su Word. Las preguntas se mantienen en el archivo de trabajo independiente del usuario.
