# DP Bridge · servidor (fase L14)

Supabase, proyecto `control-horas-dpworld` (compartido con Control de Horas). Todo lo de DP Bridge lleva el prefijo `lm_`.

## Cómo está armado
- **Tablas por entidad**:
  - `lm_bookings`, `lm_contenedores`
  - `lm_marcas` (hora del servidor de cada marca)
  - `lm_choferes` y `lm_personal` (cédula cifrada con pgcrypto, clave en Vault, y huella para entrar), `lm_camiones`
  - `lm_bloques` (ajustes, transportistas, clientes, usuarios sin contraseña, cotizaciones…)
  - `lm_bitacora`, `lm_avisos`, `lm_push_subs`
- **Nadie lee ni escribe las tablas directo.**
  - RLS encendido y sin políticas; las tablas no tienen permisos para `anon`.
  - Todo pasa por funciones `lm_*` con un token de sesión.
- **Filtro por perfil en el servidor** (`lm_ve_cont`, `lm_ve_bk`, `lm_bloque`):

  | Perfil | Qué ve |
  |---|---|
  | Oficina | Todo |
  | Transportista | Lo suyo y lo ofertado a él |
  | Cliente | Lo de su cliente |
  | Chofer | Solo los viajes donde es el chofer |
  | Bodega | Lo que pasa por bodega |

- **Escrituras**: todas pasan por `lm_aplicar`, con las mismas reglas que la pantalla.
  - Un transportista no pasa viajes a otro.
  - Un chofer solo toca sus viajes.
  - Bodega solo cambia los campos de bodega.
  - Fuera de oficina, en listas compartidas, solo se agregan o cambian los elementos propios.
- **Hora del servidor**: cada marca nueva del contenedor, de los tramos y de la bitácora de bodega se guarda con la hora en que llega al servidor.
- **La bitácora y las marcas no admiten UPDATE, DELETE ni TRUNCATE** (lo impide un trigger).
- **Tiempo casi real**: la app pide `lm_cambios` cada 3 s desde la última versión.
  - Vuelve a mandar lo tocado en los últimos 15 s, para no perder escrituras que terminaron tarde.
- **Archivos**: bucket privado `lm-archivos`.
  - La función `push-lastmile` firma las URL para subir y ver, después de revisar con `lm_ruta_ok` que esa sesión puede abrir ese booking.
- **Avisos**: cada aviso queda en `lm_avisos` y se ve en el centro de avisos de quien lo recibe, en cualquier equipo.
  - `push-lastmile` lo manda por web-push (claves VAPID en `lm_push_config`) a los teléfonos registrados, aunque la app esté cerrada.

## Topes de demo y pruebas
Mientras se prueba y se muestra la demo, la base no crece más de lo que tienen los datos de ejemplo:
- **Bitácora, marcas, avisos y sesiones** de `dp_bridge_demo` y `dp_bridge_test`: se guarda solo lo más reciente (300, 300, 100 y 2 días). Se recorta cada vez que alguien guarda (`lm_recortar`).
- **Filas borradas**: se eliminan de verdad a los 10 minutos.
- **Reiniciar la demo** reemplaza los datos en vez de dejar los anteriores como borrados.
- **Archivos**: tope de 30 por espacio en demo y pruebas.
- **La prueba automática (suite 25)** vacía el espacio de pruebas al terminar, archivos incluidos (`lm_limpiar_prueba` y la acción `limpiar` de `push-lastmile`).
- **Producción (`dp_bridge`) no tiene estos recortes**: su bitácora y sus marcas no se pueden borrar.

El espacio `dp_bridge_demo` se borró al arrancar la operación real (dic 2026): la demo ahora corre solo en el navegador con `?demo`.

## Espacios de datos (`key`)
| key | Uso |
|---|---|
| `dp_bridge_test` | Pruebas automáticas (`?datos=prueba`, suite 25). |
| `dp_bridge` | Operación real en crlruter.vercel.app (dp-bridge.vercel.app redirige aquí). Arrancó con solo la estructura: configuración, Bodega CLP sin personal, cliente CERNAC y el usuario `admin`. La app nunca lo siembra ni lo reinicia; la estructura se generó con `window.DPB_estructura(clave)` y se cargó con `lm_aplicar` desde SQL. |

Sin `servidor.js`, abriendo el archivo directo, con `?local=1` o con `?demo` (la demo del menú), la app guarda todo en el equipo con los datos de ejemplo. Las suites 1 a 24 corren así.

## Archivos
- `esquema.sql`: tablas, funciones y permisos (aplicado como migraciones `lm_dp_bridge_tablas`, `lm_dp_bridge_funciones` y `lm_login_variable`).
- `push-lastmile/index.ts`: Edge Function (avisos push y URLs firmadas de archivos).
- `../prototype/servidor.js`: dirección del proyecto, clave pública y espacio que usa cada dirección.

## Pendiente para producción
- Cargar los usuarios, la flota y el personal reales en `dp_bridge` y encender ese espacio en `servidor.js`.
- Lectura de correos (fase posterior del plan).

## Conexión con Control de Rampas (`rampas.sql`)

Ruter y la app de Rampas (`index.html` en la raíz) comparten la base de Supabase. Dos disparadores las conectan; ya están instalados en producción (migraciones `ruter_rampas_conexion` `ruter_rampas_trae_estado_al_escribir_numero`, `rampas_booking_mercancia_columnas` `rampas_booking_mercancia_desde_ruter` `ruter_cargado_esperando_documentos`, `ruter_lm_rampas_lectura` y `ruter_lm_rampas_todas`).

| Sentido | Cuándo | Qué hace |
|---|---|---|
| Ruter → Rampas | El chofer marca «Entregado en bodega» (o se escribe el número de uno que ya llegó) | Crea la operación en Rampas: «En espera de rampa», SALIDA en exportación / ENTRADA en importación, con número, cliente, transportista, chofer y placa. No duplica si el contenedor ya está en Rampas. |
| Rampas → Ruter | Bodega mueve la operación en Rampas | En rampa, inspeccionado, 20 % o 50 % → «Cargando» (o «Descargando») con la rampa; inspección no apta → «No se puede cargar»; 100 % o un paso posterior → «Carga completa» y etapa «Cargado en bodega»; 100 % y luego «Espera de docs» → «Cargado · esperando documentos» (sigue en su rampa) hasta que bodega lo manda a puerto o a buffer; una espera sin haber llegado al 100 % no cuenta como cargado; el sello de Rampas llena el de Ruter (si no coincide, lo anota en la bitácora). Si el contenedor llega a Rampas sin que el chofer lo marcara, Ruter registra la llegada. |
| Booking y mercancía en Rampas | Se registra o edita una operación en Rampas | Si el contenedor está en Ruter, Rampas toma su booking; con el booking (de Ruter o escrito a mano) toma la mercancía («Mercancía / carga» del booking). Lo que bodega escribe a mano no se pisa. |
| Vista «Rampas» de Ruter | Admin, coordinación o bodega abre Rampas en Ruter (producción) | `lm_rampas` devuelve las operaciones de Control de Rampas (sin las cerradas con EIR) y Ruter dibuja el mismo muelle: CLP / MSL / Ambas, mismas rampas, estados, colores, booking y tiempo, con los mismos contadores. Solo lectura; se refresca cada 20 s. El demo sigue con su muelle simulado. |
| Rampas → Ruter (tarde) | Se escribe o corrige en Ruter el número de un contenedor que bodega ya registró en Rampas, o se corrige el número en Rampas | Trae a Ruter lo que ya tiene Rampas: llegada con la hora en que bodega lo registró, rampa, inspección, carga y sello. No crea otra operación en Rampas. |

Todo lo que escribe Rampas en Ruter pasa por `lm_aplicar` con la hora del servidor y queda en la bitácora como «Rampas: …». Un error de la conexión no impide guardar en ninguna de las dos apps. Para probar sin tocar producción: dentro de una transacción, `set_config('rt.key','dp_bridge_test',true)` y `rollback` al final.
