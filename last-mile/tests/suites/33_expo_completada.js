/* Exportación: el ciclo termina al entregar el lleno en puerto (no hay vacío que devolver);
   el booking pasa a Completados sin marcar «Devuelto». Importación sigue cerrando con la devolución del vacío. */
module.exports={nombre:'Exportación completada al entregar',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  await L.mod(p,`const base=state.bookings.find(x=>x.tipo!=='impo'),now=Date.now();
    const c=(id,n,st)=>({id:id,seq:n,status:st,carrierId:'c1',number:'TSTU80000'+n+'0',driver:'',plate:'',seal:'S'+n,tara:3750,loaded:null,proofs:[{type:'EIR entrega lleno',name:'x.jpg',by:'coord',at:now}],t:{publicado:now-DAY,asignado:now-DAY,retiro:now-DAY,bodega:now-HOUR*20,transito:now-HOUR*5,entregado:now-HOUR}});
    state.bookings.unshift(Object.assign(JSON.parse(JSON.stringify(base)),{id:'eX',ref:'EXPOFIN',clientId:'k1',qty:2,pickFrom:now-2*DAY,pickTo:now-DAY,delFrom:now-DAY,delTo:now+DAY,publishedAt:now-2*DAY,mode:'directo',directTo:'c1',alertas:{},venc:{},dchk:{bkg:{at:now},fac:{at:now},dex:{at:now},vgm:{at:now}},sellos:[],containers:[c('e1',1,'entregado'),c('e2',2,'entregado')]}));
    state.bookings.unshift(Object.assign(JSON.parse(JSON.stringify(base)),{id:'eY',ref:'EXPOMEDIO',clientId:'k1',qty:2,pickFrom:now-2*DAY,pickTo:now-DAY,delFrom:now-DAY,delTo:now+DAY,publishedAt:now-2*DAY,mode:'directo',directTo:'c1',alertas:{},venc:{},dchk:{bkg:{at:now},fac:{at:now},dex:{at:now},vgm:{at:now}},sellos:[],containers:[c('f1',1,'entregado'),Object.assign(c('f2',2,'transito'),{number:'TSTU8000220'})]}));`);
  await L.sec(p,'main');
  const col=ref=>p.evaluate(r=>{const k=[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.bk-ref')&&x.querySelector('.bk-ref').textContent===r);if(!k)return null;
    return {col:k.closest('.kb-col').querySelector('.kb-ch span').textContent,st:k.querySelector('.kb-st').textContent};},ref);
  const a=await col('EXPOFIN');
  ok(a&&a.col==='Completados','con todos entregados en puerto, la exportación va a Completados '+JSON.stringify(a));
  ok(a&&/Completado/.test(a.st)&&/2\/2/.test(a.st),'la tarjeta dice Completado y 2/2');
  const m=await col('EXPOMEDIO');
  ok(m&&m.col!=='Completados'&&/1\/2/.test(m.st),'con uno aún en tránsito no se completa y cuenta 1/2 '+JSON.stringify(m));
  await L.act(p,'detail',{id:'eX'});
  ok(!(await L.hay(p,'#sheet [data-act="adv"][data-to="devuelto"]')),'una exportación entregada no pide marcar «Devuelto»');
  await L.act(p,'close');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
