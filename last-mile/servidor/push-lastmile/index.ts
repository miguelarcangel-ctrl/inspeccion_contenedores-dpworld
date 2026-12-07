// Edge Function push-lastmile — avisos push y archivos de DP Bridge (Last Mile) · DP World Panamá
// Modelo: push-marcaje de Control de Horas. Pedidos (POST JSON):
//   {accion:'clave'}                              → clave pública VAPID (la primera vez la genera y la guarda)
//   {accion:'prueba', token, key, espera?}        → aviso de prueba a los teléfonos de quien lo pide (espera ≤ 30 s, para probar con la app cerrada)
//   {accion:'avisos', token, key, ids}            → manda por push los avisos que esa sesión acaba de crear (lm_avisos), una sola vez
//   {accion:'subir',  token, key, ruta}           → URL firmada para subir un archivo (PDF, JPG o PNG hasta 10 MB)
//   {accion:'ver',    token, key, ruta}           → URL firmada de 10 min para ver o descargar
//   {accion:'limpiar', token, key:'dp_bridge_test'} → borra los archivos de pruebas (solo admin)
// En demo y pruebas hay un tope de archivos (TOPE) para que la base no crezca.
// Las claves VAPID viven en lm_push_config; los archivos en el bucket privado lm-archivos/<key>/<ruta>.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const KEYS = ['dp_bridge', 'dp_bridge_demo', 'dp_bridge_test'];
const txt = (s: unknown, n: number) => String(s ?? '').slice(0, n);
const TOPE = 30;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'METODO' }, 405);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));

  let { data: cfg } = await sb.from('lm_push_config').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!cfg) {
    const k = webpush.generateVAPIDKeys();
    await sb.from('lm_push_config').insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey });
    ({ data: cfg } = await sb.from('lm_push_config').select('public_key, private_key').eq('id', 1).maybeSingle());
  }
  if (!cfg) return json({ error: 'CLAVES' }, 500);
  if (body.accion === 'clave') return json({ publicKey: cfg.public_key });

  if (!KEYS.includes(body.key)) return json({ error: 'KEY' }, 400);
  const { data: ses } = await sb.from('lm_sesiones').select('quien, rol, expires_at').eq('token', body.token).eq('key', body.key).maybeSingle();
  if (!ses || new Date(ses.expires_at) < new Date()) return json({ error: 'SESION' }, 401);

  if (body.accion === 'limpiar') {
    if (body.key !== 'dp_bridge_test' || ses.rol !== 'admin') return json({ error: 'PERMISO' }, 403);
    const { data: nombres } = await sb.rpc('lm_archivos', { p_key: body.key });
    const L = (nombres || []).map((x: any) => typeof x === 'string' ? x : x.lm_archivos);
    if (L.length) await sb.storage.from('lm-archivos').remove(L);
    return json({ ok: true, borrados: L.length });
  }

  if (body.accion === 'subir' || body.accion === 'ver') {
    const ruta = txt(body.ruta, 300);
    const { data: ok } = await sb.rpc('lm_ruta_ok', { p_token: body.token, p_key: body.key, p_ruta: ruta });
    if (!ok) return json({ error: 'PERMISO' }, 403);
    const path = body.key + '/' + ruta;
    if (body.accion === 'subir') {
      if (body.key !== 'dp_bridge') {
        const { data: nombres } = await sb.rpc('lm_archivos', { p_key: body.key });
        const L = (nombres || []).map((x: any) => typeof x === 'string' ? x : x.lm_archivos);
        if (L.length >= TOPE && !L.includes(path)) return json({ error: 'LIMITE', tope: TOPE }, 409);
      }
      const { data, error } = await sb.storage.from('lm-archivos').createSignedUploadUrl(path, { upsert: true });
      return error ? json({ error: 'STORAGE', detalle: error.message }, 500) : json({ ok: true, url: data.signedUrl, path });
    }
    const { data, error } = await sb.storage.from('lm-archivos').createSignedUrl(path, 600);
    return error ? json({ error: 'NO_EXISTE' }, 404) : json({ ok: true, url: data.signedUrl });
  }

  webpush.setVapidDetails('https://dp-bridge.vercel.app', cfg.public_key, cfg.private_key);
  const enviar = async (subs: any[], payload: unknown) => {
    let n = 0;
    for (const s of subs) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600, urgency: 'high' }); n++; }
      catch (e: any) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) await sb.from('lm_push_subs').delete().eq('endpoint', s.endpoint);
        else console.error('push', e && e.statusCode, e && e.body);
      }
    }
    return n;
  };

  if (body.accion === 'prueba') {
    const { data: subs } = await sb.from('lm_push_subs').select('endpoint, p256dh, auth').eq('key', body.key).eq('quien', ses.quien);
    const espera = Math.min(30, Math.max(0, Number(body.espera) || 0));
    const aviso = { titulo: 'Avisos activos', texto: espera ? 'Aviso de prueba con la app cerrada: este teléfono recibe los avisos.' : 'Este teléfono recibirá los avisos que elegiste.', tag: 'lm-prueba' };
    if (espera) {
      const tarea = new Promise((r) => setTimeout(r, espera * 1000)).then(() => enviar(subs || [], aviso));
      // @ts-ignore EdgeRuntime existe en Supabase Edge Functions
      if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) EdgeRuntime.waitUntil(tarea); else await tarea;
      return json({ ok: true, programado: espera, telefonos: (subs || []).length });
    }
    return json({ ok: true, enviados: await enviar(subs || [], aviso), telefonos: (subs || []).length });
  }

  if (body.accion === 'avisos') {
    const ids = (Array.isArray(body.ids) ? body.ids : []).map(Number).filter((x: number) => Number.isFinite(x)).slice(0, 200);
    if (!ids.length) return json({ ok: true, enviados: 0 });
    const { data: avs } = await sb.from('lm_avisos').select('id, para, titulo, texto, bk').eq('key', body.key).eq('de', ses.quien).eq('push_enviado', false).in('id', ids);
    let n = 0;
    for (const a of avs || []) {
      const { data: subs } = await sb.from('lm_push_subs').select('endpoint, p256dh, auth').eq('key', body.key).eq('quien', a.para);
      n += await enviar(subs || [], { titulo: a.titulo, texto: a.texto, tag: 'av' + a.id, bk: a.bk });
      await sb.from('lm_avisos').update({ push_enviado: true }).eq('id', a.id);
    }
    return json({ ok: true, enviados: n });
  }
  return json({ error: 'ACCION' }, 400);
});
