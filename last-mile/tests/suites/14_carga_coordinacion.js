/* L3 · Coordinación carga bookings desde el correo del cliente: mismo formulario + Cliente + correo adjunto.
   Queda «Cargado por coordinación» y aparece en el tablero del cliente, del transportista y de DP World. */
module.exports={nombre:'Carga de bookings por coordinación',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'coordina');await L.sec(p,'main');
  ok(await L.hay(p,'[data-act="new"]'),'coordinación tiene «Cargar booking del cliente»');
  await L.act(p,'new');ok(await L.hay(p,'#ncli')&&await L.hay(p,'#nmail')&&await L.hay(p,'#nmailAt'),'formulario con cliente, correo y hora de llegada');
  ok(/Cargado por coordinación/.test(await L.texto(p)),'el formulario dice «Cargado por coordinación»');
  const k=await p.evaluate(()=>{const o=document.querySelectorAll('#ncli option');return o[o.length-1].value;});
  await p.selectOption('#ncli',k);await L.act(p,'nbTipo',{v:'impo'});await L.act(p,'nbTipo',{v:'expo'});
  ok(await p.evaluate(()=>document.getElementById('ncli').value)===k,'cambiar de tipo conserva el cliente');
  const now=Date.now();
  await p.fill('#rf','HLCU MAIL0001');await p.fill('#qt','3');
  await p.fill('#pf',L.paLocal(now+2*L.HOUR));await p.fill('#pt',L.paLocal(now+30*L.HOUR));
  await p.fill('#df',L.paLocal(now+40*L.HOUR));await p.fill('#dt',L.paLocal(now+70*L.HOUR));
  // hora futura: valida
  await p.fill('#nmailAt',L.paLocal(now+30*L.HOUR));await L.act(p,'submitNew');
  ok(/no puede ser futura/.test(await p.evaluate(()=>document.getElementById('nbErr').textContent)),'valida la hora del correo');
  await p.fill('#nmailAt',L.paLocal(now-20*L.HOUR));
  await p.setInputFiles('#nmail',{name:'correo_cernac.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 correo')});
  await L.act(p,'submitNew');await p.waitForTimeout(400);
  let s=await L.st(p);const b=s.bookings.find(x=>x.ref==='HLCU MAIL0001');
  ok(!!b&&b.clientId===k,'booking creado para el cliente elegido');
  ok(b&&b.carga&&b.carga.por==='coord'&&b.carga.u==='coordina'&&b.carga.mail==='correo_cernac.pdf'&&b.carga.mailAt<now,'queda marcado con quién cargó, correo y hora');
  ok(b&&b.docs.includes('correo_cernac.pdf'),'el correo queda entre los documentos');
  ok(s.log.some(l=>/Coordinación cargó para .* HLCU MAIL0001/.test(l.t)&&l.u==='coordina'),'bitácora: Coordinación cargó');
  // tableros
  await L.salir(p);await L.login(p,'admin');await L.sec(p,'main');
  ok(await p.evaluate(r=>document.body.textContent.includes(r),'HLCU MAIL0001'),'aparece en el tablero de DP World');
  await L.salir(p);await L.login(p,'costa');
  ok(await p.evaluate(r=>document.body.textContent.includes(r),'HLCU MAIL0001'),'aparece al transportista');
  // cliente: CERNAC ve lo suyo y no lo de otro cliente
  await L.salir(p);await L.login(p,'cernac');
  ok(k==='k1'||!(await p.evaluate(r=>document.body.textContent.includes(r),'HLCU MAIL0001')),'otro cliente no lo ve');
  await L.mod(p,`state.bookings.find(x=>x.ref==='HLCU MAIL0001').clientId='k1';`);
  ok(await p.evaluate(r=>document.body.textContent.includes(r),'HLCU MAIL0001'),'aparece en el tablero del cliente');await L.act(p,'new');ok(!(await L.hay(p,'#ncli')),'el cliente no ve los campos de coordinación');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
