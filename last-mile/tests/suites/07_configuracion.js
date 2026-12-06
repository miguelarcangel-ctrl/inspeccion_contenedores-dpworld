/* Configuración del admin: crear usuario, entrar con él, darlo de baja (bloquea), no dejar sin admin; los demás no administran. */
module.exports={nombre:'Configuración y usuarios',async run({browser,ok,L}){
  const p=await L.abrir(browser);await L.login(p,'admin');await L.sec(p,'config');
  ok(await L.cuantos(p,'[data-act="cfgTab"]')===3,'pestañas Clientes, Transportistas y Usuarios');
  await L.act(p,'cfgTab',{v:'usuarios'});await L.act(p,'cfgEdit',{k:'usuarios'});
  await p.fill('#cf-u','despacho2');await p.fill('#cf-n','Despacho Dos');await p.selectOption('#cf-role','transportista');
  await p.waitForTimeout(100);await p.fill('#cf-pass','clave1');await L.act(p,'cfgSave',{k:'usuarios'});
  let s=await L.st(p);const u=s.users.find(x=>x.u==='despacho2');ok(!!u&&u.role==='transportista'&&!!u.carrier,'usuario transportista creado con empresa');
  ok(s.log.some(l=>/despacho2/.test(l.t)),'alta en la bitácora');
  await L.salir(p);await L.login(p,'despacho2','clave1');ok(await L.hay(p,'.view')&&!(await L.visible(p,'#lg-user')),'entra con el usuario nuevo');
  await L.salir(p);await L.login(p,'admin');await L.sec(p,'config');await L.act(p,'cfgTab',{v:'usuarios'});
  await L.act(p,'cfgToggle',{k:'usuarios',id:'despacho2'});
  s=await L.st(p);ok(s.users.find(x=>x.u==='despacho2').active===false,'dado de baja');
  await L.salir(p);await L.login(p,'despacho2','clave1');ok(/dado de baja/.test(await L.texto(p)),'la baja bloquea el ingreso');
  await L.login(p,'admin');await L.sec(p,'config');await L.act(p,'cfgTab',{v:'usuarios'});
  await L.act(p,'cfgToggle',{k:'usuarios',id:'admin'});s=await L.st(p);
  ok(s.users.find(x=>x.u==='admin').active!==false,'no deja quedar sin admin activo');
  ok(/Contactos de WhatsApp/.test(await L.texto(p))&&/Uso de la app/.test(await L.texto(p)),'admin ve WhatsApp y Uso de la app');
  await L.salir(p);await L.login(p,'costa');await L.sec(p,'config');
  ok(!(await L.hay(p,'[data-act="cfgTab"]'))&&!(await L.hay(p,'#usoPanel')),'transportista no administra');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
