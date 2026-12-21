/* Datos del corte documental en exportación: número de contenedor, tara y sello.
   Hacen falta 12 h antes del corte documental (configurable) y sí cuentan en el semáforo:
   ámbar cuando faltan pocas horas, rojo si se pasó la hora sin tenerlos. Se registran en la tabla del booking. */
module.exports={nombre:'Contenedor, tara y sello',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  const prep=(ptH,datos)=>L.mod(p,`const base=state.bookings.find(x=>x.tipo!=='impo'),now=Date.now();
    const c=(id,n)=>Object.assign({id:id,seq:n,status:'asignado',carrierId:'c1',number:'TSTU000000'+n,driver:'',plate:'',seal:'',tara:null,loaded:null,proofs:[],cita:{at:now+HOUR},t:{publicado:now-HOUR,asignado:now-HOUR}},ARG.d?{seal:'S'+n,tara:3750}:{});
    state.bookings=[Object.assign(JSON.parse(JSON.stringify(base)),{id:'dX',ref:'DATOS',qty:2,pickFrom:now-DAY,pickTo:now+ARG.pt*HOUR,delFrom:now,delTo:now+6*DAY,publishedAt:now-HOUR,slaMin:99999,mode:'directo',directTo:'c1',alertas:{},venc:{},dchk:{},containers:[c('x1',1),c('x2',2)]})];`,{pt:ptH,d:datos});
  const card=async()=>{await L.sec(p,'main');return p.evaluate(()=>{const x=document.querySelector('.kb-card[data-id="dX"]');return x?{c:x.className,t:x.textContent}:{c:'',t:''};});};
  await prep(40,false);let x=await card();ok(/\bok\b/.test(x.c),'faltan tara y sello pero el corte documental está lejos: verde');
  await prep(15,false);x=await card();ok(/\bwarn\b/.test(x.c)&&/Faltan contenedor, tara o sello/.test(x.t),'a menos de 6 h de la hora límite (12 h antes del corte documental): ámbar');
  await prep(10,false);x=await card();ok(/\bbad\b/.test(x.c)&&/Faltan contenedor, tara o sello/.test(x.t),'pasada la hora límite sin tara ni sello: rojo');
  await prep(10,true);x=await card();ok(!/\bbad\b/.test(x.c)&&!/Faltan contenedor/.test(x.t),'con número, tara y sello el booking sale del rojo');
  // registro en la tabla
  await prep(10,false);await L.act(p,'detail',{id:'dX'});
  const c1=async()=>{await p.waitForTimeout(150);return (await L.st(p)).bookings[0].containers[0];};
  const editar=async(t,se)=>{await p.click('#sheet tbody tr:first-child [data-act="cnEdit"]');if(t!==null)await p.fill('#sheet input.cn-tara',t);if(se!==null)await p.fill('#sheet input.cn-sello',se);await p.click('#sheet [data-act="cnSave"]');};
  ok(await p.evaluate(()=>{const e=document.querySelector('#sheet tbody tr:first-child');return /Sin tara/.test(e.textContent)&&!e.querySelector('input');}),'sin editar, la fila muestra «Sin tara» y no tiene campos abiertos');
  await editar('50',null);ok(!(await c1()).tara,'una tara fuera de rango no se guarda');
  await p.click('#sheet [data-act="cnEdit"][data-c=""]').catch(()=>{});
  await editar('3750','ml-123456');const c=await c1();ok(c.tara===3750,'la tara se guarda en kg');ok(c.seal==='ML-123456','el sello se guarda en mayúsculas');
  ok(await p.evaluate(()=>/Tara 3[.,\s]?750 kg/.test(document.querySelector('#sheet tbody tr:first-child').textContent)&&/ML-123456/.test(document.querySelector('#sheet tbody tr:first-child').textContent)),'después de guardar, la fila muestra la tara y el sello');
  ok((await L.st(p)).log.some(l=>/registró tara 3750 kg, sello ML-123456/.test(l.t)),'tara y sello quedan en la bitácora');
  // la rampa que asigna la app de Rampas se ve en la columna Estado
  await L.act(p,'close');await L.mod(p,`const c=state.bookings[0].containers[0];c.status='retiro';c.tramos=[{carrierId:'c1',ret:Date.now()-3600e3,ent:Date.now()-600e3}];c.bod={estado:'cargando',desde:Date.now(),hist:[]};c.rampa='R2';`);
  await L.act(p,'detail',{id:'dX'});ok(await p.evaluate(()=>/Rampa R2/.test(document.querySelector('#sheet tbody tr:first-child').children[2].textContent)),'la rampa donde está el contenedor se ve junto a su estado');
  // reporte del booking
  const dl=p.waitForEvent('download');await p.click('#sheet [data-act="bkRep"]');const d=await dl,txt=require('fs').readFileSync(await d.path(),'utf8');
  ok(/Ruter_Booking_DATOS/.test(d.suggestedFilename())&&/Contenedores/.test(txt)&&/Tara \(kg\)/.test(txt)&&/ML-123456/.test(txt)&&/Plazos/.test(txt)&&/Historial de estados/.test(txt)&&/Bitácora/.test(txt),'«Exportar reporte» baja el booking con contenedores, tara, sello, plazos, historial y bitácora');
  await L.act(p,'close');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
