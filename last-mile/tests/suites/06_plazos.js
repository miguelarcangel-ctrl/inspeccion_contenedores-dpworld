/* Plazos que mandan: aviso, en riesgo y alerta según la hora; jerarquía en la bitácora; plazos en el detalle y el calendario. */
module.exports={nombre:'Plazos y alertas',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'admin');await L.sec(p,'main');
  const prep=h=>`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.status==='asignado'));b.containers.forEach(c=>{if(['publicado','confirmado','asignado'].includes(c.status)){c.status='asignado';c.carrierId=c.carrierId||'c1';}});b.pickFrom=Date.now()-30*HOUR;b.pickTo=Date.now()+(${h})*HOUR;b.delFrom=b.pickTo+HOUR;b.delTo=b.pickTo+60*HOUR;state._b=b.id;`;
  await L.mod(p,prep(12),{});let s=await L.st(p);const id=s._b;let b=s.bookings.find(x=>x.id===id);
  ok((b.alertas||{}).ret===1,'12 h antes: nivel aviso ('+JSON.stringify(b.alertas)+')');
  await L.mod(p,`const b=state.bookings.find(x=>x.id==='${id}');b.pickTo=Date.now()+3*HOUR;`);s=await L.st(p);b=s.bookings.find(x=>x.id===id);
  ok(b.alertas.ret===2,'3 h antes: en riesgo');ok(s.log.some(l=>/^En riesgo · Retiro de vacío/.test(l.t)),'en riesgo queda en la bitácora');
  await L.mod(p,`const b=state.bookings.find(x=>x.id==='${id}');b.pickTo=Date.now()-2*HOUR;`);s=await L.st(p);b=s.bookings.find(x=>x.id===id);
  ok(b.alertas.ret===3,'vencido: alerta');ok(s.log.some(l=>/^Alerta · Retiro de vacío/.test(l.t)),'alerta en la bitácora');
  const nAl=s.log.filter(l=>/^Alerta · Retiro de vacío/.test(l.t)&&l.t.includes(b.ref)).length;
  await p.reload();await p.waitForTimeout(300);s=await L.st(p);
  ok(s.log.filter(l=>/^Alerta · Retiro de vacío/.test(l.t)&&l.t.includes(b.ref)).length===nAl,'la alerta no se repite al recargar');
  await L.act(p,'kbOpen',{id});ok(/Plazos que mandan/.test(await L.texto(p)),'el detalle muestra los plazos');await L.act(p,'close');
  const boxes=await p.evaluate(()=>+document.querySelector('.kb-box.bad b').textContent);ok(boxes>=1,'el tablero lo cuenta en Alertas');
  // importación: almacenaje corriendo
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo==='impo'&&x.containers.some(c=>['publicado','confirmado','asignado'].includes(c.status)));if(b){b.aduana={resp:'dp',bl:{at:1},lev:{at:1}};b.containers.forEach(c=>{if(['publicado','confirmado','asignado'].includes(c.status)){c.status='asignado';c.carrierId='c1';}});b.pickTo=Date.now()-50*HOUR;b.pickFrom=b.pickTo-48*HOUR;state._i=b.id;}`);
  s=await L.st(p);if(s._i){await L.act(p,'kbOpen',{id:s._i});ok(/Almacenaje corriendo/.test(await L.texto(p)),'importación: "Almacenaje corriendo · n d"');await L.act(p,'close');}
  else ok(false,'no hay importación de prueba');
  // ajustes de plazos en admin
  await L.act(p,'vista',{v:'lista'});ok(/Plazos y alertas/.test(await L.texto(p)),'panel de ajustes de plazos');
  await L.sec(p,'cal');await L.act(p,'calv',{v:'semana'});ok(await L.hay(p,'.cal-ev.lim')||/Plazo/.test(await L.texto(p)),'el calendario muestra plazos');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
