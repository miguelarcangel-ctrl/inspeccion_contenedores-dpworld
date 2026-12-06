/* Tablero: cajas Alertas / En riesgo / Todo bien que filtran, cambio a lista y ?lista. */
module.exports={nombre:'Tablero con semáforo',async run({browser,ok,L}){
  for(const u of ['admin','cernac','costa']){
    const p=await L.abrir(browser);await L.login(p,u);await L.sec(p,'main');
    ok(await L.cuantos(p,'.kb-box:not(.docs)')===3,u+': 3 cajas de estado');
    const n=await p.evaluate(()=>[...document.querySelectorAll('.kb-box:not(.docs) b')].map(x=>+x.textContent));
    const tot=await L.cuantos(p,'.kb-card');
    ok(n.reduce((a,b)=>a+b,0)===tot,u+': las cajas suman las tarjetas ('+n.join('+')+' = '+tot+')');
    const i=n.findIndex(x=>x>0);
    if(i>=0){const k=['bad','warn','ok'][i];await L.act(p,'semF',{v:k});
      ok(await L.cuantos(p,'.kb-card')===n[i],u+': filtro '+k+' deja '+n[i]);
      ok(await L.hay(p,'.kb-all'),u+': botón Ver todo');
      await L.act(p,'semF',{v:''});ok(await L.cuantos(p,'.kb-card')===tot,u+': Ver todo restablece');}
    await L.act(p,'vista',{v:'lista'});ok(!(await L.hay(p,'.kb-sum')),u+': vista lista sin tablero');
    await L.act(p,'vista',{v:'tab'});ok(await L.hay(p,'.kb-sum'),u+': vuelve al tablero');
    ok(!p.errs.length,u+': sin errores JS '+p.errs.join(' | '));await p.context().close();
  }
  const p=await L.abrir(browser,{query:'?lista'});await L.login(p,'admin');await L.sec(p,'main');
  ok(!(await L.hay(p,'.kb-sum')),'?lista fuerza la vista de lista');await p.context().close();
  const q=await L.abrir(browser);await L.login(q,'admin');await L.sec(q,'emb');
  ok(await L.cuantos(q,'.kb-box')===3,'embarques también con tablero');await q.context().close();
}};
