/* Notificaciones por perfil: cada perfil ve solo sus avisos; apagar y encender se guarda por usuario. */
const N={cernac:8,costa:8,bodega:3,admin:5,coordina:6};
module.exports={nombre:'Notificaciones por perfil',async run({browser,ok,L}){
  for(const u of Object.keys(N)){
    const p=await L.abrir(browser);await L.login(p,u);await L.sec(p,'config');
    const n=await L.cuantos(p,'[data-act="ntSw"]');ok(n>=N[u],u+': '+n+' interruptores (mínimo '+N[u]+')');
    const k=await p.evaluate(()=>document.querySelector('[data-act="ntSw"]').dataset.k);
    await L.act(p,'ntSw',{k});let s=await L.st(p);ok(s.users.find(x=>x.u===u).notif[k]===true,u+': apagar '+k+' se guarda');
    await L.act(p,'ntSw',{k});s=await L.st(p);ok(!(s.users.find(x=>x.u===u).notif||{})[k],u+': encender lo restablece');
    await L.act(p,'ntAll',{v:'0'});s=await L.st(p);ok(Object.keys(s.users.find(x=>x.u===u).notif).length===n,u+': apagar todos');
    await L.act(p,'ntAll',{v:'1'});s=await L.st(p);ok(Object.keys(s.users.find(x=>x.u===u).notif).length===0,u+': encender todos');
    ok(!p.errs.length,u+': sin errores JS '+p.errs.join(' | '));await p.context().close();
  }
  const p=await L.abrir(browser);await L.login(p,'costa');await L.sec(p,'config');
  ok(/Plazos de tus contenedores/.test(await L.texto(p)),'transportista: aviso de plazos');
  ok(!/Cotización aceptada/.test(await L.texto(p)),'transportista no ve avisos de FF');await p.context().close();
}};
