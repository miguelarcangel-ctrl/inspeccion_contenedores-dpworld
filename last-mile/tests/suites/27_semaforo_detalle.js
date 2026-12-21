/* Semáforo sin falsas alarmas y detalle del booking con un solo estado por contenedor.
   Un lleno sin chofer (p. ej. faltan sellos) o posiciones sin cubrir (p. ej. booking en hold) son pendientes normales:
   la tarjeta sigue en verde con el pendiente escrito y pasa a ámbar solo cuando el plazo que manda está cerca.
   El detalle muestra cada contenedor una sola vez; la corrección de estado del admin va plegada. */
module.exports={nombre:'Semáforo y detalle del booking',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  // cuatro bookings de prueba: lleno sin chofer y sin cubrir, cada uno con el plazo lejos y cerca
  await L.mod(p,`const base=state.bookings.find(x=>x.tipo!=='impo'),now=Date.now();
    const docs={bkg:{at:now,by:'cliente'},fac:{at:now,by:'cliente'},dex:{at:now,by:'cliente'},vgm:{at:now,by:'cliente'}};
    const mk=(id,ref,o,cs)=>Object.assign(JSON.parse(JSON.stringify(base)),{id:id,ref:ref,qty:2,pickFrom:now-5*DAY,delFrom:now-5*DAY,publishedAt:now-HOUR,createdAt:now-HOUR,slaMin:10*24*60,mode:'abierto',directTo:null,dchk:docs,alertas:{},venc:{},carga:null,containers:cs},o);
    const lleno=(id,n)=>({id:id,seq:n,status:'bodega',carrierId:'c1',number:'TSTU000000'+n,driver:'',plate:'AB'+n,seal:'',loaded:null,proofs:[],t:{publicado:now-3*DAY,asignado:now-3*DAY,retiro:now-2*DAY,bodega:now-HOUR},tramos:[{carrierId:'c1',plate:'AB'+n,ret:now-2*DAY,ent:now-DAY}],bod:{estado:'completa',desde:now-HOUR,hist:[{e:'completa',at:now-HOUR}]}});
    const asg=(id,n)=>({id:id,seq:n,status:'asignado',carrierId:'c1',number:'',driver:'',plate:'',seal:'',loaded:null,proofs:[],t:{publicado:now-HOUR,asignado:now-HOUR}});
    const pub=(id,n)=>({id:id,seq:n,status:'publicado',carrierId:null,number:'',driver:'',plate:'',seal:'',loaded:null,proofs:[],t:{publicado:now-HOUR}});
    state.bookings=[mk('sA','LLENO-LEJOS',{pickTo:now+3*DAY,delTo:now+3*DAY},[lleno('a1',1),lleno('a2',2)]),
      mk('sB','LLENO-CERCA',{pickTo:now+3*DAY,delTo:now+4*HOUR},[lleno('b1',1),lleno('b2',2)]),
      mk('sC','HOLD-LEJOS',{pickTo:now+3*DAY,delTo:now+6*DAY},[pub('c1',1),pub('c2',2)]),
      mk('sD','HOLD-CERCA',{pickTo:now+3*HOUR,delTo:now+6*DAY},[pub('d1',1),pub('d2',2)]),
      mk('sE','SIN-DOCS',{pickTo:now+3*DAY,delTo:now+3*DAY,dchk:{}},[lleno('e1',1),lleno('e2',2)]),
      mk('sF','CITA-LEJOS',{pickFrom:now+2*HOUR,pickTo:now+3*DAY,delTo:now+6*DAY},[asg('f1',1),asg('f2',2)]),
      mk('sG','CITA-CERCA',{pickFrom:now+HOUR,pickTo:now+3*HOUR,delTo:now+6*DAY},[asg('g1',1),asg('g2',2)]),
      mk('sH','EN-BODEGA',{pickTo:now+3*DAY,delTo:now+3*DAY},[Object.assign(lleno('h1',1),{status:'retiro',bod:{estado:'cargando',desde:now-HOUR,hist:[]}})])];state.hist=[];state.confs=[];state.settings.auto=Object.assign(state.settings.auto||{},{margenDatos:1});`);
  await L.sec(p,'main');
  const card=id=>p.evaluate(id=>{const x=document.querySelector('.kb-card[data-id="'+id+'"]');return x?{c:x.className,t:x.textContent}:null;},id);
  let x=await card('sA');ok(x&&/\bok\b/.test(x.c)&&/Listo · asignar chofer/.test(x.t),'lleno sin chofer con la entrega lejos: verde y dice «Listo · asignar chofer»');
  x=await card('sB');ok(x&&/\bwarn\b/.test(x.c)&&/Listo · asignar chofer/.test(x.t),'lleno sin chofer con la entrega a menos de 6 h: ámbar');
  x=await card('sC');ok(x&&/\bok\b/.test(x.c)&&/Sin cubrir · 2/.test(x.t),'posiciones sin cubrir con el retiro lejos: verde y dice «Sin cubrir · 2»');
  x=await card('sD');ok(x&&/\bwarn\b/.test(x.c)&&/Sin cubrir · 2/.test(x.t),'posiciones sin cubrir con el retiro a menos de 6 h: ámbar');
  x=await card('sE');ok(x&&/\bok\b/.test(x.c)&&!/[Dd]ocumentos/.test(x.t),'faltan documentos con el plazo vencido: el semáforo no cambia por subir archivos');
  x=await card('sF');ok(x&&/\bok\b/.test(x.c)&&/Sin cita de retiro/.test(x.t),'sin cita de retiro con la ventana de retiro lejos: verde con el pendiente escrito');
  x=await card('sG');ok(x&&/\bwarn\b/.test(x.c),'sin cita de retiro con el retiro a menos de 6 h: ámbar');
  // detalle: una sola tabla, un estado por contenedor
  await L.act(p,'detail',{id:'sA'});
  const d=await p.evaluate(()=>{const s=document.getElementById('sheet');return {tablas:s.querySelectorAll('table.t').length,filas:s.querySelectorAll('table.t tbody tr').length,
    fix:s.querySelectorAll('details.fix select[data-act="fix"]').length,fixAbierto:[...s.querySelectorAll('details.fix')].some(x=>x.open),txt:s.textContent+' '+[...s.querySelectorAll('input.cn-num')].map(x=>x.value).join(' ')};});
  ok(d.tablas===1&&d.filas===2,'el detalle tiene una sola tabla con una fila por contenedor');
  ok(d.fix===2&&!d.fixAbierto,'la corrección de estado del admin va plegada en «Corregir estado»');
  ok((d.txt.match(/TSTU0000001/g)||[]).length===1,'cada contenedor aparece una sola vez');
  ok(/Contenedores · tramos y bodega/.test(d.txt)&&/Listo · asignar chofer/.test(d.txt)&&/Transportista/.test(d.txt)&&/Sello/.test(d.txt),'la tabla junta dónde está, tramos, transportista, sello y pruebas');
  await L.act(p,'close');await L.act(p,'detail',{id:'sH'});
  ok(await p.evaluate(()=>{const tr=document.querySelector('#sheet table.t tbody tr');if(!tr)return false;const td=tr.children[2],sel=td.querySelector('select[id^="be-"]');
    return sel&&sel.value==='cargando'&&td.querySelector('[data-act="bodEst"]')&&document.querySelectorAll('#sheet select[id^="be-"]').length===1;}),'el estado en bodega se edita en la misma columna Estado, no en una columna aparte');
  // número del contenedor: se escribe en la tabla, se valida y no se repite
  // número, tara y sello se ven como texto; el lápiz abre la edición y el disquete guarda
  ok(await p.evaluate(()=>!document.querySelector('#sheet input.cn-num')&&document.querySelectorAll('#sheet [data-act="cnEdit"]').length===1),'sin editar, el número se ve como texto con un lápiz para editar');
  const setNum=async(i,v)=>{if(!await L.hay(p,'#sheet input.cn-num'))await p.click('#sheet [data-act="cnEdit"]');await p.fill('#sheet input.cn-num',v);await p.click('#sheet [data-act="cnSave"]');};
  const numDe=async()=>{await p.waitForTimeout(150);return (await L.st(p)).bookings.find(b=>b.id==='sH').containers.find(c=>c.id==='h1').number;};
  await setNum(0,'abc');ok(await numDe()==='TSTU0000001','un número mal escrito no se guarda');
  await setNum(0,'TSTU0000002');ok(await numDe()==='TSTU0000001','un número que ya usa otro contenedor abierto no se guarda');
  await setNum(0,'mrku 642135-6');ok(await numDe()==='MRKU6421356','el número se guarda en mayúsculas y sin espacios ni guiones');
  ok(await p.evaluate(()=>!document.querySelector('#sheet input.cn-num')),'al guardar con el disquete, la fila vuelve a quedar como texto');
  ok((await L.st(p)).log.some(l=>/registró número/.test(l.t)),'el cambio de número queda en la bitácora');
  await L.act(p,'close');await L.act(p,'detail',{id:'sC'});
  ok(/Sin transportista/.test(await p.evaluate(()=>document.getElementById('sheet').textContent))&&await p.evaluate(()=>document.querySelectorAll('#sheet select[data-act="reassign"]').length===2),'sin cubrir: dice «Sin transportista» y deja elegir transportista');
  // el cliente no ve la corrección ni los transportistas
  await L.act(p,'close');await L.salir(p);await L.login(p,'cernac');await L.act(p,'detail',{id:'sC'});
  ok(await p.evaluate(()=>{const s=document.getElementById('sheet');return !s.querySelector('details.fix')&&!s.querySelector('select[data-act="reassign"]')&&/Programando/.test(s.textContent);}),'cliente: ve «Programando», sin corregir estado ni transportistas');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
