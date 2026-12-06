/* L8 · Módulo bodega: entra bodega → nombre → cédula. «Hoy en bodega» (en bodega, por llegar, listos, completados).
   Estados con el tiempo en cada uno; los que traban piden motivo de un toque; «Carga completa» con sello opcional avisa a coordinación. */
module.exports={nombre:'Módulo bodega',async run({browser,ok,L}){
  const p=await L.abrir(browser,{w:390,h:844});
  ok(/Ingresar como bodega/.test(await L.texto(p)),'el login ofrece «Ingresar como bodega»');
  // escenario: una exportación recién entregada en bodega y una en camino
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.status==='asignado'));const [c,d]=b.containers.filter(c=>c.status==='asignado');
    const t={carrierId:c.carrierId||'c1',driver:'José Batista',plate:'AK1043',ret:Date.now()-2*HOUR};
    c.status='retiro';c.number='MSKU 482193-7';c.tramos=[Object.assign({},t,{ent:Date.now()-HOUR})];c.bod={estado:'llego',desde:Date.now()-HOUR,hist:[]};
    if(d){d.status='retiro';d.number='MSKU 482194-1';d.tramos=[Object.assign({},t)];d.bod=null;}
    state._r=[b.id,c.id,d?d.id:null];`);
  let s=await L.st(p);const [bid,cid,did]=s._r;const C=async()=>(await L.st(p)).bookings.find(z=>z.id===bid).containers.find(z=>z.id===cid);
  await L.act(p,'lgBod',{v:'1'});ok(/¿En qué bodega estás\?/.test(await L.texto(p))&&!(await L.visible(p,'#lg-pass')),'paso 1: elige la bodega');
  const bod=await p.evaluate(()=>document.querySelector('[data-act="lgBodSel"][data-k="bod"]').dataset.v);
  await L.act(p,'lgBodSel',{k:'bod',v:bod});ok(/Ana Morales/.test(await L.texto(p))&&/quién eres/.test(await L.texto(p)),'paso 2: elige su nombre');
  const ana=await p.evaluate(()=>[...document.querySelectorAll('[data-act="lgBodSel"][data-k="per"]')].find(x=>/Ana Morales/.test(x.textContent)).dataset.v);
  await L.act(p,'lgBodSel',{k:'per',v:ana});ok(/Hola, Ana/.test(await L.texto(p))&&await L.visible(p,'#lg-bced'),'paso 3: su cédula');
  await p.fill('#lg-bced','8-745-1203');await p.press('#lg-bced','Enter');await p.waitForTimeout(200);
  ok(/no coincide con Ana Morales/.test(await p.evaluate(()=>document.getElementById('lg-err').textContent)),'la cédula debe ser la de esa persona');
  await p.fill('#lg-bced','3-712-1045');await p.press('#lg-bced','Enter');await p.waitForTimeout(300);
  ok(/Ana Morales/.test(await p.evaluate(()=>document.getElementById('hdr-role').textContent)),'entra: bodega y nombre en la cinta');
  ok(JSON.stringify(await p.evaluate(()=>[...new Set([...document.querySelectorAll('[data-act="sec"]')].map(x=>x.dataset.k))]))==='["main"]','menú con una sola sección: Hoy en bodega');
  let t=await L.texto(p);ok(/Hoy en bodega/.test(t)&&/MSKU 482193-7/.test(t),'«Entregado en bodega» lo hace aparecer en bodega');
  if(did)ok(/Por llegar · \d/.test(t)&&/MSKU 482194-1/.test(t),'el que viene en camino sale en «Por llegar»');
  await L.act(p,'bkV',{v:'c:'+bid+'|'+cid});t=await L.texto(p);
  ok(/Estado en bodega/.test(t)&&/Cargando/.test(t)&&/En espera de mercancía/.test(t)&&/No se puede cargar/.test(t),'estados de exportación');
  ok(/Carga completa/.test(t),'botón «Carga completa»');
  await L.act(p,'bkEst',{b:bid,c:cid,e:'cargando'});let c=await C();ok(c.bod.estado==='cargando','marca «Cargando»');
  ok(/Desde \d{1,2}:\d{2} · \d+ min/.test(await L.texto(p)),'muestra desde cuándo y cuánto tiempo');
  await L.act(p,'bkEst',{b:bid,c:cid,e:'no_carga'});ok(/qué pasó/.test(await L.texto(p))&&/Falta mercancía/.test(await L.texto(p)),'«No se puede cargar» pide el motivo de un toque');
  await L.act(p,'bkMot',{v:'Falta mercancía'});c=await C();ok(c.bod.estado==='no_carga'&&c.bod.motivo==='Falta mercancía','estado con motivo');
  s=await L.st(p);ok(s.log.some(l=>/Bodega · Ana Morales: no se puede cargar .* Falta mercancía/.test(l.t)&&l.u===ana),'bitácora con la persona de bodega');
  await L.act(p,'bkEst',{b:bid,c:cid,e:'cargando'});
  await L.act(p,'bkFin',{b:bid,c:cid});c=await C();
  ok(c.status==='bodega'&&c.bod.estado==='completa'&&!c.seal,'«Carga completa» sin sello');
  ok(/ya lo ve coordinación/.test(await L.texto(p))&&await L.hay(p,'#bk-sello'),'pregunta por el sello (opcional)');
  await L.act(p,'bkSello',{b:bid,c:cid,v:'0'});c=await C();ok(!c.seal,'«Sin sello por ahora»');
  t=await L.texto(p);ok(/Listos · esperando que salgan · \d/.test(t)&&/Esperando chofer de coordinación/.test(t),'queda en «Listos» esperando el chofer de coordinación');
  ok(/Completados hoy · [1-9]/.test(t),'cuenta en «Completados hoy»');
  // coordinación asigna y el chofer retira: sale de bodega
  await L.mod(p,`const b=state.bookings.find(x=>x.id===${JSON.stringify(bid)}),c=b.containers.find(x=>x.id===${JSON.stringify(cid)});c.tramos[1]={carrierId:'c1',driver:'Ricardo Morán',plate:'AK2210',asg:Date.now(),ret:Date.now()};c.status='transito';`);
  t=await L.texto(p);ok(!/MSKU 482193-7 · /.test(t.split('Completados hoy')[0]),'«Retirado de bodega» lo saca de bodega');
  // sello después
  await L.salir(p);ok(await L.visible(p,'#lg-user'),'salir vuelve al login normal');
  // personal de bodega en configuración
  await L.login(p,'coordina');await L.sec(p,'config');ok(/Personal de bodega/.test(await L.texto(p)),'coordinación administra el personal de bodega');
  await p.fill('#bp-n','Marta Ríos');await p.fill('#bp-ced','8-811-2020');await L.act(p,'bpAdd');s=await L.st(p);
  ok(s.bodegas[0].personal.some(x=>x.n==='Marta Ríos'&&x.ced==='8-811-2020'),'agrega personal');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
