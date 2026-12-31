/* Bitácora, calendario y reportes del admin. */
module.exports={nombre:'Bitácora, calendario y reportes',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'admin');
  await L.sec(p,'bit');ok(await L.hay(p,'#bitU')&&await L.hay(p,'#bitD'),'bitácora con filtros de usuario y día');
  ok(/creó|confirmó/.test(await L.texto(p)),'bitácora con movimientos');
  await L.sec(p,'cal');await L.act(p,'calv',{v:'semana'});ok(await L.hay(p,'.cal-ev'),'calendario semanal con eventos');
  await L.act(p,'calv',{v:'dia'});ok(await L.hay(p,'.view'),'vista de día');await L.act(p,'calv',{v:'semana'});
  await L.act(p,'calw',{v:'1'});await L.act(p,'calw',{v:'-1'});await L.act(p,'calw',{v:'0'});ok(await L.hay(p,'.view'),'navega semanas');
  await L.sec(p,'reportes');const t=await L.texto(p);
  ok(/Indicadores/.test(t)&&/Retiro en ventana/.test(t)&&/Entrega en ventana/.test(t)&&/Calidad del registro/.test(t)&&!/Confirmados ≤ 1 h/.test(t),'indicadores sin «Confirmados ≤ 1 h»');
  for(const v of ['hoy','7','30','mes','rango']){await L.act(p,'rp',{v});ok((await L.st(p))&&!p.errs.length,'período '+v);}
  const p2=await L.abrir(browser,{w:390,h:844});await L.login(p2,'costa');await L.sec(p2,'cal');ok(await L.hay(p2,'.view'),'calendario del transportista en celular');
  ok(!p.errs.length&&!p2.errs.length,'sin errores JS '+p.errs.concat(p2.errs).join(' | '));
  await p.context().close();await p2.context().close();
}};
