/* L12 · Menú por perfil y pulido de celular: coordinación ≤ 8 filas, transportista ≤ 4; grupo Ayuda en todos;
   a 390 px ninguna pantalla se sale del ancho ni corta la cinta; subtítulos de una línea; ayuda con «¿Cómo funciona?». */
const MAX={coordina:8,costa:4,cernac:4,admin:9,bodega:6,ventas:4,opsff:4};
module.exports={nombre:'Menú por perfil y celular',async run({browser,ok,L}){
  for(const u of Object.keys(MAX)){
    const p=await L.abrir(browser,{w:390,h:844});await L.login(p,u);
    const secs=await p.evaluate(()=>[...document.querySelectorAll('#drawerItems [data-act="sec"]')].map(x=>x.dataset.k));
    ok(secs.length<=MAX[u],u+': '+secs.length+' filas en el menú (máximo '+MAX[u]+')');
    ok(await p.evaluate(()=>/Ayuda/.test(document.querySelector('.drawer-extra').textContent)&&!!document.getElementById('drawerNotif')&&!!document.getElementById('drawerTut')),u+': grupo Ayuda con Notificaciones y Ver tutorial');
    const mal=[];
    for(const k of secs){await L.sec(p,k);
      const r=await p.evaluate(()=>{const W=document.documentElement.clientWidth,h=document.getElementById('hdr-sub'),sub=(document.querySelector('#view .sc-sub')||{}).textContent||'';
        return {sw:document.documentElement.scrollWidth,W:W,cinta:h.scrollWidth<=h.clientWidth+1,sub:sub.length};});
      if(r.sw>r.W)mal.push(k+' se sale ('+r.sw+' px)');if(!r.cinta)mal.push(k+' corta la cinta');if(r.sub>90)mal.push(k+' subtítulo de '+r.sub+' letras');}
    ok(!mal.length,u+' a 390 px: todo cabe, cinta sin cortes y subtítulos de una línea '+mal.join(' · '));
    ok(!p.errs.length,u+': sin errores JS '+p.errs.join(' | '));await p.context().close();
  }
  // el transportista sin Configuración: el tema está en la cinta y los avisos en Ayuda
  const p=await L.abrir(browser,{w:390,h:844});await L.login(p,'costa');
  ok(await L.visible(p,'#themeBtn'),'transportista: tema en la cinta');
  await L.act(p,'notif');ok(await L.cuantos(p,'[data-act="ntSw"]')>=8,'transportista: sus interruptores en Notificaciones');await L.act(p,'close');await L.salir(p);
  // ayuda de una línea con «¿Cómo funciona?» en Nuevo booking
  await L.login(p,'cernac');await L.act(p,'new');
  ok(await p.evaluate(()=>{const d=document.querySelector('#sheet details.ayuda');return !!d&&!d.open&&/¿Cómo funciona\?/.test(d.querySelector('summary').textContent)&&d.querySelector('summary').textContent.length<90;}),'nuevo booking: una línea y «¿Cómo funciona?» cerrado');
  await p.evaluate(()=>document.querySelector('#sheet details.ayuda summary').click());ok(await p.evaluate(()=>document.querySelector('#sheet details.ayuda').open),'«¿Cómo funciona?» abre el detalle');
  await L.act(p,'close');await p.context().close();
  // la cinta del proceso cabe completa en PC
  const q=await L.abrir(browser,{w:1440,h:900});await L.login(q,'bodega');
  ok(await q.evaluate(()=>{const o=document.getElementById('flow');return o.scrollWidth<=o.clientWidth+1;}),'PC: la cinta del proceso cabe sin cortes');await q.context().close();
}};
