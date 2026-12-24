/* Rampas (simulación de Control de Rampas), reasignación por DP World y cancelación del cliente. */
module.exports={nombre:'Rampas, reasignar y cancelar',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'bodega');
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.status==='retiro'&&!c.rampa));const c=b.containers.find(c=>c.status==='retiro'&&!c.rampa);c.ramp='ESPERA_RAMPA';state._r=[b.id,c.id];state.bookings.forEach(o=>o.containers.forEach(k=>{if(k!==c&&k.rampa==='R6'){k.rampa=null;}}));`);
  let s=await L.st(p);const [bid,cid]=s._r;
  await L.sec(p,'rampas');ok(await L.hay(p,'.view'),'pantalla de rampas');
  await L.act(p,'toRamp',{b:bid,c:cid,r:'R6'});s=await L.st(p);let c=s.bookings.find(x=>x.id===bid).containers.find(x=>x.id===cid);
  ok(c.rampa==='R6'&&c.ramp==='PEND_INSP','asignado a rampa, pendiente de inspección');
  for(const to of ['INSPECCIONADO','P20','P50','P100']){await L.act(p,'rstep',{b:bid,c:cid,to});}
  s=await L.st(p);c=s.bookings.find(x=>x.id===bid).containers.find(x=>x.id===cid);ok(c.ramp==='P100','avance 20/50/100 %');
  await L.act(p,'seal',{b:bid,c:cid});await L.act(p,'doAdv',{b:bid,c:cid,to:'bodega'});
  s=await L.st(p);c=s.bookings.find(x=>x.id===bid).containers.find(x=>x.id===cid);ok(c.status==='bodega'&&!!c.seal&&!c.rampa,'cerrar y sellar libera la rampa');
  await L.salir(p);await L.login(p,'admin');
  await L.mod(p,`const b=state.bookings.find(x=>x.containers.filter(c=>c.status==='asignado'&&c.carrierId).length>=1);const c=b.containers.find(c=>c.status==='asignado'&&c.carrierId);state._a=[b.id,c.carrierId,b.containers.filter(k=>k.status==='asignado'&&k.carrierId===c.carrierId).length];`);
  s=await L.st(p);const [b2,car,n]=s._a;
  await L.act(p,'reasign',{b:b2,c:car,m:''});ok(await L.hay(p,'#rx-n'),'abre cancelar o reasignar');
  await p.selectOption('#rx-a','pub').catch(()=>{});await L.act(p,'reasignDo',{b:b2,c:car,at:''});
  s=await L.st(p);ok(s.bookings.find(x=>x.id===b2).containers.filter(k=>k.status==='asignado'&&k.carrierId===car).length<n,'reasignación libera contenedores');
  ok((s.incid||[]).some(i=>i.bookingId===b2),'queda la incidencia');
  await L.salir(p);await L.login(p,'cernac');
  await L.mod(p,`const b=state.bookings.find(x=>x.clientId==='k1'&&x.containers.some(c=>['publicado','confirmado','asignado'].includes(c.status)));state._c=[b.id,b.qty];`);
  s=await L.st(p);const [b3,q]=s._c;await L.act(p,'cliCancel',{id:b3});await p.fill('#kx-n','1');await p.selectOption('#kx-m','Reducción de cantidad');await L.act(p,'cliCancelDo',{id:b3});
  s=await L.st(p);ok(s.bookings.find(x=>x.id===b3).qty===q-1,'el cliente cancela 1 contenedor');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
