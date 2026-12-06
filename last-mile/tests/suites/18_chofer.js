/* L7 · Módulo chofer en el celular (390 px): entra solo con la cédula, «Mis viajes» con semáforo, en el viaje solo el
   estado que sigue, foto del EIR después de cada marca en puerto, «Tengo un inconveniente» y marcas guardadas sin señal. */
module.exports={nombre:'Módulo chofer',async run({browser,ok,L}){
  const p=await L.abrir(browser,{w:390,h:844});
  ok(/Ingresar como chofer/.test(await L.texto(p)),'el login ofrece «Ingresar como chofer»');
  await L.act(p,'lgCh',{v:'1'});ok(await L.visible(p,'#lg-ced')&&!(await L.visible(p,'#lg-pass')),'pide solo la cédula, sin contraseña');
  await p.fill('#lg-ced','8-000-0000');await p.press('#lg-ced','Enter');await p.waitForTimeout(200);
  ok(/No encontramos esa cédula/.test(await p.evaluate(()=>document.getElementById('lg-err').textContent)),'cédula desconocida: mensaje claro');
  // escenario: un contenedor de exportación con José Batista en el tramo 1 y una importación sin levante
  await L.mod(p,`const me=state.flota.choferes.find(x=>x.ced==='8-745-1203'),tr=state.flota.camiones.find(x=>x.carrierId==='c1'&&x.placa==='AK1043');
    const set=(b,c)=>{c.status='asignado';c.carrierId='c1';c.tramos=[{carrierId:'c1',driverId:me.id,truckId:tr.id,driver:me.n,plate:tr.placa,asg:Date.now()}];c.bod=null;};
    state.bookings.forEach(b=>b.containers.forEach(c=>(c.tramos||[]).forEach(t=>{if(t&&t.driverId===me.id)t.driverId='x';})));
    const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.status==='asignado'));b.pickLoc='Patio Maersk · MIT';const c=b.containers.find(c=>c.status==='asignado');c.number='';set(b,c);
    const bi=state.bookings.find(x=>x.tipo==='impo'&&x.containers.some(c=>c.status==='asignado'));bi.aduana.lev=null;const ci=bi.containers.find(c=>c.status==='asignado');set(bi,ci);
    state._r=[b.id,c.id,bi.id,ci.id,me.id];`);
  let s=await L.st(p);const [bid,cid,bi,ci,me]=s._r;const C=async(x,y)=>(await L.st(p)).bookings.find(z=>z.id===x).containers.find(z=>z.id===y);
  await L.act(p,'lgCh',{v:'1'});await p.fill('#lg-ced','8-745-1203');await p.press('#lg-ced','Enter');await p.waitForTimeout(300);
  ok(/José Batista/.test(await p.evaluate(()=>document.getElementById('hdr-role').textContent)),'entra con la cédula: su nombre en la cinta');
  ok(JSON.stringify(await p.evaluate(()=>[...new Set([...document.querySelectorAll('[data-act="sec"]')].map(x=>x.dataset.k))]))==='["main"]','menú con una sola sección: Mis viajes');
  let t=await L.texto(p);ok(/Mis viajes · 2/.test(t),'«Mis viajes» con sus 2 viajes');
  ok(await L.cuantos(p,'.ch-card.ok,.ch-card.warn,.ch-card.bad')===2,'cada viaje con su semáforo');
  // importación sin levante
  await L.act(p,'chV',{v:'trip:'+bi+'|'+ci+'|1'});t=await L.texto(p);
  ok(/Esperando documentos/.test(t)&&!(await L.hay(p,'[data-act="chMark"]')),'importación sin levante: «Esperando documentos» y sin botón');
  // exportación: retiro del vacío
  await L.act(p,'chV',{v:'trip:'+bid+'|'+cid+'|1'});
  ok(await L.cuantos(p,'.ch-steps li')===4&&await L.cuantos(p,'.ch-steps li.n')===1,'lista de 4 estados con uno solo habilitado');
  ok(await L.cuantos(p,'[data-act="chMark"]')===1&&/Retirado del puerto · vacío/.test(await p.evaluate(()=>document.querySelector('[data-act="chMark"]').textContent)),'un solo botón grande: el estado que sigue');
  ok(/Tengo un inconveniente/.test(await L.texto(p)),'botón «Tengo un inconveniente»');
  ok(!(await L.hay(p,'#view input[type="text"],#view textarea')),'no hay nada que escribir');
  const alto=await p.evaluate(()=>document.querySelector('[data-act="chMark"]').getBoundingClientRect().height);ok(alto>=150,'botón grande ('+Math.round(alto)+' px)');
  await L.act(p,'chMark',{b:bid,c:cid,n:'1'});let c=await C(bid,cid);
  ok(c.status==='retiro'&&c.tramos[0].ret&&!!c.number&&c.driver==='José Batista','retiro marcado por el chofer');
  ok(/Si te dieron el EIR/.test(await L.texto(p))&&await L.hay(p,'#ch-eir'),'después de la marca en puerto pide la foto del EIR');
  await p.setInputFiles('#ch-eir',{name:'eir.jpg',mimeType:'image/jpeg',buffer:Buffer.from('jpg')});await p.waitForTimeout(400);
  c=await C(bid,cid);ok(c.proofs.some(x=>x.type==='EIR retiro'&&x.by==='chofer')&&!(c.eirPend||[]).length,'foto del EIR subida');
  ok(/Entregado en bodega/.test(await p.evaluate(()=>(document.querySelector('[data-act="chMark"]')||{}).textContent||'')),'el botón pasa a «Entregado en bodega»');
  await L.act(p,'chMark',{b:bid,c:cid,n:'1'});c=await C(bid,cid);ok(c.tramos[0].ent&&c.bod&&c.bod.estado==='llego','«Entregado en bodega» lo deja en bodega');
  ok(/Tramo terminado/.test(await L.texto(p)),'tramo 1 terminado');
  // inconveniente
  await L.act(p,'chV',{v:'trip:'+bi+'|'+ci+'|1'});await L.act(p,'chV',{v:'inc:'+bi+'|'+ci+'|1'});
  ok(await p.evaluate(()=>document.querySelector('[data-act="chIncDo"]').disabled),'enviar se habilita al elegir un motivo');
  await L.act(p,'chIncSel',{v:'Fila larga en el puerto'});await L.act(p,'chIncDo',{});c=await C(bi,ci);
  ok((c.incs||[]).some(x=>x.m==='Fila larga en el puerto'&&x.by===me),'inconveniente registrado');
  s=await L.st(p);ok(s.log.some(l=>/José Batista \(chofer\) reportó: Fila larga/.test(l.t)&&l.u===me),'bitácora con el chofer');
  // tramo 2 sin señal: coordinación le asignó el lleno
  await L.mod(p,`const b=state.bookings.find(x=>x.id===${JSON.stringify(bid)}),c=b.containers.find(x=>x.id===${JSON.stringify(cid)});c.status='bodega';c.bod.estado='completa';c.tramos[1]=Object.assign({},c.tramos[0],{ret:null,ent:null,asg:Date.now()});delete c.tramos[1].ret;delete c.tramos[1].ent;`);
  await p.context().setOffline(true);
  await L.act(p,'chV',{v:'trip:'+bid+'|'+cid+'|2'});await L.act(p,'chMark',{b:bid,c:cid,n:'2'});
  s=await L.st(p);c=await C(bid,cid);ok(c.status==='transito'&&(s.chCola||[]).length===1,'sin señal: la marca queda guardada en el teléfono');
  ok(/Sin señal/.test(await L.texto(p)),'aviso «Sin señal» con las marcas por enviar');
  await p.context().setOffline(false);await p.waitForTimeout(400);s=await L.st(p);ok(!(s.chCola||[]).length,'al volver la señal se envían solas');
  await L.act(p,'chMark',{b:bid,c:cid,n:'2'});c=await C(bid,cid);ok(c.status==='entregado'&&c.tramos[1].ent,'«Entregado en puerto» cierra el tramo 2');
  ok(/Si te dieron el EIR/.test(await L.texto(p)),'pide el EIR de entrega');await L.act(p,'chV',{v:''});
  ok(/Mis viajes · 1/.test(await L.texto(p))&&/Terminados hoy/.test(await L.texto(p)),'el viaje pasa a «Terminados hoy»');
  await L.salir(p);ok(await L.visible(p,'#lg-user')&&!(await L.visible(p,'#lg-ced')),'salir vuelve al login normal');
  // el despacho del transportista asigna el chofer del tramo 1 antes del retiro
  await L.login(p,'costa');
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.some(c=>c.status==='asignado'&&c.carrierId==='c1'&&c.id!==${JSON.stringify(cid)}));b.pickLoc='Patio Maersk · MIT';const c=b.containers.find(c=>c.status==='asignado'&&c.carrierId==='c1');c.tramos=[];state._a=[b.id,c.id];`);
  s=await L.st(p);const [ab,ac]=s._a;await L.act(p,'asig2',{b:ab,c:ac,n:'1'});ok(/Chofer del tramo 1/.test(await L.texto(p)),'formulario del chofer del tramo 1');
  await L.act(p,'asig2Do',{b:ab,c:ac,car:'c1',n:'1'});c=await C(ab,ac);
  ok(c.status==='asignado'&&c.tramos[0]&&c.tramos[0].driverId&&!c.tramos[0].ret,'chofer del tramo 1 asignado antes del retiro');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
