/* L14 · Servidor (Supabase, espacio dp_bridge_test). Prueba en vivo con varios «teléfonos» (contextos del navegador):
   la marca del chofer llega a bodega en segundos con la hora del servidor (el teléfono del chofer tiene el reloj
   corrido 2 h a propósito), un chofer solo ve sus viajes y deja de ver uno reasignado, un transportista no ve lo de otro,
   bitácora y avisos entre equipos, archivo en Storage y nadie lee las tablas sin sesión. Necesita red. */
const SRV={url:'https://nfqunrphpkopfodmcwar.supabase.co',anon:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5mcXVucnBocGtvcGZvZG1jd2FyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5NzI1NjgsImV4cCI6MjA5MjU0ODU2OH0.KdiHB3Vh8uHzVxBaQvmXDBhZRsyWf-4K095Znvrb_jg',key:'dp_bridge_test'};
const CACHE='dpw-lastmile-srv-'+SRV.key;
module.exports={nombre:'Servidor (Supabase)',async run({ok,L}){
  const prox=process.env.HTTPS_PROXY||process.env.https_proxy;
  const browser=await L.pw.chromium.launch(prox?{proxy:{server:prox}}:{});
  const tel=async({w=390,h=844,reloj=0}={})=>{const ctx=await browser.newContext({viewport:{width:w,height:h},ignoreHTTPSErrors:true});
    await ctx.addInitScript(([c,off])=>{window.DPB_SERVIDOR=c;if(off){const n=Date.now.bind(Date);Date.now=()=>n()+off;}},[SRV,reloj]);
    const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(L.BASE);await p.evaluate(()=>{localStorage.clear();localStorage.setItem('dpw_tema','light');});await p.goto(L.BASE);await p.waitForTimeout(1500);return p;};
  const est=p=>p.evaluate(K=>{const r=JSON.parse(localStorage.getItem(K)||'null');return r&&r.state?window.DPB_formato.unpack(r.state):null;},CACHE);
  const ses=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('dpw-lastmile-ses')||'null'));
  const hasta=async(fn,ms=12000)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await fn())return Date.now()-t0;await new Promise(r=>setTimeout(r,400));}return -1;};
  const rpc=(p,f,a)=>p.evaluate(async([S,f,a])=>{const r=await fetch(S.url+'/rest/v1/rpc/'+f,{method:'POST',headers:{apikey:S.anon,Authorization:'Bearer '+S.anon,'Content-Type':'application/json'},body:JSON.stringify(a)});return {st:r.status,j:await r.json().catch(()=>null)};},[SRV,f,a]);
  const entrar=async(p,u)=>{await p.fill('#lg-user',u);await p.fill('#lg-pass','demo');await p.press('#lg-pass','Enter');return hasta(()=>p.evaluate(K=>{const r=JSON.parse(localStorage.getItem(K)||'null');return !!(r&&r.ui&&r.ui.auth);},CACHE),15000);};

  // 1 · admin reinicia el espacio de pruebas
  const A=await tel({w:1280,h:900});
  // el espacio de pruebas empieza vacío: la app lo siembra con los datos de ejemplo al abrir
  ok(await hasta(async()=>{const r=await rpc(A,'lm_bodega_publica',{p_key:SRV.key});return r.st===200&&r.j.length>0;},30000)>=0,'el espacio de pruebas vacío se siembra al abrir la app');
  const okA=await entrar(A,'admin');ok(okA>=0,'admin entra con usuario y contraseña validados en el servidor');
  if(okA<0){ok(false,'el servidor no responde: '+(await A.evaluate(()=>document.getElementById('lg-err').textContent)));await browser.close();return;}
  await L.act(A,'reset');
  ok(await hasta(async()=>/reiniciada en el servidor/.test(await L.texto(A)),20000)>=0,'admin reinicia la demo en el servidor');
  let s=await est(A);ok(s&&s.bookings.length>0&&s.hist.length>0&&s.flota.choferes.length>0,'el estado llega del servidor (bookings, histórico y flota)');
  ok(s.flota.choferes.every(x=>/^\S+-\d+-\d+$/.test(x.ced||'')),'oficina recibe las cédulas descifradas');
  await L.sec(A,'config');ok(/Datos en el servidor \(espacio dp_bridge_test\): al día/.test(await A.evaluate(()=>(document.getElementById('usoSrv')||{}).textContent||'')),'Uso de la app dice que los datos están en el servidor y al día');

  // escenario: un contenedor de exportación asignado a José Batista (tramo 1), preparado como admin por el servidor
  const me=s.flota.choferes.find(x=>x.ced==='8-745-1203'),tr=s.flota.camiones.find(x=>x.carrierId==='c1');
  const b=s.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.status==='asignado'));
  const cont=Object.assign({},b.containers.find(c=>c.status==='asignado'),{status:'asignado',carrierId:'c1',number:'',bod:null,
    tramos:[{carrierId:'c1',driverId:me.id,truckId:tr.id,driver:me.n,plate:tr.placa,asg:Date.now()}]});
  const otros=[];s.bookings.concat(s.hist).forEach(x=>x.containers.forEach(c=>{if(c.id!==cont.id&&(c.driverId===me.id||(c.tramos||[]).some(t=>t&&t.driverId===me.id))){
    const d=JSON.parse(JSON.stringify(c));delete d.driverId;(d.tramos||[]).forEach(t=>{if(t&&t.driverId===me.id)t.driverId='otro';});otros.push({id:c.id,booking_id:x.id,data:d});}}));
  const tk=(await ses(A)).tok;
  let r=await rpc(A,'lm_guardar',{p_token:tk,p_key:SRV.key,p_cambios:{contenedores:[{id:cont.id,booking_id:b.id,data:cont}].concat(otros)}});
  ok(r.st===200&&r.j.ok&&!r.j.ignorados.length,'admin asigna el viaje a José por el servidor');

  // 2 · chofer (reloj del teléfono 2 h atrás) y bodega en otro teléfono
  const C=await tel({reloj:-2*3600e3}),Bd=await tel({w:1280,h:900});
  await L.act(C,'lgCh',{v:'1'});await C.fill('#lg-ced','8-745-1203');await C.press('#lg-ced','Enter');
  ok(await hasta(async()=>/José Batista/.test(await C.evaluate(()=>(document.getElementById('hdr-role')||{}).textContent||'')),15000)>=0,'el chofer entra con su cédula validada en el servidor');
  await entrar(Bd,'bodega');
  let sc=await est(C);const suyos=sc.bookings.concat(sc.hist).flatMap(x=>x.containers);
  ok(suyos.length>=1&&suyos.every(c=>c.driverId===me.id||(c.tramos||[]).some(t=>t&&t.driverId===me.id)),'el chofer recibe solo sus viajes ('+suyos.length+' contenedores, ninguno de otro chofer)');
  ok(sc.flota.choferes.length===1&&sc.flota.choferes[0].id===me.id,'el chofer no recibe la flota ni las cédulas de otros');
  ok(!sc.quotes.length&&!sc.ships.length,'el chofer no recibe cotizaciones ni embarques');

  // 3 · la marca del chofer aparece en el teléfono de bodega en segundos, con la hora del servidor
  await L.act(C,'chV',{v:'trip:'+b.id+'|'+cont.id+'|1'});const t0=Date.now();
  await L.act(C,'chMark',{b:b.id,c:cont.id,n:'1'});
  const enB=async()=>{const x=await est(Bd),bb=x&&x.bookings.find(y=>y.id===b.id),c=bb&&bb.containers.find(y=>y.id===cont.id);return c&&c.status==='retiro'?c:null;};
  const ms=await hasta(async()=>!!(await enB()),15000);
  ok(ms>=0&&ms<=8000,'dos teléfonos: bodega ve «retiro» '+(ms<0?'nunca':'a los '+(ms/1000).toFixed(1)+' s')+' (máximo 8 s)');
  const cb=await enB()||{t:{},tramos:[{}]};
  ok(Math.abs((cb.t.retiro||0)-t0)<120000,'la marca lleva la hora del servidor, no la del teléfono corrido 2 h (diferencia '+Math.round(((cb.t.retiro||0)-t0)/1000)+' s)');
  ok(cb.tramos[0]&&Math.abs((cb.tramos[0].ret||0)-t0)<120000,'el tramo también lleva la hora del servidor');
  // el chofer recibe la misma hora de vuelta
  ok(await hasta(async()=>{const x=await est(C),c=x.bookings.concat(x.hist).flatMap(y=>y.containers).find(y=>y.id===cont.id);return c&&Math.abs((c.t.retiro||0)-t0)<120000;},10000)>=0,'el teléfono del chofer queda con la hora del servidor');

  // 4 · foto del EIR a Storage y bodega la puede abrir; aviso «Llegó a bodega» en el otro teléfono
  await C.setInputFiles('#ch-eir',{name:'eir.jpg',mimeType:'image/jpeg',buffer:Buffer.from('foto eir de prueba')});await C.waitForTimeout(800);
  await L.act(C,'chMark',{b:b.id,c:cont.id,n:'1'});
  ok(await hasta(async()=>{const c=await enB().catch(()=>null);const x=await est(Bd),bb=x.bookings.find(y=>y.id===b.id),cc=bb&&bb.containers.find(y=>y.id===cont.id);return cc&&cc.bod&&cc.bod.estado==='llego';},12000)>=0,'«Entregado en bodega» llega al teléfono de bodega');
  ok(await hasta(()=>Bd.evaluate(()=>{const A=JSON.parse(localStorage.getItem('dpw-lastmile-avisos')||'{}');return (A.bodega||[]).some(a=>a.t==='Llegó a bodega'&&a.id);}),12000)>=0,'aviso «Llegó a bodega» en el centro de avisos del otro teléfono');
  const pr=((await enB().catch(()=>null))||{});const x=await est(Bd),cc=x.bookings.find(y=>y.id===b.id).containers.find(y=>y.id===cont.id),eir=(cc.proofs||[]).find(z=>z.type==='EIR retiro');
  ok(!!eir,'la prueba EIR está en el contenedor');
  if(eir){const tb=(await ses(Bd)).tok,ruta=(b.id+'/'+cont.id+'/'+eir.name).replace(/[^A-Za-z0-9._\/-]/g,'_');
    const v=await Bd.evaluate(async([S,tok,ruta])=>{const r=await fetch(S.url+'/functions/v1/push-lastmile',{method:'POST',headers:{apikey:S.anon,Authorization:'Bearer '+S.anon,'Content-Type':'application/json'},body:JSON.stringify({accion:'ver',key:S.key,token:tok,ruta:ruta})}).then(r=>r.json());
      if(!r.url)return 'sin url '+JSON.stringify(r);const f=await fetch(r.url);return f.ok?await f.text():'HTTP '+f.status;},[SRV,tb,ruta]);
    ok(v==='foto eir de prueba','la foto del EIR quedó en Storage y bodega la abre con URL firmada ('+String(v).slice(0,40)+')');}

  // 5 · bitácora del servidor
  ok(await hasta(async()=>((await est(A)).log||[]).some(l=>/José Batista \(chofer\) marcó/.test(l.t)&&typeof l.id==='number'),12000)>=0,'la marca queda en la bitácora del servidor y admin la ve');

  // 6 · reasignado a otro chofer: deja de verlo en segundos
  const otro=s.flota.choferes.find(y=>y.carrierId==='c1'&&y.id!==me.id);
  const x2=await est(A),c2=JSON.parse(JSON.stringify(x2.bookings.find(y=>y.id===b.id).containers.find(y=>y.id===cont.id)));
  c2.tramos[0].driverId=otro.id;c2.tramos[0].driver=otro.n;c2.driverId=otro.id;c2.driver=otro.n;
  r=await rpc(A,'lm_guardar',{p_token:tk,p_key:SRV.key,p_cambios:{contenedores:[{id:cont.id,booking_id:b.id,data:c2}]}});
  ok(await hasta(async()=>{const y=await est(C);return !y.bookings.concat(y.hist).some(z=>z.containers.some(c=>c.id===cont.id));},12000)>=0,'viaje reasignado: el chofer deja de verlo en segundos');
  // y el servidor no le deja tocarlo
  const tc=(await ses(C)).tok;
  r=await rpc(C,'lm_guardar',{p_token:tc,p_key:SRV.key,p_cambios:{contenedores:[{id:cont.id,booking_id:b.id,data:Object.assign({},c2,{status:'transito'})}]}});
  ok(r.st===200&&r.j.ignorados.length===1,'el servidor rechaza que el chofer cambie un viaje que no es suyo');

  // 7 · transportista: no ve contenedores de otro transportista
  const T=await tel({w:1280,h:900});await entrar(T,'istmo');const st2=await est(T);
  const ajenos=st2.bookings.concat(st2.hist).flatMap(z=>z.containers).filter(c=>c.carrierId&&c.carrierId!=='c2');
  ok(st2.bookings.length+st2.hist.length>0&&!ajenos.length,'transportista Istmo: ningún contenedor de otro transportista ('+ajenos.length+')');
  ok(st2.flota.choferes.every(y=>y.carrierId==='c2'),'transportista Istmo: solo su flota');

  // 8 · sin sesión no se lee nada; las tablas no se abren directo
  const d=await A.evaluate(async S=>(await fetch(S.url+'/rest/v1/lm_contenedores?select=id&limit=1',{headers:{apikey:S.anon,Authorization:'Bearer '+S.anon}})).status,SRV);
  ok(d===401||d===403,'leer la tabla directo con la clave pública: negado ('+d+')');
  r=await rpc(A,'lm_cambios',{p_token:'00000000-0000-0000-0000-000000000000',p_key:SRV.key,p_desde:0});
  ok(r.st>=400&&/SESION/.test(JSON.stringify(r.j)),'pedir datos con una sesión falsa: negado');
  r=await rpc(A,'lm_login',{p_key:SRV.key,p_u:'admin',p_pass:'otra'});ok(r.st>=400&&/CREDENCIALES/.test(JSON.stringify(r.j)),'contraseña equivocada: negado');

  for(const p of [A,C,Bd,T])ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));

  // 9 · la prueba no deja nada en la base: se vacía el espacio de pruebas (archivos y filas)
  const f=await A.evaluate(async([S,tok])=>(await fetch(S.url+'/functions/v1/push-lastmile',{method:'POST',headers:{apikey:S.anon,Authorization:'Bearer '+S.anon,'Content-Type':'application/json'},body:JSON.stringify({accion:'limpiar',key:S.key,token:tok})})).json(),[SRV,tk]);
  ok(f&&f.ok,'archivos de prueba borrados de Storage ('+(f&&f.borrados)+')');
  r=await rpc(A,'lm_limpiar_prueba',{p_token:tk});ok(r.st===200&&r.j.ok,'espacio de pruebas vaciado al terminar');
  r=await rpc(A,'lm_bodega_publica',{p_key:SRV.key});ok(r.st===200&&Array.isArray(r.j)&&!r.j.length,'la base queda sin datos de prueba');
  await browser.close();
}};
