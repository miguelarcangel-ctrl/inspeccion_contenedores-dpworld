/* Pago de VGM según la naviera: CMA CGM no lo cobra (3 documentos); CTM sí (4 documentos con «Pago de VGM»). */
module.exports={nombre:'Pago de VGM según la naviera',async run({ok,L}){
  const browser=await L.pw.chromium.launch();const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  for(const [nav,n,vgm] of [['CMA CGM',3,false],['CTM',4,true]]){
    await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo');b.ref='VGMPRUEBA';b.naviera=ARG;b.dchk={};`,nav);
    const id=(await L.st(p)).bookings.find(x=>x.ref==='VGMPRUEBA').id;
    await L.act(p,'kbOpen',{id});await p.waitForTimeout(250);
    const t=await p.innerText('#sheet').catch(()=>'');
    ok(new RegExp('Documentos · 0 de '+n).test(t.replace(/\s+/g,' '))||new RegExp('DOCUMENTOS · 0 DE '+n).test(t.replace(/\s+/g,' ')),nav+': '+n+' documentos');
    ok(/Pago de VGM/i.test(t)===vgm,nav+(vgm?': pide el pago de VGM':': no pide VGM'));
    await L.act(p,'close');
  }
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
