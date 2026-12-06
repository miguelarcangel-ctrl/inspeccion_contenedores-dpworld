/* Burbuja de WhatsApp con contactos y pantalla Uso de la app (solo admin). */
module.exports={nombre:'WhatsApp y Uso de la app',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'costa');
  await L.act(p,'waOpen');ok(await L.visible(p,'#waMenu'),'abre la burbuja');
  const t=await L.texto(p);ok(/Coordinación/.test(t)&&/Gerencia/.test(t)&&/Ventas y servicios/.test(t),'contactos por área');
  await L.act(p,'waGo');await L.salir(p);
  await L.login(p,'admin');await L.sec(p,'config');
  ok(await L.hay(p,'#usoPanel'),'Uso de la app visible al admin');
  const u=await L.texto(p);ok(/de 4 MB/.test(u)&&/Qué pesa más/.test(u)&&/Adopción · últimos 30 días/.test(u)&&/Calidad del registro/.test(u),'espacio, qué pesa más, adopción y calidad');
  let s=await L.st(p);ok(s.uso&&s.uso.ing&&s.uso.ing.admin&&s.uso.ing.admin.at>0,'registra el último ingreso');
  ok(s.uso&&Object.keys(s.uso.serie).length>=1,'registra el tamaño del día');
  await L.act(p,'usoDias',{v:'7'});ok(/Adopción · últimos 7 días/.test(await L.texto(p)),'filtro 7 días');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
