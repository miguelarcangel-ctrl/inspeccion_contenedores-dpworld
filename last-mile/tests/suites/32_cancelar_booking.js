/* Cancelar booking: coordinación (o el cliente) cancela con motivo obligatorio; el booking sale de la operación,
   queda con su motivo en el detalle, la bitácora, el reporte del booking y en Indicadores (sección y hoja Cancelaciones). */
module.exports={nombre:'Cancelar booking',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  await L.mod(p,`const base=state.bookings.find(x=>x.tipo!=='impo'),now=Date.now();
    const c=(id,n)=>({id:id,seq:n,status:'asignado',carrierId:'c1',number:'TSTU700000'+n,driver:'',plate:'',seal:'',tara:3750,loaded:null,proofs:[],cita:{at:now+HOUR},t:{publicado:now-HOUR,asignado:now-HOUR}});
    state.bookings.unshift(Object.assign(JSON.parse(JSON.stringify(base)),{id:'kX',ref:'CANCELA2',clientId:'k1',qty:2,pickFrom:now-HOUR,pickTo:now+2*DAY,delFrom:now,delTo:now+6*DAY,publishedAt:now-HOUR,mode:'directo',directTo:'c1',alertas:{},venc:{},dchk:{},sellos:[],containers:[c('k1x',1),c('k2x',2)]}));`);
  await L.act(p,'detail',{id:'kX'});
  ok(await p.evaluate(()=>/Cancelar booking/.test((document.querySelector('#sheet [data-act="cliCancel"]')||{}).textContent||'')),'coordinación tiene «Cancelar booking» en el detalle');
  await p.click('#sheet [data-act="cliCancel"]');await p.waitForTimeout(150);
  ok(await L.hay(p,'#kx-m')&&await L.hay(p,'#kx-o')&&await L.hay(p,'#kx-d'),'pide motivo, detalle y quién lo pidió');
  await p.click('#sheet [data-act="cliCancelDo"]');await p.waitForTimeout(150);
  ok(/Elige el motivo/.test(await p.textContent('#kx-err')),'sin motivo no se cancela');
  await p.selectOption('#kx-m','Otro');await p.click('#sheet [data-act="cliCancelDo"]');await p.waitForTimeout(150);
  ok(/detalle del motivo/.test(await p.textContent('#kx-err')),'con «Otro» exige el detalle');
  await p.selectOption('#kx-m','El cliente ya no requiere el transporte');await p.fill('#kx-d','Correo del cliente del 24/12');await p.click('#sheet [data-act="cliCancelDo"]');await p.waitForTimeout(250);
  let s=await L.st(p);const h=(s.hist||[]).find(x=>x.id==='kX');
  ok(!s.bookings.some(x=>x.id==='kX')&&h&&h.cancelado,'el booking sale de la operación y queda cancelado');
  ok(h&&h.cancel&&h.cancel[0].motivo==='El cliente ya no requiere el transporte'&&h.cancel[0].n===2&&h.cancel[0].cs.length===2,'guarda el motivo y los contenedores cancelados');
  ok(s.log.some(l=>/canceló el booking CANCELA2 \(2 cont\.\) · lo pidió el cliente · motivo: El cliente ya no requiere el transporte · Correo del cliente/.test(l.t)),'la bitácora dice que se canceló y por qué');
  await L.act(p,'detail',{id:'kX'});
  ok(await p.evaluate(()=>{const b=document.querySelector('#sheet .cx-box');return !!b&&/Booking cancelado/.test(b.textContent)&&/Motivo/.test(b.textContent);}),'el detalle muestra «Booking cancelado» con el motivo');
  ok(!(await L.hay(p,'#sheet [data-act="cliCancel"]'))&&!(await L.hay(p,'#sheet .sl-sec')),'un booking cancelado ya no se puede operar');
  await L.act(p,'close');await L.sec(p,'reportes');
  await L.act(p,'ix',{v:'res'});  ok(await p.evaluate(()=>{const x=document.querySelector('[data-key$="|Cancelaciones"]');return !!x&&/CANCELA2/.test(x.textContent)&&/Booking completo/.test(x.textContent)&&/El cliente ya no requiere/.test(x.textContent);}),'Indicadores lista la cancelación con su motivo');
  const [dl]=await Promise.all([p.waitForEvent('download'),L.act(p,'xlsx',{k:'cx'})]);
  const txt=require('fs').readFileSync(await dl.path(),'utf8');
  ok(/CANCELA2/.test(txt)&&/Motivo/.test(txt),'la descarga de Cancelaciones trae el booking y el motivo');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
