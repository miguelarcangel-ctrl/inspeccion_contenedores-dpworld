/* Tablero de bookings: con el primer contenedor retirado el booking pasa a «En operación» (aunque falten otros por retirar)
   y el avance dice cuántos van retirados; cuando ya se retiraron todos, cuántos van entregados. */
module.exports={nombre:'En operación desde el primer retiro',async run({ok,L}){
  const browser=await L.pw.chromium.launch();const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  const col=()=>p.evaluate(()=>{const c=[...document.querySelectorAll('.kb-card')].find(x=>/OPPRUEBA/.test(x.textContent));if(!c)return null;
    return {col:c.closest('.kb-col').querySelector('.kb-ch span').textContent,pg:(c.querySelector('.kb-pg')||{}).textContent||''};});
  const poner=async st=>{await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.length>=3);b.ref='OPPRUEBA';
      b.containers.forEach((c,i)=>{const s=ARG[Math.min(i,ARG.length-1)];c.status=s;c.carrierId=c.carrierId||'cwl';if(s!=='asignado'){c.number=c.number||('TSTU'+(1000000+i));c.t=c.t||{};c.t.retiro=Date.now()-HOUR;c.tramos=[{ret:Date.now()-HOUR,carrierId:c.carrierId,plate:'X'}];}});`,st);
    await L.sec(p,'main');await L.act(p,'vista',{v:'tab'});};
  await poner(['asignado']);let r=await col();
  ok(r&&/Por retirar/i.test(r.col)&&/^0\/\d+ retirados/.test(r.pg),'sin retiros: «Por retirar» y 0 retirados '+JSON.stringify(r));
  await poner(['retiro','asignado']);r=await col();
  ok(r&&/En operación/i.test(r.col)&&/^1\/\d+ retirados/.test(r.pg),'con el primer retiro pasa a «En operación» y dice 1 retirado '+JSON.stringify(r));
  await poner(['bodega']);r=await col();
  ok(r&&/En operación/i.test(r.col)&&/^0\/\d+ entregados/.test(r.pg),'todos retirados: el avance cuenta entregados '+JSON.stringify(r));
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
