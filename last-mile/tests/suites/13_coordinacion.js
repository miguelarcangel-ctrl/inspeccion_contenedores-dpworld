/* Coordinación de transporte (L2): perfil propio con autonomía. Sin «Por aprobar»: la confirmación del transportista asigna directo;
   coordinación asigna, reasigna, reabre y recibe los avisos. DP World solo monitorea. */
module.exports={nombre:'Coordinación con autonomía',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'coordina');await L.sec(p,'main');
  ok(/Coordinación de transporte/.test(await L.texto(p))&&await L.hay(p,'.kb-sum'),'entra al tablero de coordinación');
  let s=await L.st(p);ok(!s.confs.some(f=>f.status==='pendiente'),'no quedan confirmaciones pendientes de aprobación');
  await L.act(p,'vista',{v:'lista'});
  const t=await L.texto(p);ok(/Panel de coordinación/.test(t),'vista lista: panel de coordinación');ok(!/Por aprobar|Aprobación automática|se pueden revertir/.test(t),'sin filtros de aprobación en el panel');
  ok(/no-show y reapertura/.test(t),'ajustes de no-show y reapertura a mano');
  // cliente crea, transportista confirma → queda asignado sin aprobación
  await L.salir(p);await L.login(p,'cernac');const now=Date.now();
  await L.act(p,'new');await p.fill('#rf','MAEU COORD001');await p.fill('#qt','2');
  await p.fill('#pf',L.paLocal(now+2*L.HOUR));await p.fill('#pt',L.paLocal(now+30*L.HOUR));
  await p.fill('#df',L.paLocal(now+40*L.HOUR));await p.fill('#dt',L.paLocal(now+70*L.HOUR));
  await L.act(p,'submitNew');await p.waitForTimeout(300);s=await L.st(p);const b=s.bookings.find(x=>x.ref==='MAEU COORD001');
  ok(!!b,'booking creado');
  await L.salir(p);await L.login(p,'costa');await L.act(p,'confirm',{id:b.id});await L.act(p,'sendConfirm',{id:b.id});
  s=await L.st(p);const cf=s.confs.find(f=>f.bookingId===b.id);let bb=s.bookings.find(x=>x.id===b.id);
  ok(cf&&cf.status==='auto','la confirmación no pasa por aprobación');
  ok(bb.containers.every(c=>c.status==='asignado'&&c.carrierId==='c1'),'contenedores asignados directo al transportista');
  ok(!/Esperando aprobación/.test(await L.texto(p)),'el transportista no ve «Esperando aprobación»');
  // coordinación reasigna un contenedor y queda en la bitácora con su nombre
  await L.salir(p);await L.login(p,'coordina');await L.sec(p,'main');
  await L.mod(p,`const b=state.bookings.find(x=>x.ref==='MAEU COORD001');b.containers[0].carrierId='c1';`);
  const cid=bb.containers[0].id;
  await p.evaluate(([b,c])=>{const sel=document.createElement('select');sel.dataset.act='reassign';sel.dataset.b=b;sel.dataset.c=c;
    sel.innerHTML='<option value="c2">x</option>';document.body.appendChild(sel);sel.value='c2';sel.dispatchEvent(new Event('change',{bubbles:true}));},[b.id,cid]);
  s=await L.st(p);const reas=s.log.find(l=>/Coordinación asignó MAEU COORD001/.test(l.t));
  ok(!!reas&&reas.u==='coordina','coordinación reasigna y queda en la bitácora ('+(reas?reas.t:'sin registro')+')');
  // avisos: coordinación recibe confirmaciones y plazos
  await L.sec(p,'config');const tc=await L.texto(p);
  ok(/Confirmaciones de transportistas/.test(tc)&&/Plazos de todos los contenedores/.test(tc),'coordinación tiene sus avisos');
  ok(!/Cotizaciones y embarques|Nueva solicitud de cotización/.test(tc),'coordinación no ve avisos de FF');
  // DP World (admin) solo monitorea
  await L.salir(p);await L.login(p,'admin');await L.sec(p,'main');await L.act(p,'vista',{v:'lista'});
  const ta=await L.texto(p);ok(/Panel DP World/.test(ta)&&/Monitoreo/.test(ta),'admin: panel de monitoreo');
  ok(!/Por aprobar/.test(ta),'admin: sin «Por aprobar»');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
