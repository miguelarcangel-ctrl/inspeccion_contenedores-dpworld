/* Bolsa de sellos del booking: quien los tenga primero (coordinación o el cliente) los carga;
   quedan libres hasta que el cliente (o coordinación por su indicación) dice qué sello va en cada contenedor. */
module.exports={nombre:'Sellos del booking',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  await L.mod(p,`const base=state.bookings.find(x=>x.tipo!=='impo'),now=Date.now();
    const c=(id,n)=>({id:id,seq:n,status:'asignado',carrierId:'c1',number:'TSTU500000'+n,driver:'',plate:'',seal:'',tara:3750,loaded:null,proofs:[],cita:{at:now+HOUR},t:{publicado:now-HOUR,asignado:now-HOUR}});
    state.bookings=[Object.assign(JSON.parse(JSON.stringify(base)),{id:'sX',ref:'SELLOS',clientId:'k1',qty:3,pickFrom:now-DAY,pickTo:now+10*HOUR,delFrom:now,delTo:now+6*DAY,publishedAt:now-HOUR,slaMin:99999,mode:'directo',directTo:'c1',alertas:{},venc:{},dchk:{},containers:[c('y1',1),c('y2',2),c('y3',3)]})];`);
  const bk=async()=>{await p.waitForTimeout(150);return (await L.st(p)).bookings[0];};
  // coordinación carga los sellos (llegan antes que la asignación del cliente)
  await L.act(p,'detail',{id:'sX'});
  ok(await L.hay(p,'#sheet .sl-sec'),'el detalle de una exportación tiene «Sellos del booking»');
  await p.fill('#sl-add','ml-111, ML-222 ml-333 ML-111');await p.click('#sheet [data-act="slAdd"]');
  let b=await bk();ok((b.sellos||[]).map(x=>x.s).join()==='ML-111,ML-222,ML-333','los sellos se cargan en mayúsculas y sin repetir');
  ok(b.containers.every(c=>!c.seal),'cargar sellos no los asigna a ningún contenedor');
  await L.sec(p,'main');ok(await p.evaluate(()=>/Sellos recibidos · falta asignarlos/.test((document.querySelector('.kb-card[data-id="sX"]')||{}).textContent||'')),'la tarjeta dice que los sellos están recibidos y falta asignarlos');
  // el cliente asigna
  await L.salir(p);await L.login(p,'cernac');await L.act(p,'detail',{id:'sX'});
  ok(await p.evaluate(()=>document.querySelectorAll('#sheet select.sl-sel').length===3),'el cliente ve un selector de sello por contenedor');
  await p.selectOption('#sheet select.sl-sel[data-c="y1"]','ML-222');await p.selectOption('#sheet select.sl-sel[data-c="y2"]','ML-222');await p.click('#sheet [data-act="slAsig"]');
  b=await bk();ok(b.containers.every(c=>!c.seal),'el mismo sello para dos contenedores no se guarda');
  await p.selectOption('#sheet select.sl-sel[data-c="y2"]','ML-111');await p.click('#sheet [data-act="slAsig"]');
  b=await bk();ok(b.containers.find(c=>c.id==='y1').seal==='ML-222'&&b.containers.find(c=>c.id==='y2').seal==='ML-111'&&!b.containers.find(c=>c.id==='y3').seal,'la asignación del cliente queda en cada contenedor');
  ok(await p.evaluate(()=>/1 libres de 3/.test(document.querySelector('#sheet .sl-sec').textContent)&&/ML-222 · #1/.test(document.querySelector('#sheet .sl-sec').textContent)),'la lista muestra a qué contenedor va cada sello y cuántos quedan libres');
  // coordinación asigna el que falta y no puede quitar uno asignado
  await L.act(p,'close');await L.salir(p);await L.login(p,'admin');await L.act(p,'detail',{id:'sX'});
  ok(await p.evaluate(()=>!document.querySelector('#sheet [data-act="slQuitar"][data-s="ML-222"]')&&!!document.querySelector('#sheet [data-act="slQuitar"][data-s="ML-333"]')),'solo los sellos libres se pueden quitar');
  await p.selectOption('#sheet select.sl-sel[data-c="y3"]','ML-333');await p.click('#sheet [data-act="slAsig"]');
  b=await bk();ok(b.containers.every(c=>c.seal),'coordinación asigna el último según indique el cliente');
  const s=await L.st(p);ok(s.log.some(l=>/cargó 3 sellos/.test(l.t))&&s.log.some(l=>/asignó sellos · SELLOS · #1 TSTU5000001 → ML-222/.test(l.t)),'la carga y la asignación quedan en la bitácora');
  await L.act(p,'close');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
