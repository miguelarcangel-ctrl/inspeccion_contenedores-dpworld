/* DP Bridge · servidor (fase L14)
   Con este archivo, la app guarda y lee en Supabase (proyecto compartido con Control de Horas, tablas lm_*).
   La clave es la pública (anon): sola no da acceso a ninguna tabla; todo pasa por funciones lm_* con sesión.
   · dp-bridge.vercel.app            → espacio dp_bridge_demo (prototipo público con datos de ejemplo)
   · …?datos=prueba                  → espacio dp_bridge_test (pruebas automáticas)
   · …?local=1 o abrir el archivo    → sin servidor: todo en este equipo, como antes
   Producción (dp_bridge) se enciende cuando estén los usuarios reales. */
(function () {
  var q = location.search;
  if (location.protocol.indexOf('http') !== 0 || /[?&]local=1/.test(q)) return;
  window.DPB_SERVIDOR = {
    url: 'https://nfqunrphpkopfodmcwar.supabase.co',
    anon: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5mcXVucnBocGtvcGZvZG1jd2FyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5NzI1NjgsImV4cCI6MjA5MjU0ODU2OH0.KdiHB3Vh8uHzVxBaQvmXDBhZRsyWf-4K095Znvrb_jg',
    key: /[?&]datos=prueba/.test(q) ? 'dp_bridge_test' : 'dp_bridge_demo'
  };
})();
