/* Ciclo de exportación: cliente crea → transportista confirma → agenda cita → retiro → bodega → tránsito → entregado → devuelto. */
module.exports={nombre:'Ciclo de exportación',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'cernac');
  await L.act(p,'new');ok(await L.hay(p,'#nbForm'),'abre el formulario de nuevo booking');
  const now=Date.now();
  await p.fill('#rf','MAEU TEST0001');await p.fill('#qt','2');
  await p.fill('#pf',L.paLocal(now+2*L.HOUR));await p.fill('#pt',L.paLocal(now+30*L.HOUR));
  await p.fill('#df',L.paLocal(now+40*L.HOUR));await p.fill('#dt',L.paLocal(now+70*L.HOUR));
  await L.act(p,'submitNew');await p.waitForTimeout(300);
  let s=await L.st(p);const b=s.bookings.find(x=>x.ref==='MAEU TEST0001');
  ok(!!b&&b.containers.length===2&&b.containers.every(c=>c.status==='publicado'),'booking creado con 2 contenedores publicados');
  ok(s.log.some(l=>/creó MAEU TEST0001/.test(l.t)&&l.u==='cernac'),'queda en la bitácora con el usuario');
  // validación
  await L.act(p,'new');await p.fill('#rf','');await L.act(p,'submitNew');
  ok(/booking de la naviera/.test(await p.evaluate(()=>document.getElementById('nbErr').textContent)),'valida booking vacío');
  await L.act(p,'close');await L.salir(p);
  // transportista confirma
  await L.login(p,'costa');await L.act(p,'confirm',{id:b.id});ok(await L.hay(p,'#cq'),'abre confirmar disponibilidad');
  await L.act(p,'sendConfirm',{id:b.id});s=await L.st(p);let bb=s.bookings.find(x=>x.id===b.id);
  const conf=s.confs.find(f=>f.bookingId===b.id);ok(!!conf,'confirmación registrada');
  if(conf.status==='pendiente'){await L.salir(p);await L.login(p,'admin');await L.act(p,'approve',{id:conf.id});await L.salir(p);await L.login(p,'costa');s=await L.st(p);bb=s.bookings.find(x=>x.id===b.id);}
  ok(bb.containers.every(c=>c.status==='asignado'&&c.carrierId==='c1'),'contenedores asignados a Costa ('+conf.status+')');
  // cita
  await L.act(p,'agenda',{id:b.id});await p.fill('#ag-t',L.paLocal(now+4*L.HOUR));await L.act(p,'citaSave',{id:b.id,at:''});
  s=await L.st(p);bb=s.bookings.find(x=>x.id===b.id);ok(bb.containers.every(c=>c.cita&&c.cita.by==='c1'),'cita agendada para los 2');
  const c0=bb.containers[0].id;
  const paso=async(to,quien)=>{if(quien){await L.salir(p);await L.login(p,quien);}await L.act(p,'adv',{b:b.id,c:c0,to});await L.act(p,'doAdv',{b:b.id,c:c0,to});
    const x=(await L.st(p)).bookings.find(y=>y.id===b.id).containers.find(y=>y.id===c0);return x;};
  let c=await paso('retiro');ok(c.status==='retiro'&&c.number&&c.driver&&c.plate&&c.ramp==='ESPERA_RAMPA','retiro: número, chofer, placa y cola de rampa');
  ok(c.proofs.some(x=>/EIR/.test(x.type)),'retiro: EIR registrado');
  c=await paso('bodega');ok(c.status==='bodega'&&!!c.seal,'bodega: cargado y sellado');
  await L.salir(p);await L.login(p,'coordina');await L.act(p,'asig2',{b:b.id,c:c0,car:'c1'});await L.act(p,'asig2Do',{b:b.id,c:c0,car:'c1'});
  ok(!!(await L.st(p)).bookings.find(x=>x.id===b.id).containers.find(x=>x.id===c0).tramos[1],'coordinación asigna el chofer del tramo 2');
  await L.salir(p);await L.login(p,'costa');
  c=await paso('transito');ok(c.status==='transito','en tránsito');
  c=await paso('entregado');ok(c.status==='entregado'&&c.proofs.length>=2,'entregado lleno con prueba');
  c=await paso('devuelto');ok(c.status==='devuelto','devuelto');
  await L.salir(p);await L.login(p,'cernac');await L.act(p,'detail',{id:b.id});
  ok(/MAEU TEST0001/.test(await L.texto(p)),'el cliente ve su booking en detalle');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
