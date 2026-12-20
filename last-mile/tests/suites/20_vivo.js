/* L9 · Tablero en vivo: un contenedor por tarjeta en 6 columnas por lugar, con quién, estado, desde cuándo y semáforo.
   Asignar chofer de un toque desde «Listo». Una marca hecha en otra pestaña mueve la tarjeta sin recargar. */
module.exports={nombre:'Tablero en vivo',async run({browser,ok,L}){
  const p=await L.abrir(browser,{w:1440,h:900});
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.filter(c=>c.status==='asignado').length>=2);b.pickLoc='Patio Maersk · MIT';b.delLoc='MIT · Manzanillo';b.size="40' HC";
    const [c,d]=b.containers.filter(c=>c.status==='asignado');const t={carrierId:'c1',driver:'José Batista',plate:'AK1043',ret:Date.now()-2*HOUR,ent:Date.now()-HOUR};
    c.carrierId='c1';c.status='bodega';c.number='MSKU 700001-1';c.tramos=[t];c.bod={estado:'completa',desde:Date.now()-30*60000,hist:[]};
    d.carrierId='c1';d.status='retiro';d.number='MSKU 700002-2';d.tramos=[Object.assign({},t,{ent:null})];delete d.tramos[0].ent;d.bod=null;state._r=[b.id,c.id,d.id];`);
  let s=await L.st(p);const [bid,cid,did]=s._r;
  await L.login(p,'coordina');
  ok(await p.evaluate(()=>/En vivo/.test(document.querySelector('.sc-title').textContent)),'coordinación entra al tablero en vivo');
  const cols=await p.evaluate(()=>[...document.querySelectorAll('.kb-ch span:first-child')].map(x=>x.textContent));
  ok(JSON.stringify(cols)===JSON.stringify(['Por retirar en puerto','En ruta a bodega','En bodega','Listo · asignar chofer','En ruta a puerto','Entregado o devuelto · 24 h']),'seis columnas por lugar');
  const enCol=num=>p.evaluate(n=>{const card=[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.bk-ref').textContent===n);if(!card)return null;return card.closest('.kb-col').querySelector('.kb-ch span').textContent;},num);
  ok(await enCol('MSKU 700001-1')==='Listo · asignar chofer','carga completa → «Listo · asignar chofer»');
  ok(await enCol('MSKU 700002-2')==='En ruta a bodega','retirado del puerto → «En ruta a bodega»');
  const txt=await p.evaluate(()=>[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.bk-ref').textContent==='MSKU 700002-2').textContent);
  ok(/José Batista/.test(txt)&&/AK1043/.test(txt)&&/desde \d{1,2}:\d{2}/.test(txt),'la tarjeta dice quién y desde cuándo');
  ok(await p.evaluate(()=>{const c=[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.bk-ref').textContent==='MSKU 700001-1');return !!c.querySelector('[data-act="asig2"]');}),'botón «Asignar chofer» en la tarjeta');
  // asignar de un toque
  await L.act(p,'asig2',{b:bid,c:cid,car:'c1'});await L.act(p,'asig2Do',{b:bid,c:cid,car:'c1'});
  s=await L.st(p);const c=s.bookings.find(x=>x.id===bid).containers.find(x=>x.id===cid);ok(!!c.tramos[1]&&c.tramos[1].driverId,'chofer del tramo 2 asignado desde el tablero');
  ok(/Chofer asignado · por retirar/.test(await p.evaluate(()=>[...document.querySelectorAll('.kb-card')].find(x=>x.querySelector('.bk-ref').textContent==='MSKU 700001-1').textContent)),'la tarjeta muestra el chofer asignado');
  // en vivo: otra pestaña marca «Entregado en bodega» y la tarjeta se mueve sin recargar
  await p.evaluate(()=>{window.__sinRecargar=1;});
  const q=await p.context().newPage();await q.goto(L.BASE);await q.waitForTimeout(200);
  await q.evaluate(([K,b,d])=>{const r=JSON.parse(localStorage.getItem(K));const c=r.state.bookings.find(x=>x.id===b).containers.find(x=>x.id===d);c.tramos[0].ent=Date.now();c.bod={estado:'llego',desde:Date.now(),hist:[]};localStorage.setItem(K,JSON.stringify(r));},[L.KEY,bid,did]);
  await p.waitForTimeout(400);
  ok(await enCol('MSKU 700002-2')==='En bodega','la marca de otra pestaña mueve la tarjeta a «En bodega»');
  ok(await p.evaluate(()=>window.__sinRecargar===1),'sin recargar la página');
  await q.close();
  // cajas que filtran
  await L.act(p,'semF',{v:'ok'});ok(await p.evaluate(()=>[...document.querySelectorAll('.kb-card')].every(x=>x.classList.contains('ok'))),'las cajas filtran por semáforo');
  await L.act(p,'semF',{v:'ok'});
  // la tarjeta abre el detalle del booking
  await L.act(p,'detail',{id:bid});ok(/tramos y bodega/i.test(await L.texto(p)),'la tarjeta abre el detalle con los tramos');
  await L.act(p,'close');await L.salir(p);await L.login(p,'admin');await L.sec(p,'vivo');ok(await L.cuantos(p,'.kb-col')===6,'DP World también ve el tablero en vivo');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
