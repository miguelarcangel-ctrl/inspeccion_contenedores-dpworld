# Pruebas de DP Bridge (Last Mile)

Pruebas de extremo a extremo con Playwright sobre `last-mile/prototype/index.html`. Viven en el repo para que no se pierdan al cambiar de equipo.

```bash
node last-mile/tests/run_tests.js              # todas
node last-mile/tests/run_tests.js 03           # solo los grupos cuyo archivo contiene "03"
DPB_BASE=https://crlruter.vercel.app/ node last-mile/tests/run_tests.js   # contra producción
```

Si `require('playwright')` no se encuentra, usar `NODE_PATH=/opt/node22/lib/node_modules`.

| Grupo | Qué comprueba |
| --- | --- |
| 01 Recorrido por perfil | Cada perfil, en PC y celular: menú esperado, todas sus secciones sin errores, salir y contraseña mala |
| 02 Tablero con semáforo | Las cajas Alertas / En riesgo / Todo bien suman las tarjetas, filtran y se restablecen; vista lista y `?lista` |
| 03 Ciclo de exportación | Crear (y validar), confirmar, aprobar si hace falta, cita, retiro, bodega, tránsito, entrega y devolución |
| 04 Ciclo de importación | Sin BL y levante no hay retiro; el cliente los marca; retiro lleno, descarga y devolución del vacío |
| 05 Cotización → embarque → Last Mile | Aceptar crea el embarque "Por reservar"; confirmar la reserva crea la exportación |
| 06 Plazos y alertas | Aviso, en riesgo y alerta según la hora, sin repetir; almacenaje corriendo; detalle, tablero y calendario |
| 07 Configuración y usuarios | Alta, ingreso, baja que bloquea, siempre un admin; solo el admin administra |
| 08 Notificaciones por perfil | Interruptores por perfil, apagar y encender uno o todos |
| 09 Bitácora, calendario y reportes | Filtros, vistas de semana y día, indicadores y períodos |
| 10 Rampas, reasignar y cancelar | Rampa, avance y sello; reasignación con incidencia; cancelación del cliente |
| 11 WhatsApp y Uso de la app | Contactos por área; espacio, adopción, calidad y filtro de días |
| 12 a 20 | Módulos, coordinación, carga, documentos, flota, tramos, chofer, bodega y tablero en vivo (L2 a L9) |
| 21 Avisos, WhatsApp y tutorial | Cada evento llega al perfil correcto y a nadie más (chofer dueño del tramo, bodega, transportista, coordinación, admin en la alerta); centro de avisos; soluciones rápidas de WhatsApp por perfil; tutorial de cada perfil |
| 22 Indicadores y reportería | Pestañas con un indicador por concepto y su definición; Hoy, 7 y 30 días, mes y rango; valores de un escenario conocido; totales que cuadran con el detalle; reporte del contrato; Excel por bloque |
| 23 Menú por perfil y celular | Filas del menú por perfil (coordinación ≤ 8, transportista ≤ 4), grupo Ayuda, a 390 px nada se sale ni corta la cinta, subtítulos de una línea, «¿Cómo funciona?» y la cinta del proceso completa en PC |
| 24 Espacio y archivo del histórico | Formato compacto (ids en lugar de copias, sin vacíos, horas enteras) que se reconstruye sin pérdida; presupuesto de 1000 bytes por contenedor terminado con 100 contenedores de referencia; Uso de la app muestra el ahorro; pasado 1 MB los meses cerrados se archivan comprimidos y Indicadores los sigue contando |
| 25 Servidor (Supabase) | En vivo contra el espacio `dp_bridge_test` (necesita red): admin reinicia; el chofer entra con la cédula y recibe solo sus viajes; su marca llega al teléfono de bodega en ≤ 8 s con la hora del servidor aunque su reloj esté corrido 2 h; foto del EIR en Storage con URL firmada; aviso entre teléfonos; bitácora del servidor; viaje reasignado desaparece y el servidor rechaza tocarlo; un transportista no ve lo de otro; sin sesión no se lee nada; al terminar vacía el espacio de pruebas (archivos y filas) |
| 26 Operación real y demo | Sirve el prototipo por http con Supabase simulado: la dirección principal usa `dp_bridge`, no siembra, sin usuarios de prueba ni «Reiniciar demo», con «Ver demo» en login y menú; `?demo` corre sin servidor con datos de ejemplo y el menú vuelve a la app real. |
| 27 Semáforo y detalle | Los documentos no cambian el color; listo sin chofer, sin cubrir y sin cita pasan a ámbar solo cerca de su plazo; el detalle es una sola tabla con el estado en bodega en la columna Estado; el número de contenedor se escribe en la tabla, validado y sin duplicados. |
| 28 Tiempos encadenados | Exportación: retiro de vacío al fin de los pases; documentos y sello en el corte documental (si no se da aparte, el fin del retiro); la entrega del lleno en el corte físico; la carga vence entre ambos, 24 h antes del corte físico (nunca menos de 12 h) o a mitad de camino si los cortes están muy juntos. |
| 29 Contenedor, tara y sello | Exportación: número, tara y sello hacen falta 12 h antes del corte documental y cuentan en el semáforo; se ven como texto, se editan con el lápiz y se guardan con el disquete (validados y en bitácora); «Exportar reporte» baja el booking con contenedores, plazos, historial y bitácora. |
| 30 Sellos del booking | Quien tenga primero los sellos (coordinación o el cliente) los carga al booking; quedan libres hasta que el cliente, o coordinación por su indicación, asigna uno por contenedor; sin duplicados, solo se quitan los libres, todo en bitácora. |
| 31 Cambiar mi contraseña | Desde el menú, cada usuario con contraseña cambia la suya pidiendo la actual (mínimo 6 caracteres, repetida igual); la anterior deja de servir y queda en bitácora. En el servidor, `lm_cambiar_clave`. |
| 32 Cancelar booking | Coordinación cancela un booking (o el cliente sus contenedores) con motivo obligatorio, detalle y quién lo pidió; sale de la operación y queda con su motivo en el detalle, la bitácora, el reporte del booking e Indicadores (sección y hoja Cancelaciones). |
| 33 Exportación completada al entregar | En exportación el ciclo termina al entregar el lleno en puerto: el booking pasa a Completados (cuenta 2/2) sin marcar «Devuelto»; con uno en tránsito sigue abierto. |
| 34 Equipos sin pisarse | Dos equipos en el servidor de pruebas: uno sin conexión (teléfono dormido) marca un documento mientras el otro adjunta un archivo; al volver, la app trae primero lo del servidor y mezcla campo por campo: quedan la marca y el adjunto (antes el equipo dormido borraba el adjunto). Necesita red. |
| 35 Cargado esperando documentos | Cuando Rampas deja un contenedor al 100 % en «Espera de docs», Ruter lo muestra «Cargado · esperando documentos» en el tablero y el detalle (con la rampa donde sigue), no «Listo · asignar chofer»; una carga completa sin espera no cambia |
| 36 Calendario por mes | En PC y celular: la vista por defecto es el mes con barras de color por día (retiro, entrega, bodega, plazos); al tocar un día se listan abajo sus cosas con hora y color; abre el booking; cambia de mes y vuelve a hoy; Semana y Día siguen |
| 37 Rampas igual a Control de Rampas | En producción Ruter dibuja el muelle real (solo lectura): MSL 20 rampas sin buffer, CLP 6 rampas y 16 de buffer; esperando docs con booking y tiempo, 20 %, tránsito libera la rampa, la entrada en espera va al buffer; el demo sigue con su muelle simulado |
| 38 En operación desde el primer retiro | Tablero de bookings: sin retiros va en «Por retirar» (0/N retirados); con el primer contenedor retirado pasa a «En operación» aunque falten otros (1/N retirados); con todos retirados el avance cuenta entregados |
| 39 Pago de VGM según la naviera | En exportación, CMA CGM no pide el pago de VGM (3 documentos); CTM sí (4 documentos con «Pago de VGM») |

Cómo están hechas: el script de la app vive dentro de una IIFE, así que las pruebas actúan como un usuario (botones con `data-act`, campos del formulario) y leen o preparan datos en `localStorage` (`lib.js`: `act`, `st`, `mod`). Cada tarea nueva del plan agrega su grupo aquí y todo debe quedar en verde antes de fusionar.

El tutorial no se abre solo cuando el navegador está controlado por una prueba (`navigator.webdriver`); el grupo 21 quita esa marca para comprobar que sale la primera vez.
