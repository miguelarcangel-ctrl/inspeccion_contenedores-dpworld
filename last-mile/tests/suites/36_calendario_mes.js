/* Calendario en vista de mes (como el del teléfono): cada día con barras de color según lo que tiene;
   al tocar un día se lista abajo lo que hay, con la hora y el color de su tipo. Mes, semana y día se eligen en PC y celular. */
module.exports={nombre:'Calendario por mes',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  for(const [w,h,lbl] of [[1280,900,'PC'],[390,844,'celular']]){
    const p=await L.abrir(browser,{w,h});await L.login(p,'admin');
    await L.mod(p,`const b=state.bookings.find(x=>x.tipo!=='impo'),now=Date.now();const d0=Date.UTC(new Date(now-5*HOUR).getUTCFullYear(),new Date(now-5*HOUR).getUTCMonth(),new Date(now-5*HOUR).getUTCDate())+5*HOUR;
      b.ref='MESPRUEBA';b.pickFrom=d0+8*HOUR;b.pickTo=d0+DAY+10*HOUR;b.delFrom=d0+2*DAY+6*HOUR;b.delTo=d0+2*DAY+18*HOUR;delete ui.calView;delete ui.calSel;delete ui.calMo;`);
    await L.sec(p,'cal');
    ok(await L.hay(p,'.cm-grid'),lbl+': la vista por defecto es el mes');
    const tabs=await p.evaluate(()=>[...document.querySelectorAll('[data-act="calv"]')].map(x=>x.textContent).join(','));
    ok(tabs==='Mes,Semana,Día',lbl+': se elige Mes, Semana o Día '+tabs);
    const hoy=await p.evaluate(()=>{const d=document.querySelector('.cm-d.hoy');return d?{sel:d.classList.contains('sel'),bars:[...d.querySelectorAll('.cm-bars i')].map(i=>i.className)}:null;});
    ok(hoy&&hoy.sel&&hoy.bars.indexOf('k-ret')>=0,lbl+': hoy está marcado y tiene la barra de retiro '+JSON.stringify(hoy));
    let it=await p.evaluate(()=>[...document.querySelectorAll('.cm-it')].map(x=>x.querySelector('i').className+'|'+x.querySelector('.cm-h').textContent+'|'+x.querySelector('b').textContent));
    ok(it.some(x=>/^k-ret\|08:00\|Ventana de retiro de vacío · MESPRUEBA/.test(x)),lbl+': al tocar hoy se ve el retiro con su hora y color '+it.join(' ; '));
    // pasado mañana: la entrega
    await p.evaluate(()=>{const c=[...document.querySelectorAll('.cm-d')],i=c.findIndex(x=>x.classList.contains('hoy'));c[i+2]&&c[i+2].click();});
    await p.waitForTimeout(250);
    it=await p.evaluate(()=>[...document.querySelectorAll('.cm-it')].map(x=>x.querySelector('i').className+'|'+x.querySelector('b').textContent));
    const sel=await p.evaluate(()=>!!document.querySelector('.cm-d.sel:not(.hoy)'));
    ok(sel&&it.some(x=>/^k-ent\|Ventana de entrega en puerto · MESPRUEBA/.test(x)),lbl+': al tocar otro día se marca y lista su entrega en gris '+it.join(' ; '));
    await p.evaluate(()=>{const x=[...document.querySelectorAll('.cm-it')].find(y=>/MESPRUEBA/.test(y.textContent));x&&x.click();});
    await p.waitForTimeout(300);
    ok(/MESPRUEBA/.test(await p.innerText('#sheet').catch(()=>'')),lbl+': tocar una línea abre el booking');
    await L.act(p,'close');
    await L.act(p,'calmo',{v:'1'});const m1=await p.innerText('.cm-mes');await L.act(p,'calmo',{v:'0'});const m0=await p.innerText('.cm-mes');
    ok(m1!==m0&&await L.hay(p,'.cm-d.hoy.sel'),lbl+': cambia de mes y «Hoy» vuelve '+m1+' / '+m0);
    await L.act(p,'calv',{v:'semana'});ok(await L.hay(p,'.cal-grid'),lbl+': la vista semana sigue');
    await L.act(p,'calv',{v:'dia'});ok(await L.hay(p,'.cd-strip'),lbl+': la vista día sigue');
    ok(!p.errs.length,lbl+': sin errores JS '+p.errs.join(' | '));
    await p.close();
  }
  await browser.close();
}};
