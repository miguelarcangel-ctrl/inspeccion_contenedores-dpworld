/* Exportación cargada al 100 % que espera documentos (lo marca Rampas): Ruter la muestra
   «Cargado · esperando documentos» en el tablero y el detalle, en vez de «Listo · asignar chofer». */
module.exports={nombre:'Cargado esperando documentos',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  await L.mod(p,`const base=state.bookings.find(x=>x.tipo!=='impo'),now=Date.now();
    const c=(id,n,bod)=>({id:id,seq:n,status:'bodega',carrierId:'c1',number:'TSTU90000'+n+'0',driver:'',plate:'',seal:'S'+n,tara:3700,rampa:bod==='esp_docs'?'R5':null,loaded:null,proofs:[],
      tramos:[{carrierId:'c1',driver:'Ana',plate:'AA1',ret:now-DAY,ent:now-HOUR*20}],bod:{estado:bod,desde:now-HOUR,motivo:'',hist:[{e:bod,at:now-HOUR,u:'Rampas'}]},
      t:{publicado:now-2*DAY,asignado:now-2*DAY,retiro:now-DAY,bodega:now-HOUR}});
    const bk=(id,ref,bod)=>Object.assign(JSON.parse(JSON.stringify(base)),{id:id,ref:ref,clientId:'k1',qty:1,pickFrom:now-2*DAY,pickTo:now-DAY,delFrom:now-DAY,delTo:now+5*DAY,publishedAt:now-2*DAY,mode:'directo',directTo:'c1',alertas:{},venc:{},dchk:{bkg:{at:now},fac:{at:now},dex:{at:now},vgm:{at:now}},sellos:[],containers:[c(id+'1',1,bod)]});
    state.bookings.unshift(bk('dA','DOCSESP','esp_docs'),bk('dB','DOCSOK','completa'));`);
  await L.sec(p,'main');
  const st=ref=>p.evaluate(r=>{const k=[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.bk-ref')&&x.querySelector('.bk-ref').textContent===r);return k?k.querySelector('.kb-st').textContent:null;},ref);
  const a=await st('DOCSESP'),b=await st('DOCSOK');
  ok(a&&/Cargado · esperando documentos/.test(a),'el tablero dice «Cargado · esperando documentos» '+a);
  ok(b&&/Listo · asignar chofer/.test(b)&&!/esperando documentos/.test(b),'una carga completa sin espera sigue «Listo · asignar chofer» '+b);
  await L.act(p,'detail',{id:'dA'});
  const t=await p.innerText('#sheet');
  ok(/Cargado · esperando documentos/.test(t)&&/Rampa R5/i.test(t),'el detalle muestra el estado y la rampa donde sigue '+(t.replace(/\s+/g,' ').match(/TSTU900\d+.{0,200}/)||[''])[0]);
  await L.act(p,'close');
  ok(!/esp_docs/.test(t),'no se ve el código «esp_docs» en el detalle');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
