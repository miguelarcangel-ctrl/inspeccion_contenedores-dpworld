/* Importación: no se retira sin BL y levante; el cliente marca lo que le toca; luego retiro lleno → descarga → devolución. */
module.exports={nombre:'Ciclo de importación',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'cernac');
  await L.act(p,'new');await L.act(p,'nbTipo',{v:'impo'});
  ok(await p.evaluate(()=>document.getElementById('nbForm').dataset.tipo==='impo'),'formulario en importación');
  ok(/Almacenaje libre en puerto hasta/.test(await L.texto(p))&&/Retención libre/.test(await L.texto(p)),'etiquetas de almacenaje y retención');
  const now=Date.now();
  await p.fill('#rf','MEDU BLTEST01');await p.fill('#qt','1');await p.selectOption('#adr','cliente');
  await p.fill('#pf',L.paLocal(now+L.HOUR));await p.fill('#pt',L.paLocal(now+48*L.HOUR));
  await p.fill('#df',L.paLocal(now+50*L.HOUR));await p.fill('#dt',L.paLocal(now+120*L.HOUR));
  await p.fill('#cnums','MEDU 123456-7');await L.act(p,'submitNew');
  let b=(await L.st(p)).bookings.find(x=>x.ref==='MEDU BLTEST01');
  ok(!!b&&b.tipo==='impo'&&b.aduana.resp==='cliente','importación creada con aduana a cargo del cliente');
  ok(b.containers[0].number==='MEDU 123456-7','número de contenedor tomado del formulario');
  await L.salir(p);await L.login(p,'costa');await L.act(p,'confirm',{id:b.id});await L.act(p,'sendConfirm',{id:b.id});
  b=(await L.st(p)).bookings.find(x=>x.id===b.id);
  if(b.containers[0].status!=='asignado'){const f=(await L.st(p)).confs.find(x=>x.bookingId===b.id);await L.salir(p);await L.login(p,'admin');await L.act(p,'approve',{id:f.id});await L.salir(p);await L.login(p,'costa');b=(await L.st(p)).bookings.find(x=>x.id===b.id);}
  const c0=b.containers[0].id;
  await L.act(p,'adv',{b:b.id,c:c0,to:'retiro'});await L.act(p,'doAdv',{b:b.id,c:c0,to:'retiro'});
  ok(/no está liberado/.test(await p.evaluate(()=>(document.getElementById('aErr')||{}).textContent||'')),'bloquea el retiro sin BL ni levante');
  await L.act(p,'close');await L.salir(p);await L.login(p,'cernac');
  await L.act(p,'adu',{id:b.id,k:'bl'});await L.act(p,'adu',{id:b.id,k:'lev'});
  b=(await L.st(p)).bookings.find(x=>x.id===b.id);ok(b.aduana.bl&&b.aduana.lev,'el cliente marca BL y levante');
  await L.salir(p);await L.login(p,'costa');
  const paso=async to=>{await L.act(p,'adv',{b:b.id,c:c0,to});await L.act(p,'doAdv',{b:b.id,c:c0,to});return (await L.st(p)).bookings.find(x=>x.id===b.id).containers[0];};
  let c=await paso('retiro');ok(c.status==='retiro'&&!!c.seal,'retiro lleno con sello de llegada');
  c=await paso('bodega');ok(c.status==='bodega'&&c.recv,'descargado con recepción');
  await L.salir(p);await L.login(p,'coordina');await L.act(p,'asig2',{b:b.id,c:c0,car:'c1'});await L.act(p,'asig2Do',{b:b.id,c:c0,car:'c1'});
  ok(!!(await L.st(p)).bookings.find(x=>x.id===b.id).containers.find(x=>x.id===c0).tramos[1],'coordinación asigna el chofer del tramo 2');
  await L.salir(p);await L.login(p,'costa');
  c=await paso('transito');ok(c.status==='transito','vacío en camino');
  c=await paso('devuelto');ok(c.status==='devuelto','vacío devuelto');
  ok(!(await L.st(p)).bookings.find(x=>x.id===b.id).containers.some(x=>x.status==='entregado'),'importación sin etapa "entregado"');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
