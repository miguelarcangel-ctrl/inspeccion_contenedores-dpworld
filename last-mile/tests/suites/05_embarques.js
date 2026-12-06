/* Freight forwarding: aceptar cotización crea el embarque "Por reservar"; confirmar la reserva crea la exportación en Last Mile. */
module.exports={nombre:'Cotización → embarque → Last Mile',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'cernac');
  await L.mod(p,`const q=state.quotes.find(x=>x.clientId==='k1');q.status='cotizada';q.tipo='expo';q.modo='fcl';q.transporte='si';q.bodega='si';q.conts=[{n:1,t:"40' HC"}];q.shipId=null;q.quote={at:Date.now(),vig:Date.now()+5*DAY,pdf:'x.pdf'};ARG.id=q.id;state._t=q.id;`,{});
  const qid=(await L.st(p))._t;const n0=(await L.st(p)).ships.length;
  await L.act(p,'qAcepta',{id:qid});await L.act(p,'qAceptaDo',{id:qid});
  let s=await L.st(p);const q=s.quotes.find(x=>x.id===qid);const sh=s.ships.find(x=>x.quoteId===qid);
  ok(q.status==='aceptada','cotización aceptada');ok(!!sh&&sh.pend===true&&s.ships.length===n0+1,'embarque creado solo como "Por reservar"');
  ok(sh&&sh.transporte&&sh.bodega,'trae transporte y bodega de la solicitud');
  await L.sec(p,'emb');ok(/Por reservar/.test(await L.texto(p)),'el cliente lo ve como Por reservar');
  await L.salir(p);await L.login(p,'opsff');
  const nb0=(await L.st(p)).bookings.length;
  await L.act(p,'sNuevo',{id:sh.id});ok(await L.hay(p,'#sn-ref'),'abre confirmar reserva');
  await p.fill('#sn-ref','DPWPA-777');await p.fill('#sn-car','Maersk');await L.act(p,'sNuevoDo',{id:sh.id});
  s=await L.st(p);const sh2=s.ships.find(x=>x.id===sh.id);
  ok(!sh2.pend&&sh2.hitos[0].real,'reserva confirmada como primer hito');
  ok(s.bookings.length===nb0+1,'se creó la exportación en Last Mile');
  const lm=s.bookings[s.bookings.length-1];ok(lm&&lm.tipo!=='impo'&&lm.clientId==='k1','booking de exportación para el cliente');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
