/* L10 · Avisos, WhatsApp y tutorial por perfil.
   Cada evento llega al perfil correcto y a nadie más (chofer dueño del tramo, personal de bodega, transportista,
   coordinación; la alerta vencida también al admin). Centro de avisos con no leídos. WhatsApp con soluciones rápidas
   por perfil y el contacto «Coordinación de transporte». Tutorial por perfil: sale la primera vez y se repite desde el menú. */
module.exports={nombre:'Avisos, WhatsApp y tutorial',async run({browser,ok,L}){
  const AV=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('dpw-lastmile-avisos')||'{}'));
  const tiene=(A,u,re,bk)=>(A[u]||[]).some(x=>re.test(x.t)&&(!bk||x.bk===bk));
  const p=await L.abrir(browser,{w:1280,h:900});
  await L.mod(p,`const me=state.flota.choferes.find(x=>x.ced==='8-745-1203'),z=state.flota.choferes.find(x=>x.carrierId==='c1'&&x.id!==me.id&&x.activo!==false),tr=state.flota.camiones.find(x=>x.carrierId==='c1'&&x.placa==='AK1043');
    state.flota.choferes.forEach(x=>delete x.notif);
    const t=(d,o)=>Object.assign({carrierId:'c1',driverId:d.id,truckId:tr.id,driver:d.n,plate:tr.placa,asg:Date.now()},o||{});
    const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.filter(c=>c.status==='asignado').length>=2);b.pickLoc='Patio Maersk · MIT';b.delLoc='MIT · Manzanillo';b.size="40' HC";
    const [c,d]=b.containers.filter(c=>c.status==='asignado');
    c.carrierId='c1';c.status='bodega';c.number='MSKU 710001-1';c.tramos=[t(me,{ret:Date.now()-3*HOUR,ent:Date.now()-2*HOUR})];c.bod={estado:'completa',desde:Date.now()-HOUR,hist:[]};
    d.carrierId='c1';d.status='retiro';d.number='MSKU 710002-2';d.tramos=[t(me,{ret:Date.now()-HOUR})];d.bod=null;
    const b2=state.bookings.find(x=>x!==b&&x.tipo!=='impo'&&x.containers.some(c=>c.status==='asignado'));const e=b2.containers.find(c=>c.status==='asignado');
    b2.containers.forEach(c=>{if(c!==e&&['publicado','confirmado','asignado'].indexOf(c.status)>=0){c.status='publicado';c.tramos=[];c.carrierId=null;}});
    e.carrierId='c1';e.tramos=[t(z)];b2.pickFrom=Date.now()-HOUR;b2.pickTo=Date.now()+3*HOUR;b2.delTo=Date.now()+5*DAY;b2.alertas={};b2.dchk=null;b2.aduana=Object.assign(b2.aduana||{},{bl:1,lev:1});
    state._r=[b.id,c.id,d.id,b2.id,e.id,me.id,z.id];state.bookings.forEach(x=>{if(x!==b2)x.alertas=x.alertas||{};});`);
  let s=await L.st(p);const [bid,cid,did,b2,eid,me,z]=s._r;
  const per=s.bodegas[0].personal.map(x=>x.id),otros=s.flota.choferes.filter(x=>x.id!==me&&x.id!==z).map(x=>x.id);
  // plazo en riesgo: transportista, chofer dueño del tramo y coordinación; ni admin ni bodega
  let A=await AV(p);const rie=/^En riesgo · Retiro de vacío/;
  ok(tiene(A,z,rie,b2),'plazo en riesgo → el chofer dueño del tramo');
  ok(tiene(A,'costa',rie)&&tiene(A,'coordina',rie),'plazo en riesgo → transportista y coordinación');
ok(!tiene(A,'admin',rie,b2)&&!per.some(u=>tiene(A,u,rie,b2))&&!otros.some(u=>tiene(A,u,rie,b2))&&!tiene(A,me,rie,b2)&&!tiene(A,'cernac',rie,b2),'plazo en riesgo → a nadie más (ni admin, ni bodega, ni otros choferes)');
  // vencido: también el admin; el chofer que apagó el interruptor no lo recibe
  await L.mod(p,`state.flota.choferes.find(x=>x.id===ARG).notif={ch_plz:true};const b=state.bookings.find(x=>x.id===ARG2);`.replace('ARG2',JSON.stringify(b2)),z);
  await L.mod(p,`const b=state.bookings.find(x=>x.id===ARG);b.pickTo=Date.now()-HOUR;`,b2);
  A=await AV(p);const alt=/^Alerta · Retiro de vacío/;
  ok(tiene(A,'admin',alt,b2)&&tiene(A,'coordina',alt)&&tiene(A,'costa',alt),'plazo vencido → también el admin');
  ok(!tiene(A,z,alt,b2),'el chofer con «Plazos de tus viajes» apagado no lo recibe');
  // coordinación asigna el chofer del tramo 2 desde el tablero en vivo
  await L.login(p,'coordina');await L.act(p,'asig2',{b:bid,c:cid,car:'c1'});
  const x2=await p.evaluate(m=>{const o=[...document.querySelectorAll('#fx-drv option')].find(x=>!x.disabled&&x.value&&x.value!==m);return o&&o.value;},me);
  await p.selectOption('#fx-drv',x2);await L.act(p,'asig2Do',{b:bid,c:cid,car:'c1'});
  A=await AV(p);
  ok(tiene(A,x2,/^Viaje asignado/),'chofer del tramo 2 → «Viaje asignado»');
  ok(per.every(u=>tiene(A,u,/^Chofer asignado/))&&tiene(A,'costa',/^Chofer asignado/),'personal de bodega y transportista → «Chofer asignado»');
  ok(!tiene(A,'coordina',/^Chofer asignado|^Viaje asignado/)&&!tiene(A,'admin',/^Chofer asignado/)&&!tiene(A,'cernac',/^Chofer asignado/)&&!tiene(A,me,/^Viaje asignado/),'nadie más: ni quien lo hizo, ni admin, ni cliente, ni otro chofer');
  // llega a bodega: personal de bodega y usuario bodega; no coordinación
  await L.act(p,'entBod',{b:bid,c:did});A=await AV(p);
  ok(per.every(u=>tiene(A,u,/^Llegó a bodega/))&&tiene(A,'bodega',/^Llegó a bodega/),'«Llegó a bodega» → personal y usuario de bodega');
  ok(!tiene(A,'coordina',/^Llegó a bodega/)&&!tiene(A,'costa',/^Llegó a bodega/),'«Llegó a bodega» → a nadie más');
  await L.salir(p);
  // centro de avisos del chofer, con insignia de no leídos
  const ced2=s.flota.choferes.find(x=>x.id===x2).ced;
  await L.act(p,'lgCh',{v:'1'});await p.fill('#lg-ced',ced2);await p.press('#lg-ced','Enter');await p.waitForTimeout(300);
  ok(await p.evaluate(()=>!!document.querySelector('#drawerNotif .badge')),'insignia de avisos sin leer en el menú');
  ok(/Ayuda/.test(await p.evaluate(()=>document.querySelector('.drawer-extra').textContent))&&await L.hay(p,'#drawerTut'),'grupo Ayuda con Notificaciones y Ver tutorial');
  await L.act(p,'notif');let t=await L.texto(p);
  ok(/Avisos recibidos · \d+ sin leer/.test(t)&&/Viaje asignado/.test(t)&&/MSKU 710001-1/.test(t),'centro de avisos con «Viaje asignado»');
  ok(/Viajes asignados/.test(t)&&/Plazos de tus viajes/.test(t)&&!/Bookings nuevos para ti/.test(t),'interruptores del chofer, solo los suyos');
  await L.act(p,'avLeer');ok(/todos leídos/.test(await L.texto(p))&&!(await p.evaluate(()=>!!document.querySelector('#drawerNotif .badge'))),'«Marcar todas como leídas»');
  await L.act(p,'close');
  // WhatsApp del chofer: soluciones rápidas y solo coordinación de transporte, con el viaje abierto en el mensaje
  await L.act(p,'chV',{v:'trip:'+bid+'|'+cid+'|2'});await L.act(p,'waOpen');t=await p.evaluate(()=>document.getElementById('waMenu').textContent);
  ok(/Soluciones rápidas/.test(t)&&/Demora o fila en el puerto/.test(t)&&/Coordinación de transporte/.test(t)&&!/Gerencia/.test(t),'chofer: soluciones rápidas y contacto «Coordinación de transporte»');
  const href=decodeURIComponent(await p.evaluate(()=>document.querySelector('#waMenu a[data-act="waGo"]').getAttribute('href')));
  ok(/Hola, soy .+ \(chofer de /.test(href)&&/MSKU 710001-1/.test(href),'el mensaje dice quién escribe y el contenedor del viaje');
  await L.act(p,'waGo');await L.salir(p);
  await L.login(p,'cernac');await L.act(p,'waOpen');t=await p.evaluate(()=>document.getElementById('waMenu').textContent);
  ok(/¿Dónde está mi contenedor\?/.test(t)&&/Gerencia/.test(t)&&!/Demora o fila/.test(t),'cliente: sus propios temas y todos los contactos');
  await L.act(p,'waGo');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();

  // ===== tutorial por perfil (navegador sin marca de prueba automática, para que salga solo)
  const q=await L.abrir(browser,{w:1280,h:900});await q.context().addInitScript(()=>Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false}));await q.reload();await q.waitForTimeout(300);
  const tour=async()=>{const r=[];const n=await q.evaluate(()=>document.querySelectorAll('#tour .tour-puntos i').length);
    for(let i=0;i<n;i++){r.push(await q.evaluate(()=>({h:document.getElementById('tour').dataset.hueco==='1',t:document.querySelector('#tour h3').textContent})));await L.act(q,'tutSig');}
    return r;};
  const abierto=()=>q.evaluate(()=>{const e=document.getElementById('tour');return !!e&&!e.hidden;});
  const esperados={coordina:6,costa:6,cernac:5,admin:7,bodega:6,ventas:4,opsff:4};
  for(const u of Object.keys(esperados)){
    await L.login(q,u);await q.waitForTimeout(800);
    const sale=await abierto(),P=sale?await tour():[];
    ok(sale&&P.length===esperados[u]+2&&P.slice(1,-1).every(x=>x.h)&&!P[0].h&&!P[P.length-1].h,u+': sale solo la primera vez, '+esperados[u]+' pasos con su parte resaltada'+(sale?'':' (no salió)')+' '+P.filter(x=>!x.h).map(x=>x.t).join(','));
    ok(!(await abierto()),u+': «Terminar» lo cierra');
    await L.salir(q);await L.login(q,u);await q.waitForTimeout(800);ok(!(await abierto()),u+': no se repite al volver a entrar');
    await L.act(q,'tutorial');ok(await abierto(),u+': «Ver tutorial» lo abre');await L.act(q,'tutSaltar');ok(!(await abierto()),u+': «Saltar» lo cierra');
    await L.salir(q);
  }
  // chofer y bodega: 3 pasos cada uno
  await L.act(q,'lgCh',{v:'1'});await q.fill('#lg-ced','8-745-1203');await q.press('#lg-ced','Enter');await q.waitForTimeout(900);
  let P=(await abierto())?await tour():[];ok(P.length===5&&P.slice(1,-1).every(x=>x.h),'chofer: 3 pasos con su parte resaltada '+P.map(x=>x.t+(x.h?'':'*')).join(','));await L.salir(q);
  await L.act(q,'lgBod',{v:'1'});const bod=await q.evaluate(()=>document.querySelector('[data-act="lgBodSel"][data-k="bod"]').dataset.v);await L.act(q,'lgBodSel',{k:'bod',v:bod});
  const pe=await q.evaluate(()=>document.querySelector('[data-act="lgBodSel"][data-k="per"]').dataset.v);await L.act(q,'lgBodSel',{k:'per',v:pe});
  const sB=await L.st(q);await q.fill('#lg-bced',sB.bodegas[0].personal.find(x=>x.id===pe).ced);await q.press('#lg-bced','Enter');await q.waitForTimeout(900);
  P=(await abierto())?await tour():[];ok(P.length===5&&P.slice(1,-1).every(x=>x.h),'bodega: 3 pasos con su parte resaltada '+P.map(x=>x.t+(x.h?'':'*')).join(','));
  ok(!q.errs.length,'tutorial sin errores JS '+q.errs.join(' | '));await q.context().close();
}};
