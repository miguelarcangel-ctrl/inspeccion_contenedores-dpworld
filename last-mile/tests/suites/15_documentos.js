/* L4 · Documentos por booking: lista según el tipo, «Docs n/m» en la tarjeta, caja «Sin documentos», plazo con avisos
   y bloqueo del retiro en importación hasta tener BL y levante («Esperando documentos»). */
module.exports={nombre:'Documentos por booking',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'cernac');const now=Date.now();
  await L.act(p,'new');await p.fill('#rf','MAEU DOCS0001');await p.fill('#qt','2');
  await p.fill('#pf',L.paLocal(now+2*L.HOUR));await p.fill('#pt',L.paLocal(now+30*L.HOUR));
  await p.fill('#df',L.paLocal(now+40*L.HOUR));await p.fill('#dt',L.paLocal(now+70*L.HOUR));
  await p.setInputFiles('#dcb',{name:'booking_MAEU.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 bk')});
  await L.act(p,'submitNew');await p.waitForTimeout(400);
  let s=await L.st(p);let b=s.bookings.find(x=>x.ref==='MAEU DOCS0001');
  ok(b&&b.dchk&&b.dchk.bkg&&b.dchk.bkg.file==='booking_MAEU.pdf','el PDF del booking cuenta como recibido');
  ok(/Docs 1\/4/.test(await L.texto(p)),'el cliente ve «Docs 1/4» en la tarjeta');
  ok(await L.hay(p,'.kb-box.docs'),'el cliente tiene la caja «Sin documentos»');
  // coordinación: caja, filtro y registro con adjunto
  await L.salir(p);await L.login(p,'coordina');await L.sec(p,'main');
  ok(await L.hay(p,'.kb-box.docs'),'coordinación tiene la caja «Sin documentos»');
  await L.act(p,'semF',{v:'docs'});ok(/MAEU DOCS0001/.test(await L.texto(p)),'el filtro deja los bookings sin documentos');
  await L.act(p,'semF',{v:'docs'});
  await L.act(p,'kbOpen',{id:b.id});const t=await L.texto(p);
  ok(/Documentos · 1 de 4/.test(t)&&/Factura y lista de empaque/.test(t)&&/VGM/.test(t),'detalle con la lista de exportación');
  ok(!/Bloquea el retiro/.test(t),'en exportación ningún documento bloquea');
  await p.setInputFiles('#dk-'+b.id+'-fac',{name:'factura.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 f')});
  await L.act(p,'docOk',{id:b.id,k:'fac'});await p.waitForTimeout(300);
  s=await L.st(p);b=s.bookings.find(x=>x.id===b.id);
  ok(b.dchk.fac&&b.dchk.fac.file==='factura.pdf'&&b.dchk.fac.u==='coordina'&&b.docs.includes('factura.pdf'),'registra recibido con adjunto y quién');
  ok(s.log.some(l=>/Coordinación recibió Factura y lista de empaque · MAEU DOCS0001 · docs 2\/4/.test(l.t)),'bitácora: docs 2/4');
  // plazo: a 3 h del corte documental (fin del retiro de vacío) sin documentos → en riesgo
  await L.mod(p,`const b=state.bookings.find(x=>x.ref==='MAEU DOCS0001');b.pickFrom=Date.now()-DAY;b.pickTo=Date.now()+3*HOUR;b.alertas={};`);
  await L.act(p,'semF',{v:''}).catch(()=>{});s=await L.st(p);
  ok(s.log.some(l=>/En riesgo · Documentos · MAEU DOCS0001/.test(l.t)),'documentos a 3 h → En riesgo en la bitácora');
  await L.mod(p,`const b=state.bookings.find(x=>x.ref==='MAEU DOCS0001');b.pickTo=Date.now()-HOUR;`);
  await L.act(p,'semF',{v:''}).catch(()=>{});s=await L.st(p);
  ok(s.log.some(l=>/Alerta · Documentos · MAEU DOCS0001/.test(l.t)),'documentos vencidos → Alerta');
  for(const k of ['dex','vgm']){await L.act(p,'kbOpen',{id:b.id});await L.act(p,'docOk',{id:b.id,k});await p.waitForTimeout(200);}
  s=await L.st(p);b=s.bookings.find(x=>x.id===b.id);ok(['bkg','fac','dex','vgm'].every(k=>b.dchk[k]),'documentos completos 4/4');
  await L.act(p,'close');await L.act(p,'semF',{v:'docs'});ok(!(await p.evaluate(id=>!!document.querySelector('.kb-card[data-id="'+id+'"]'),b.id)),'sale de «Sin documentos»');await L.act(p,'semF',{v:'docs'});
  // importación: sin BL ni levante → «Esperando documentos» y no se puede retirar
  await L.mod(p,`const b=state.bookings.find(x=>x.tipo==='impo'&&x.aduana&&!x.aduana.lev&&x.containers.some(c=>c.status==='asignado'));state._i=b?b.id:null;`);
  s=await L.st(p);const bi=s._i;ok(!!bi,'hay una importación asignada sin levante');
  if(bi){
    const sem=await p.evaluate(id=>{const c=document.querySelector('.kb-card[data-id="'+id+'"]');return c?c.textContent:'';},bi);
    ok(/Esperando documentos/.test(sem),'la tarjeta dice «Esperando documentos»');
    await L.act(p,'kbOpen',{id:bi});ok(/Bloquea el retiro/.test(await L.texto(p)),'BL y levante marcados como bloqueantes');
    for(const k of ['bl','lev']){s=await L.st(p);if(!s.bookings.find(x=>x.id===bi).aduana[k]){await L.act(p,'kbOpen',{id:bi});await L.act(p,'docOk',{id:bi,k});await p.waitForTimeout(200);}}
    s=await L.st(p);const x=s.bookings.find(y=>y.id===bi);ok(x.aduana.bl&&x.aduana.lev,'al recibir BL y levante queda liberado');
  }
  // transportista: ve el estado, no registra ni tiene la caja
  await L.salir(p);await L.login(p,'costa');ok(!(await L.hay(p,'.kb-box.docs')),'el transportista no tiene la caja de documentos');
  await L.act(p,'kbOpen',{id:b.id});ok(!(await L.hay(p,'[data-act="docOk"]')),'el transportista no marca documentos');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
