/* L6 · Dos tramos por contenedor y estados de bodega. Tramo 1: puerto → bodega; bodega marca sus estados hasta
   «Carga completa» (sello opcional, avisa a coordinación); coordinación asigna el chofer del tramo 2 (puede ser otra empresa). */
module.exports={nombre:'Tramos y estados de bodega',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'admin');let s=await L.st(p);
  const I={publicado:0,confirmado:1,asignado:2,retiro:3,bodega:4,transito:5,entregado:6,devuelto:7};
  const all=s.bookings.flatMap(b=>b.containers.map(c=>[b,c]));
  ok(all.filter(([b,c])=>I[c.status]>=3).every(([b,c])=>c.tramos&&c.tramos[0]&&c.tramos[0].ret),'migración: todo lo retirado tiene tramo 1');
  ok(all.filter(([b,c])=>I[c.status]>=5).every(([b,c])=>c.tramos[1]&&c.tramos[1].ret),'migración: lo que salió de bodega tiene tramo 2');
  ok(all.filter(([b,c])=>c.status==='bodega').every(([b,c])=>c.bod&&c.bod.estado==='completa'&&c.tramos[0].ent),'migración: en bodega con carga o descarga completa');
  ok(all.filter(([b,c])=>I[c.status]<3).every(([b,c])=>!c.tramos||!c.tramos.length||(c.tramos.length===1&&!c.tramos[0].ret)),'migración: por retirar sin marcas de tramo');
  // exportación de punta a punta con choferes distintos
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.carrierId==='c1'&&c.status==='asignado'));b.pickLoc='Patio Maersk · MIT';b.delLoc='MIT · Manzanillo';b.size="40' HC";b.containers.forEach((k,i)=>{k.tara=k.tara||3750;k.seal=k.seal||'SL'+i;if(k.status!=='publicado')k.number=k.number||'TSTU700000'+i;});state.settings.auto=Object.assign(state.settings.auto||{},{margenDatos:1});const c=b.containers.find(c=>c.carrierId==='c1'&&c.status==='asignado');state._r=[b.id,c.id];`);
  s=await L.st(p);const [bid,cid]=s._r;const C=async()=>(await L.st(p)).bookings.find(x=>x.id===bid).containers.find(x=>x.id===cid);
  await L.salir(p);await L.login(p,'costa');
  await L.act(p,'adv',{b:bid,c:cid,to:'retiro'});ok(/Retirado del puerto · vacío/.test(await L.texto(p)),'el paso se llama «Retirado del puerto · vacío»');
  await L.act(p,'doAdv',{b:bid,c:cid,to:'retiro'});let c=await C();
  ok(c.tramos[0].ret&&c.tramos[0].carrierId==='c1'&&c.tramos[0].driverId&&!c.tramos[0].ent,'tramo 1: retirado, en ruta a bodega');
  await L.act(p,'detail',{id:bid});ok(/En ruta a bodega/.test(await L.texto(p)),'detalle: «En ruta a bodega»');
  await L.act(p,'entBod',{b:bid,c:cid});c=await C();ok(c.tramos[0].ent&&c.bod&&c.bod.estado==='llego','«Entregado en bodega» lo pone en bodega');
  // bodega
  await L.salir(p);await L.login(p,'bodega');await L.act(p,'detail',{id:bid});
  ok(await L.hay(p,'#be-'+cid),'bodega ve sus estados');
  await p.selectOption('#be-'+cid,'no_carga');await L.act(p,'bodEst',{b:bid,c:cid});c=await C();ok(c.bod.estado==='llego','«No se puede cargar» pide motivo');
  await p.fill('#bm-'+cid,'Falta montacargas');await L.act(p,'bodEst',{b:bid,c:cid});c=await C();
  ok(c.bod.estado==='no_carga'&&c.bod.motivo==='Falta montacargas','estado con motivo');
  s=await L.st(p);ok(s.log.some(l=>/Bodega: no se puede cargar .* Falta montacargas/.test(l.t)),'queda en la bitácora');
  await L.act(p,'detail',{id:bid});await p.selectOption('#be-'+cid,'cargando');await L.act(p,'bodEst',{b:bid,c:cid});
  await L.act(p,'adv',{b:bid,c:cid,to:'bodega'});ok(/Carga completa/.test(await L.texto(p)),'el cierre se llama «Carga completa»');
  await p.fill('#fx-seal','');await L.act(p,'doAdv',{b:bid,c:cid,to:'bodega'});c=await C();
  ok(c.status==='bodega'&&c.bod.estado==='completa'&&!c.seal,'carga completa sin sello (opcional)');
  ok(c.bod.hist.map(x=>x.e).join(',')==='llego,no_carga,cargando,completa','historial de estados en bodega');
  // el chofer no puede retirar sin asignación
  await L.salir(p);await L.login(p,'costa');await L.act(p,'adv',{b:bid,c:cid,to:'transito'});await L.act(p,'doAdv',{b:bid,c:cid,to:'transito'});
  ok(/todavía no asigna el chofer del lleno/.test(await p.evaluate(()=>document.getElementById('aErr').textContent)),'sin chofer del tramo 2 no se retira de bodega');
  // coordinación asigna otra empresa
  await L.salir(p);await L.login(p,'coordina');await L.sec(p,'main');
  ok(await p.evaluate(id=>{const x=document.querySelector('.kb-card[data-id="'+id+'"]');return !!x&&/Listo · asignar chofer/.test(x.textContent);},bid),'la tarjeta dice «Listo · asignar chofer»');
  await L.act(p,'asig2',{b:bid,c:cid,car:'c2'});
  const op=await p.evaluate(()=>[...document.querySelectorAll('#fx-drv option')].map(o=>(o.disabled?'X ':'')+o.textContent));
  ok(op.some(o=>/^X Iván Sánchez — Sin acceso a Manzanillo/.test(o)),'tramo 2: valida acceso al puerto de entrega');
  await L.act(p,'asig2Do',{b:bid,c:cid,car:'c2'});c=await C();
  ok(c.tramos[1]&&c.tramos[1].carrierId==='c2'&&c.tramos[0].carrierId==='c1'&&c.carrierId==='c2','tramo 2 con otra empresa; el tramo 1 conserva la suya');
  ok(c.tramos[1].driver!==c.tramos[0].driver,'choferes distintos por tramo');
  s=await L.st(p);ok(s.log.some(l=>/Coordinación asignó el chofer del lleno/.test(l.t)&&l.u==='coordina'),'bitácora: coordinación asignó el chofer del lleno');
  await L.salir(p);await L.login(p,'istmo');
  for(const to of ['transito','entregado']){await L.act(p,'adv',{b:bid,c:cid,to});await L.act(p,'doAdv',{b:bid,c:cid,to});}
  c=await C();ok(c.status==='entregado'&&c.tramos[1].ret&&c.tramos[1].ent,'tramo 2: retirado de bodega y entregado en puerto');
  // corrección hacia atrás
  await L.salir(p);await L.login(p,'coordina');await L.sec(p,'main');
  await p.evaluate(([b,c])=>{const s=document.createElement('select');s.dataset.act='fix';s.dataset.b=b;s.dataset.c=c;s.innerHTML='<option value="retiro">r</option>';document.body.appendChild(s);s.value='retiro';s.dispatchEvent(new Event('change',{bubbles:true}));},[bid,cid]);
  c=await C();ok(c.status==='retiro'&&c.tramos.length===1&&c.bod.estado!=='completa','corregir hacia atrás borra el tramo 2 y la carga completa');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
