/* L5 · Flota: choferes y camiones por transportista. Al marcar el retiro no se escribe chofer ni placa:
   se eligen de la flota y el que no cumple aparece marcado con el motivo («Sin acceso a …», «Carnet vencido», «Licencia vencida»). */
module.exports={nombre:'Flota de choferes y camiones',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'costa');await L.sec(p,'flota');let t=await L.texto(p);
  ok(/Mi flota/.test(t)&&!(await L.hay(p,'[data-act="flotaC"]')),'el transportista ve solo su flota');
  ok(/Licencia vencida/.test(t)&&/Carnet vencido · Manzanillo/.test(t)&&/Seguro vencido/.test(t),'marca licencia, carnet y seguro vencidos');
  const tv=await p.evaluate(()=>document.getElementById('view').textContent);ok(/8-•••-1203/.test(tv)&&!/8-745-1203/.test(tv),'la cédula se muestra oculta');
  // agregar chofer: valida cédula
  await L.act(p,'flCho',{c:'c1',id:''});await p.fill('#fc-n','Rubén Díaz');await p.fill('#fc-ced','8745');await p.fill('#fc-lv','2027-12-31');
  await L.act(p,'flChoSave',{c:'c1',id:''});ok(/formato/.test(await p.evaluate(()=>document.getElementById('fc-err').textContent)),'valida el formato de la cédula');
  await p.fill('#fc-ced','8-745-1203');await L.act(p,'flChoSave',{c:'c1',id:''});ok(/Ya hay un chofer/.test(await p.evaluate(()=>document.getElementById('fc-err').textContent)),'no repite cédulas');
  await p.fill('#fc-ced','8-900-1111');await p.fill('[data-pt="CCT"]','2027-06-30');await L.act(p,'flChoSave',{c:'c1',id:''});
  let s=await L.st(p);const nuevo=s.flota.choferes.find(x=>x.ced==='8-900-1111');
  ok(nuevo&&nuevo.carrierId==='c1'&&nuevo.puertos.length===1&&nuevo.puertos[0].p==='CCT','chofer agregado con su acceso a CCT');
  ok(s.log.some(l=>/agregó al chofer Rubén Díaz/.test(l.t)),'queda en la bitácora');
  await L.act(p,'flCam',{c:'c1',id:''});await p.fill('#ft-pl','ak 9090');await p.fill('#ft-seg','2027-05-01');await p.fill('#ft-rev','2027-05-01');
  await L.act(p,'flCamSave',{c:'c1',id:''});s=await L.st(p);ok(s.flota.camiones.some(x=>x.placa==='AK9090'&&x.carrierId==='c1'),'camión agregado (placa normalizada)');
  // retiro en CCT con 40': la lista marca a los que no cumplen
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.carrierId==='c1'&&c.status==='asignado'));b.pickLoc='Patio Hapag · CCT';b.size="40' HC";const c=b.containers.find(c=>c.carrierId==='c1'&&c.status==='asignado');state._r=[b.id,c.id];`);
  s=await L.st(p);const [bid,cid]=s._r;await L.act(p,'adv',{b:bid,c:cid,to:'retiro'});
  ok(!(await L.hay(p,'input#fx-drv'))&&!(await L.hay(p,'input#fx-plt'))&&await L.hay(p,'select#fx-drv')&&await L.hay(p,'select#fx-plt'),'chofer y camión se eligen de la flota, no se escriben');
  const op=await p.evaluate(()=>[...document.querySelectorAll('#fx-drv option,#fx-plt option')].map(o=>(o.disabled?'X ':'')+o.textContent));
  ok(op.some(o=>/^X Luis Castillo — Sin acceso a CCT/.test(o)),'«Sin acceso a CCT» deshabilitado');
  ok(op.some(o=>/^X Edwin Pinzón — Licencia vencida/.test(o)),'«Licencia vencida» deshabilitado');
  ok(op.some(o=>/^Abdiel Quintero/.test(o)),'carnet de Manzanillo vencido no impide CCT');
  ok(op.some(o=>/^X AK3377.*No lleva 40'/.test(o))&&op.some(o=>/^X AK4581.*Seguro vencido/.test(o)),'camiones que no cumplen, con el motivo');
  // forzar uno que no cumple
  await p.evaluate(()=>{const s=document.getElementById('fx-drv');const o=[...s.options].find(o=>/Luis Castillo/.test(o.textContent));o.disabled=false;s.value=o.value;});
  await L.act(p,'doAdv',{b:bid,c:cid,to:'retiro'});
  ok(/El chofer no cumple: Sin acceso a CCT/.test(await p.evaluate(()=>document.getElementById('aErr').textContent)),'no deja marcar el retiro con quien no cumple');
  await p.evaluate(id=>{document.getElementById('fx-drv').value=id;},nuevo.id);await L.act(p,'doAdv',{b:bid,c:cid,to:'retiro'});
  s=await L.st(p);const c=s.bookings.find(x=>x.id===bid).containers.find(x=>x.id===cid);
  ok(c.status==='retiro'&&c.driverId===nuevo.id&&c.driver==='Rubén Díaz'&&!!c.truckId&&!!c.plate,'retiro guardado con el id del chofer y del camión');
  // coordinación ve todas las flotas
  await L.salir(p);await L.login(p,'coordina');await L.sec(p,'flota');
  ok(await L.cuantos(p,'[data-act="flotaC"]')>=3,'coordinación elige el transportista');
  await L.act(p,'flotaC',{v:'c2'});t=await L.texto(p);ok(/Revisión vencida/.test(t)&&/Marcos Rodríguez/.test(t),'ve la flota de otro transportista');
  await L.salir(p);await L.login(p,'cernac');ok(!(await p.evaluate(()=>[...document.querySelectorAll('[data-act="sec"]')].some(x=>x.dataset.k==='flota'))),'el cliente no ve la flota');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
