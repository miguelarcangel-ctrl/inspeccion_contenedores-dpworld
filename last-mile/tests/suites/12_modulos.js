/* L1 · Modo Last Mile: el admin apaga Freight Forwarding; desaparecen Cotizaciones y Embarques y sus avisos; Ventas y Operaciones FF no entran. */
module.exports={nombre:'Módulos activos (modo Last Mile)',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'admin');await L.sec(p,'config');
  ok(/Módulos activos/.test(await L.texto(p)),'panel Módulos activos');
  const menu=()=>p.evaluate(()=>[...new Set([...document.querySelectorAll('[data-act="sec"]')].map(x=>x.dataset.k))]);
  ok((await menu()).includes('cotiz'),'con FF encendido hay Cotizaciones');
  await L.act(p,'modFF');let s=await L.st(p);ok(s.settings.mods.ff===false,'apagar guarda el ajuste');
  ok(s.log.some(l=>/Freight Forwarding apagado/.test(l.t)&&l.u==='admin'),'queda en la bitácora');
  let m=await menu();ok(!m.includes('cotiz')&&!m.includes('emb'),'admin sin Cotizaciones ni Embarques: '+m.join(','));
  ok(!(await L.texto(p)).includes('Solicitudes de cotización nuevas'),'admin sin avisos de FF');
  await L.salir(p);
  for(const [u,esp] of [['cernac',['main','cal','config']],['bodega',['main','cal','rampas','bit','config']],['costa',['main','cal','flota','config']]]){
    await L.login(p,u);m=await menu();ok(JSON.stringify(m.sort())===JSON.stringify(esp.sort()),u+': menú '+m.join(','));
    if(u==='cernac'){await L.sec(p,'config');ok(!/Cotizaciones/.test(await L.texto(p).then(t=>t.split('Notificaciones')[1]||'')),'cliente sin aviso de cotizaciones');}
    await L.salir(p);}
  for(const u of ['ventas','opsff']){await L.login(p,u);ok(/están apagados/.test(await L.texto(p))&&await L.visible(p,'#lg-user'),u+' no puede entrar');}
  await L.login(p,'admin');await L.sec(p,'config');await L.act(p,'modFF');
  ok((await L.st(p)).settings.mods.ff===true,'encender de nuevo');
  await L.salir(p);await L.login(p,'ventas');m=await menu();ok(m.includes('cotiz'),'ventas vuelve a entrar con FF encendido');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
