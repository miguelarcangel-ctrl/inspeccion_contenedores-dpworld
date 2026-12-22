/* Cambiar mi contraseña: desde el menú, cualquier usuario con contraseña cambia la suya pidiendo la actual;
   chofer y personal de bodega (entran con cédula) no tienen la opción. */
module.exports={nombre:'Cambiar mi contraseña',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  const co=(await L.st(p)).users.find(x=>x.role==='coord').u;
  await L.salir(p);await L.login(p,co);
  ok(await L.visible(p,'#drawerClave')||await p.evaluate(()=>!document.getElementById('drawerClave').hidden),'coordinación ve «Cambiar mi contraseña» en el menú');
  const enviar=async(a,n,r)=>{await L.act(p,'clave');await p.fill('#ck-a',a);await p.fill('#ck-n',n);await p.fill('#ck-r',r);await p.click('#sheet [data-act="claveSave"]');await p.waitForTimeout(200);
    return p.evaluate(()=>{const e=document.getElementById('ck-err');return e?e.textContent:'';});};
  ok(/no es correcta/.test(await enviar('mala','nueva123','nueva123')),'pide la contraseña actual correcta');await L.act(p,'close');
  ok(/al menos 6/.test(await enviar('demo','abc','abc')),'la nueva debe tener al menos 6 caracteres');await L.act(p,'close');
  ok(/no coinciden/.test(await enviar('demo','nueva123','nueva124')),'las dos nuevas deben coincidir');await L.act(p,'close');
  ok((await enviar('demo','nueva123','nueva123'))===''&&await p.evaluate(()=>document.getElementById('ov').hidden),'con datos correctos se guarda y cierra');
  const s=await L.st(p);ok(s.users.find(x=>x.u===co).pass==='nueva123'&&s.log.some(l=>/cambió su contraseña/.test(l.t)),'la contraseña queda cambiada y en la bitácora');
  await L.salir(p);await L.login(p,co,'demo');ok(await L.visible(p,'#lg-err'),'la contraseña anterior ya no entra');
  await L.login(p,co,'nueva123');ok(!(await L.visible(p,'#lg-err'))&&!(await L.visible(p,'#lg-pass')),'entra con la nueva contraseña');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
