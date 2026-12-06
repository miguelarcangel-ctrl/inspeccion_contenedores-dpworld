/* Cada perfil entra, recorre todas sus secciones del menú sin errores y sale. */
const PERFILES={cernac:['main','cotiz','emb','cal'],costa:['main','cal','flota'],bodega:['main','cal','rampas','emb','bit','config'],
  admin:['vivo','main','cotiz','emb','reportes','cal','rampas','bit','config'],coordina:['vivo','main','flota','cal','reportes','bit','config'],ventas:['cotiz','emb'],opsff:['emb','cotiz','bit']};
module.exports={nombre:'Recorrido por perfil',async run({browser,ok,L}){
  for(const u of Object.keys(PERFILES)){
    for(const [w,h] of [[1440,900],[390,844]]){
      const p=await L.abrir(browser,{w,h});await L.login(p,u);
      const secs=await p.evaluate(()=>[...new Set([...document.querySelectorAll('[data-act="sec"]')].map(x=>x.dataset.k))]);
      ok(JSON.stringify(secs.slice().sort())===JSON.stringify(PERFILES[u].slice().sort()),u+' '+w+': menú '+secs.join(','));
      ok((await p.evaluate(()=>document.getElementById('hdr-role').textContent.trim())).length>2,u+' '+w+': rol en la cinta');
      for(const k of secs){await L.sec(p,k);ok(await L.hay(p,'.view'),u+' '+w+': sección '+k+' pinta');}
      ok(!p.errs.length,u+' '+w+': sin errores JS '+p.errs.join(' | '));
      await L.salir(p);ok(await L.visible(p,'#lg-user'),u+' '+w+': salir vuelve al login');
      await p.context().close();
    }
  }
  const p=await L.abrir(browser);await L.login(p,'admin','mala');
  ok(/incorrectos/.test(await L.texto(p)),'contraseña mala: mensaje de error');await p.context().close();
}};
