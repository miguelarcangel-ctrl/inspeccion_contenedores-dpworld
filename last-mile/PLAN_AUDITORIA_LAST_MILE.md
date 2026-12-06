# Plan de auditoría de eficiencia y optimización: DP Bridge, módulo Last Mile y coordinación de transporte

6-dic-2026 · Aprobado · L0 a L14 hechas

> Este plan junta todo lo hecho hasta hoy en DP Bridge con lo conversado hoy: coordinación de transporte tercerizada, chofer, bodega, documentos y uso de la app. Sigue el formato del *Plan Mejoras Auditoría* de Control de Horas, incluida la optimización de la reportería. Las secciones de diagnóstico dan contexto. Lo que se ejecuta está en **Instrucciones para Claude Code**, al final.

## Resumen ejecutivo

**Calificación global: 7.4 / 10 frente a su nuevo propósito.** El nuevo propósito es que una empresa transportista coordine y ejecute el Last Mile, y que DP World lo monitoree en tiempo real sin intervenir.

La base está completa y probada:
- bookings de exportación e importación;
- tablero con semáforo;
- plazos que mandan y jerarquía de alertas;
- calendario, bitácora, reportes con Excel, notificaciones, WhatsApp;
- Uso de la app.

Lo que la frena para el modelo nuevo no es la funcionalidad, sino **quién la opera**. Hoy la coordinación vive en el usuario admin de DP World. No existen el chofer ni una bodega que marque en DP Bridge. Además, el contenedor tiene un solo recorrido, cuando en la realidad son dos tramos que pueden hacer choferes distintos.

- **Fortaleza principal:** los plazos que mandan. Vacío y lleno en exportación, almacenaje y retención en importación. Generan avisos, riesgo y alerta para cada responsable, y salen en el tablero y el calendario.
- **Debilidad principal:** el admin tiene que aprobar, reasignar y atender los no-show y los vencidos. Con un coordinador externo, eso es un cuello de botella y además le da acceso a todo.
- **Riesgo técnico principal:** las pruebas automáticas (12 suites, más de 150 controles) vivían fuera del repositorio y se perdieron al cambiar de contenedor. Se reconstruyeron dentro del repo en L0: 11 grupos y 247 controles en `last-mile/tests/`.
- **Mayor oportunidad:** medir el servicio de la empresa de $350/mes con datos que no dependan solo de lo que ella misma registra. Bodega, chofer y EIR se validan entre sí.

**Ahorro del modelo.** Un coordinador o gestor propio costaría entre $750 y $1,500 al mes; la empresa lo ofrece por $350 a cambio de los viajes, un ahorro de $400 a $1,150 al mes. La condición es que la app le dé autonomía a la empresa y le dé visibilidad y control a DP World.

**Método.** Revisión de `last-mile/prototype/index.html` (2,284 líneas, 6 perfiles, 28 tipos de aviso), recorrido por cada perfil en celular (390 px) y PC (1440 px), y medición del espacio con la pantalla Uso de la app (202 KB de 4 MB; el histórico de reportes es el 83 %).

## Calificación por dimensión

| Dimensión | Nota (1–10) | Peso | Comentario |
| --- | --- | --- | --- |
| Funcionalidad | 8.5 | 20% | Ciclo completo de exportación e importación, plazos, documentos de importación, FF |
| Ajuste al modelo tercerizado | 5.0 | 15% | La coordinación depende del admin. No hay chofer, ni bodega en DP Bridge, ni tramos |
| Productividad operativa | 7.5 | 15% | Embarque "Por reservar" automático y un dato que se captura una sola vez. Todavía se escriben a mano chofer y placa |
| Reportería e indicadores | 7.0 | 10% | 4 indicadores con metas, por transportista y semana, Excel. Falta medir coordinación, bodega y tramos |
| Uso en celular | 7.0 | 10% | Tablero y tarjetas bien. Sin pantallas de un toque para la calle y la rampa |
| Intuitividad | 7.5 | 10% | Semáforo y cajas que filtran. Textos de ayuda largos en algunos modales |
| Estética y línea gráfica | 8.5 | 5% | Sigue el molde. Falta la escena del login de chofer y bodega |
| Seguridad | 6.0 | 5% | Prototipo con contraseñas en claro; la entrada por cédula sin PIN necesita controles del servidor |
| Escalabilidad de datos | 6.5 | 5% | 202 KB hoy. El histórico crece con cada contenedor; los adjuntos ya van aparte (IndexedDB) |
| Pruebas | 4.0 | 5% | Suites perdidas; hay que reconstruirlas dentro del repo |
| **Global ponderada** | **7.4** | | |

## Lo que ya está hecho (base que se recicla)

| Bloque | Estado | Se recicla para |
| --- | --- | --- |
| Bookings de exportación e importación con ventanas desde/hasta, carga, documentos y aduana | Hecho | Formulario de carga del coordinador |
| Tablero con Alertas / En riesgo / Todo bien que filtran | Hecho (bookings, embarques, cola, flota) | Tablero en vivo del coordinador |
| Plazos que mandan y jerarquía de alertas (aviso, riesgo, alerta, escalamiento) | Hecho (PR #28) | Plazos por tramo, plazo de documentos |
| Calendario con citas, turnos y plazos | Hecho | Calendario del coordinador y de bodega |
| Notificaciones por perfil con interruptores, bitácora, WhatsApp | Hecho | Coordinación, chofer y bodega |
| Reportes de cumplimiento con metas y Excel | Hecho | Indicadores unificados (ver Reportería) |
| Embarque "Por reservar" al aceptar la cotización; un dato se captura una sola vez | Hecho (PR #27) | Mismo principio en flota y tramos |
| Uso de la app (espacio, crecimiento, adopción, calidad del registro) | Hecho (PR #37) | Medir la adopción del chofer y de bodega |

## Alcance nuevo acordado hoy

**Perfiles.** Una misma empresa puede tener los perfiles de coordinación y de transportista; cualquier otra empresa puede tener solo uno.

| Perfil | Quién | Entra con | Ve |
| --- | --- | --- | --- |
| Coordinación de transporte | La empresa tercerizada | Usuario y contraseña | Panel operativo, tablero en vivo, carga de bookings, flota, calendario, plazos, reportes de transporte, bitácora |
| Transportista | Despacho de cada empresa | Usuario y contraseña | Sus contenedores, citas, avance, su flota |
| Chofer | Conductor | **Solo cédula** ("Ingresar como chofer") | Sus viajes asignados, a pantalla completa |
| Bodega | Personal de rampa | **Bodega → nombre → cédula** ("Ingresar como bodega"), igual que "Ingresar como línea" en Control de Horas | Contenedores en su bodega |
| Admin DP World | Tú | Usuario y contraseña | Todo, en consulta: tablero, indicadores, calendario, bitácora, alertas |
| Cliente | Opcional | Usuario y contraseña | Sus bookings. No está obligado a cargarlos |

**Reglas acordadas:**

1. **Autonomía del coordinador.**
   - Asigna a su empresa o a otra, reasigna, maneja los no-show, reabre y cancela sin autorización del admin.
   - Se quitan la bandeja "Por aprobar", "Revertir" y las reglas de aprobación como filtro.
   - La bitácora registra todo, sin frenar nada.
2. **El coordinador carga los bookings.** Los datos llegan por correo del cliente. El coordinador los carga en el formulario de siempre, más dos campos: "Cliente" y "Correo del cliente" (adjunto). El booking queda marcado "Cargado por coordinación".
3. **Dos tramos por contenedor, con choferes que pueden ser distintos.**
   - Exportación:
     1. El chofer marca "Retirado del puerto · vacío" y luego "Entregado en bodega".
     2. Bodega marca sus estados hasta "Carga completa".
     3. El coordinador asigna el chofer del lleno.
     4. Ese chofer marca "Retirado de bodega · lleno" y luego "Entregado en puerto".
   - Importación: el mismo recorrido, con el lleno hacia la bodega y el vacío de vuelta al puerto.
4. **Estados de bodega.**
   - Exportación: Cargando · En espera de mercancía · En espera de personal o equipo · No se puede cargar (con motivo) · **Carga completa**. El sello es opcional; se puede poner al enganchar.
   - Importación: Descargando · Sello no coincide o daño · No se puede descargar · **Descarga completa**.
   - "Carga completa" le avisa al **coordinador**, no al chofer.
5. **Flujo encadenado.** "Entregado en bodega" hace aparecer el contenedor en bodega, y "Retirado de bodega" lo saca de ahí. Cada perfil solo marca el estado que sigue. El coordinador corrige si hace falta, y la corrección queda en la bitácora.
6. **Bodega no se conecta con Control de Rampas.** Tiene su propio módulo sencillo, conectado a DP Bridge con la misma forma que el "Responsable de línea" de Control de Horas: misma app, mismos datos en vivo, entrada directa a su módulo.
7. **Documentos.**
   - Lista por booking con estado pendiente o recibido, adjunto, quién y cuándo.
   - Indicador "Docs 2/3" en la tarjeta y caja "Sin documentos" en el tablero.
   - Plazo de documentos dentro de la jerarquía de alertas.
   - Los documentos que bloquean (BL y levante en importación) dejan al chofer en "Esperando documentos".
8. **Modo Last Mile.** Interruptor de módulos para apagar cotizaciones y embarques. En el login: "Iniciar sesión", "Ingresar como chofer" e "Ingresar como bodega", con la misma tarjeta que Control de Horas.

**Pendiente de decisión del dueño:**
- **D1. Escena animada del login.** Resuelta: chofer y bodega entran por el login de DP Bridge, que ya tiene su escena.
- **D2. Lista de documentos.** Confirmada el 6-dic-2026:
  - Exportación: booking o liberación del vacío, factura y lista de empaque, declaración de exportación o DMC, VGM.
  - Importación: BL liberado (bloquea), levante o DMC (bloquea), factura y lista de empaque.
- **D3. Horas antes del retiro** para el aviso de documentos (confirmada: 24 h aviso y 6 h riesgo, como los demás plazos).

## Funcionalidad: brechas frente al modelo nuevo

| Brecha | Dónde se ve hoy | Impacto |
| --- | --- | --- |
| La coordinación solo la hace el admin (aprobar, reasignar, no-show, vencidos) | Panel admin: "Por aprobar", "Aprobadas automáticamente · se pueden revertir", "Posibles no-show" | Alto |
| Solo el cliente crea bookings | Botón "Nuevo booking Last Mile" solo en el perfil cliente | Alto |
| Un solo recorrido por contenedor; chofer y placa escritos a mano una vez | Estados `asignado → retiro → bodega → transito → entregado → devuelto` | Alto |
| No existe el chofer | El despacho marca por él | Alto |
| Bodega no marca en DP Bridge: lo simula "Control de Rampas" | Detalle del contenedor: "Simular lo que bodega hace… solo demo" | Alto |
| "Cargado y sellado" exige sello | Rampa: "Cerrar y sellar" | Medio |
| Documentos solo en importación (BL y levante); en exportación no hay control | Booking | Medio |
| Flota sin choferes, cédulas, camiones ni accesos a puertos | Configuración → Transportistas (solo número de cabezales) | Medio |
| El contacto dice "coordinación de DP World" | Caja "¿Problema con este viaje?" | Bajo |

## Menú y navegación por perfil

Regla general: secciones en el menú lateral, sin íconos, y grupo **Ayuda** con Notificaciones y Ver tutorial (pieza común).

| Perfil | Menú propuesto |
| --- | --- |
| Coordinación | En vivo (tablero por lugar) · Bookings Last Mile · Nuevo booking · Flota · Calendario · Indicadores · Bitácora · Ayuda |
| Transportista | Mis contenedores · Calendario · Mi flota · Ayuda |
| Chofer | Sin menú: Mis viajes → viaje → 2 botones (pantalla completa) |
| Bodega | Sin menú: Hoy en bodega → contenedor → estados (pantalla completa) |
| Admin | En vivo · Bookings · Indicadores · Calendario · Rampas (consulta) · Bitácora · Configuración (usuarios, módulos, plazos, WhatsApp, Uso de la app) · Ayuda. FF solo con el módulo encendido |
| Cliente | Mis bookings · Calendario · Ayuda (más Cotizaciones y Embarques si FF está encendido) |

## Reportería e indicadores (mismo criterio que Control de Horas)

En Control de Horas se encontraron "cuatro eficiencias distintas" y reportes repetidos, y se resolvió con **un solo indicador por concepto, una pantalla de Indicadores con pestañas, filtro de fechas y un catálogo de reportes**. Aquí se aplica lo mismo.

**Diagnóstico de hoy:**
1. **"Confirmados ≤ 1 h" pierde sentido.** Con un coordinador que asigna directo, ya no hay confirmaciones que esperar. Se reemplaza por tiempos de coordinación.
2. **"Retiro en ventana" y "Entrega en ventana" miden el contenedor completo**, no cada tramo ni quién lo hizo. Con choferes distintos por tramo, hay que medirlos por tramo.
3. **No se mide la bodega** (tiempo desde la llegada hasta la carga completa, esperas por mercancía), **ni los documentos**, **ni el costo evitable** (días de almacenaje y retención generados).
4. **Los plazos ya calculan "Almacenaje corriendo · n d"**, pero ese dato no llega a los reportes.
5. **Filtros:** los períodos de hoy son 30 d, 90 d, mes y todo. Falta "hoy", "7 días" y un rango de fechas, igual que en Control de Horas (T6).

**Indicadores unificados** (una pantalla "Indicadores" con pestañas: Resumen · Coordinación · Tramos y choferes · Bodega · Plazos y costo · Calidad del registro):

| Indicador | Definición única | Meta propuesta | Fuente (no la registra solo quien se mide) |
| --- | --- | --- | --- |
| Booking cargado a tiempo | Minutos desde que llega el correo (hora del adjunto o hora que indica el coordinador) hasta que el booking queda cargado | ≤ 60 min | Coordinador + adjunto |
| Asignado a tiempo | Minutos desde "Carga completa" o booking cargado hasta que hay chofer asignado | ≤ 30 min | Bodega / coordinador |
| Retiro en ventana (por tramo) | Hora de "Retirado" dentro de la ventana desde/hasta | 98 % | Chofer + foto del EIR (hora del puerto) |
| Entrega en ventana (por tramo) | Hora de "Entregado en puerto/bodega" dentro del plazo | 100 % | Chofer + EIR / bodega |
| Tiempo en bodega | Desde "Entregado en bodega" hasta "Carga/Descarga completa", con desglose de esperas por causa | Según la operación | Chofer → bodega |
| Tiempo listo sin salir | Desde "Carga completa" hasta "Retirado de bodega · lleno" | ≤ 4 h | Bodega → chofer |
| Documentos a tiempo | Documentos completos antes del límite (D3) | 95 % | Coordinador + adjunto |
| Plazos vencidos por responsable | Conteo de alertas de nivel 3 por transportista, bodega y coordinación | 0 | Plazos que mandan |
| Costo evitable | Días de almacenaje y retención corridos (luego en $, con las tarifas de la naviera) | 0 días | Plazos que mandan |
| Calidad del registro | % de contenedores con número, chofer, placa, EIR y sello completos | 95 % | Uso de la app (ya existe) |
| Incidencias por cada 100 contenedores | "Tengo un inconveniente" de chofer y bodega, con Pareto por causa | Bajar mes a mes | Chofer / bodega |

**Catálogo de reportes:** una fila "Reportes" que abre bloques: Servicio de coordinación (contrato de $350) · Tramos y choferes · Bodega · Plazos y costos · Documentos · Detalle de contenedores. Excel con una hoja por bloque.

**Reporte de servicio del contrato:** cada mes, una tabla con los indicadores de coordinación frente a la meta, en verde, ámbar o rojo. Es la base para renovar o ajustar el acuerdo.

## Estética, intuitividad y uso en celular

| # | Hallazgo o regla | Dónde | Arreglo |
| --- | --- | --- | --- |
| 1 | El chofer y bodega necesitan pantallas de un toque | Módulos nuevos | Pantalla completa, botón verde del estado que sigue y "Tengo un inconveniente" (bocetos aprobados) |
| 2 | Fondo pintado por el semáforo, como la pantalla de línea | Chofer y bodega | Verde, ámbar o rojo de fondo según el plazo |
| 3 | Textos de ayuda largos en modales | Nuevo booking, Turnos | Una línea más "¿Cómo funciona?" |
| 4 | Tutorial por perfil (pieza común) | Todos | Coordinación 6 pasos, chofer 3, bodega 3 |
| 5 | Cinta en celular sin cortes con los nombres nuevos | Coordinación, Bodega | Capturas a 390 px sin textos cortados |

## Seguridad, datos y arquitectura

| Riesgo | Detalle | Prioridad | Medida |
| --- | --- | --- | --- |
| Entrada por cédula sin PIN | Cualquiera que conozca la cédula puede marcar por el chofer | Media-alta | Cédula cifrada en el servidor (como `ch_personal`), sesión ligada al equipo, bloqueo de 15 min tras 5 intentos, hora de la marca puesta por el servidor, foto del EIR como respaldo |
| Prototipo en `localStorage` | Datos solo en el dispositivo; adopción y tiempo real no son reales | Alta para producción | Fase Supabase: todo detrás de `api` (pieza común), tablas por entidad y RLS por transportista, chofer y bodega |
| El histórico pesa el 83 % del estado | `hist` (reportes) crece con cada contenedor | Baja hoy (5 %) | Archivo mensual comprimido, como E2 de Control de Horas, al pasar 1 MB |
| Pruebas fuera del repo | Se perdieron al cambiar de contenedor | Alta | Pasarlas a `last-mile/tests/` dentro del repo |
| La empresa se audita a sí misma | Coordina y ejecuta | Media | Indicadores con fuente cruzada (chofer ↔ bodega ↔ EIR) y bitácora sin edición; el admin solo mira |
| Varios marcando el mismo contenedor | Chofer y bodega a la vez | Media | Solo se puede marcar el estado que sigue; si hay conflicto, gana la primera marca y la segunda recibe "ya fue marcado por…" |
| Sin señal en puerto | Marcas perdidas | Media | Cola local en IndexedDB, envío automático y hora real de la marca |

**Presupuesto de datos (regla de Control de Horas):**
- Guardar ids, no copias: chofer y camión por id de flota.
- No guardar lo que se recalcula (semáforos, tiempos, indicadores).
- No guardar vacíos.
- Cada PR dice cuántos bytes suma o resta, medido con Uso de la app.

## Instrucciones para Claude Code

Repositorio: `miguelarcangel-ctrl/inspeccion_contenedores-dpworld`, carpeta `last-mile/prototype/`.

**Reglas:**
- Leer `CLAUDE.md` y seguir los skills `linea-grafica` y `piezas-comunes`: español, sin íconos ni emojis, tema claro y oscuro, colores solo para estado.
- Una rama y un PR por tarea. Se fusiona sin preguntar con las pruebas y la vista previa de Vercel en verde.
- El `index.html` raíz (Control de Rampas) no se toca.
- Capturas en tema claro, en celular y PC.

**No hacer:**
- Conectar con Control de Rampas.
- Volver a poner aprobaciones del admin sobre el coordinador.
- Pedir PIN al chofer.

**Orden:** L0 → L1 → L2 → L3 → L4 → L5 → L6 → L7 → L8 → L9 → L10 → L11 → L12 → L13. L14 es la fase Supabase y va aparte.

| Tarea | Qué hacer | Efecto en datos | Criterio de aceptación |
| --- | --- | --- | --- |
| L0 · Pruebas en el repo (**hecha**: 11 grupos, 247 controles, `last-mile/tests/`) | Reconstruir las suites (full, ff, kb, agil, plz, bit, nt, cfg, impo, wa, push, hdr, uso) en `last-mile/tests/`, con un `run_tests.sh` | 0 | Todas en verde en local y antes de cada fusión |
| L1 · Modo Last Mile (**hecha**: interruptor de módulos; chofer y bodega entran por el mismo login cuando existan sus módulos, L7 y L8) | Interruptor "Módulos activos" (FF encendido o apagado) en Configuración. Login con "Iniciar sesión", "Ingresar como chofer" e "Ingresar como bodega", con la tarjeta de Control de Horas | +0.1 KB | Con FF apagado no aparecen Cotizaciones ni Embarques en ningún perfil |
| L2 · Perfil Coordinación con autonomía · **hecha** | Rol `coord` vinculado a una o más empresas. Mueve a ese perfil: asignar, reasignar, no-show, vencidos, cancelar. Quita "Por aprobar", "Revertir" y las reglas de aprobación como filtro. El admin queda en consulta | 0 | El coordinador asigna a sí mismo o a otro sin pasos intermedios; nada queda esperando al admin; todo en la bitácora |
| L3 · Carga de bookings por coordinación · **hecha** | Mismo formulario más "Cliente" y "Correo del cliente" (adjunto). Marca "Cargado por coordinación" con hora de llegada del correo | +0.1 KB por booking | El booking aparece en el tablero del cliente, del transportista y del admin |
| L4 · Documentos · **hecha** | Lista por booking (D2), pendiente o recibido con adjunto. "Docs n/m" en la tarjeta, caja "Sin documentos", plazo de documentos en `limites()` y bloqueo de retiro si falta uno que bloquea | +0.2 KB por booking | Falta un documento → ámbar y luego rojo; importación sin levante → el chofer ve "Esperando documentos" |
| L5 · Flota · **hecha** | En Configuración, "Flota" por transportista. Choferes: nombre, cédula (cifrada en el servidor), celular, licencia y vencimiento, puertos con vencimiento del acceso, activo. Camiones: placa, tipo, medida, seguro y revisión. Al asignar, la lista marca al que no cumple y explica el motivo | +0.3 KB por chofer | No se escribe chofer ni placa a mano en ningún flujo; se ve "Sin acceso a Manzanillo" y "Carnet vencido" |
| L6 · Tramos y estados · **hecha** | Modelo `c.tramos=[{chofer,camion,desde,hasta,marcas[]}]` más `c.bod={estado,desde,motivo}`. Estados de exportación e importación como en "Alcance". Migración de los datos actuales. Las ventanas y plazos se miden por tramo | ±0 (ids) | Reportes y plazos dan lo mismo que antes en los datos migrados |
| L7 · Módulo chofer · **hecha** | Entrada por cédula. "Mis viajes" con semáforo. Viaje con la lista de estados, botón del que sigue y "Tengo un inconveniente". Foto del EIR después de cada marca en puerto. Cola sin señal. Fondo pintado por el semáforo | +0.1 KB por marca | Recorrido completo de exportación e importación desde el celular (390 px) sin escribir nada |
| L8 · Módulo bodega · **hecha** | Entrada bodega → nombre → cédula. "Hoy en bodega" (en bodega, por llegar, completados). Estados de bodega con tiempo en el estado. Carga o descarga completa con sello opcional. Inconvenientes | +0.1 KB por contenedor | "Entregado en bodega" lo hace aparecer; "Retirado de bodega" lo saca; "Carga completa" avisa al coordinador |
| L9 · Tablero en vivo del coordinador · **hecha** | Seis columnas por lugar (por retirar, en ruta a bodega, en bodega, listo · asignar chofer, en ruta a puerto, entregado o devuelto), con quién, estado, desde cuándo y semáforo. Cajas que filtran. Asignación del chofer de un toque desde "Listo" | 0 | Cada marca de chofer o bodega mueve la tarjeta sin recargar |
| L10 · Avisos, WhatsApp y tutorial · **hecha** | Catálogo de avisos para coordinación, chofer y bodega: aviso y riesgo al coordinador y al dueño del tramo; alerta también al admin. Contacto "Coordinación de transporte" con el número de la empresa. Tutorial por perfil | 0 | Cada evento llega al perfil correcto y a nadie más; tutorial en cada perfil |
| L11 · Indicadores y reportería · **hecha** | Pantalla "Indicadores" con pestañas y definiciones únicas (tabla de arriba), filtro Hoy / 7 / 30 días / mes / rango, catálogo de reportes, reporte mensual del contrato de coordinación, Excel por bloque. Retirar "Confirmados ≤ 1 h" | 0 (se calcula) | Los totales cuadran con el detalle de contenedores; cada indicador tiene una línea que lo explica |
| L12 · Menú por perfil y pulido de celular · **hecha** | Menú propuesto, grupo Ayuda, textos de una línea, capturas a 390 px sin cortes | 0 | Coordinación ≤ 8 filas, transportista ≤ 4 |
| L13 · Espacio · **hecha** | Regla de presupuesto: ids en lugar de copias, sin vacíos. Archivo mensual del histórico cuando el estado pase de 1 MB. Bytes por PR | Resta | Uso de la app muestra el efecto; prueba de presupuesto con 100 contenedores de referencia |
| L14 · Fase Supabase (aparte) · **hecha** (lectura de correos queda para la fase posterior) | `api` sobre Supabase: tablas de bookings, contenedores, marcas, flota (cédula cifrada), documentos (Storage), bitácora sin UPDATE ni DELETE, RLS por entidad, hora del servidor, push con la app cerrada (modelo `push-marcaje`), lectura de correos en una fase posterior | Fuera de `localStorage` | Dos teléfonos ven la misma marca en segundos; un chofer no ve los viajes de otro |

Al terminar cada tarea, el PR lleva una captura en celular y otra en PC con datos de prueba y la marca de DP World.
