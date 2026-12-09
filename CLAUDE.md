## Marca propia (sin DP World)
Por decisión del dueño, ninguna app de este repo usa logos, nombre de marca en la cinta ni colores de DP World (DP World lo ve como uso no autorizado). Cada app se identifica con su propio nombre y un monograma (`.marca`: CR en Rampas, FP en Proveedores); Ruter (antes DP Bridge; `last-mile/prototype/`, publicado en crlruter.vercel.app) usa el logo de Crown Logistic Investment (`assets/logo-crown.png`, también en sus íconos). Todo sobre la paleta petróleo: #0f3b45 (principal), #14707e, #6fb6c1, verde #2fb380, rojo #e5484d; fondos oscuros #0b1519 / #11222a. Esta regla manda sobre el skill `linea-grafica` y sobre el kit de HubApp: si se vuelve a copiar el kit, no se traen logos (`dpworld-logo-*`), íconos ni colores índigo/morado de DP World. La estructura (login con frase y escena, tarjeta blanca, cinta, menú lateral) sigue igual.

## Línea gráfica
Esta app sigue la línea gráfica común de DP World Panamá, con **Last Mile** como molde: login con la frase de la app, una escena animada propia y la tarjeta blanca; cinta superior blanca; menú desplegable lateral con todas las secciones; sin íconos ni emojis. Antes de tocar el login, la cinta, la navegación o crear pantallas, sigue el skill `.claude/skills/linea-grafica/` (copia del que vive en HubApp: https://github.com/miguelarcangel-ctrl/HubApp/tree/main/.claude/skills/linea-grafica). El kit (`dpw-shell.css`, `dpw-shell.js`, escenas) se cambia en HubApp y se vuelve a copiar aquí; no se edita solo en esta app.

Las piezas que se repiten dentro de las apps (tutorial de arranque por perfil, notificaciones con interruptores, burbuja de WhatsApp, bitácora, estados con responsable, reclamos de externos, mapa por mes, adjuntos y portal para externos) siguen el skill `.claude/skills/piezas-comunes/`, también copiado de HubApp. La app de Facturas y Pagos a Proveedores (`proveedores/`) es su implementación de referencia.

## Publicar cambios
El dueño del repo autoriza de forma permanente, en cualquier sesión: al terminar un cambio, subirlo a una rama, abrir el pull request a `main` y fusionarlo sin pedir confirmación, siempre que las pruebas y el despliegue de vista previa de Vercel estén en verde. Si algo falla, se arregla antes de fusionar; si no se puede, se avisa sin fusionar.

## Pruebas
Las pruebas de DP Bridge viven en `last-mile/tests/` (ver su README). Antes de abrir o fusionar un PR que toque `last-mile/prototype/`, correr `node last-mile/tests/run_tests.js` y dejarlo en verde; cada función nueva suma su grupo de pruebas.
