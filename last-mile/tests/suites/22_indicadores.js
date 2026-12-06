/* L11 · Indicadores: pestañas con un indicador por concepto y su definición, filtro Hoy / 7 / 30 días / mes / rango,
   catálogo de reportes con Excel por bloque y el reporte mensual del contrato de coordinación.
   Los totales cuadran con el detalle de contenedores. Ya no existe «Confirmados ≤ 1 h». */
const fs=require('fs');
module.exports={nombre:'Indicadores y reportería',async run({browser,ok,L}){
  const p=await L.abrir(browser,{w:1440,h:900});
  // escenario: todo lo demás queda fuera del período; dos bookings de prueba en los últimos 7 días
  await L.mod(p,`const now=Date.now();state.bookings.concat(state.hist||[]).forEach(b=>{b.pickFrom=now-400*DAY;});
    const A=state.bookings.find(x=>x.tipo!=='impo'&&x.containers.length>=2),Bi=state.bookings.find(x=>x.tipo==='impo');
    const pub=now-3*DAY;Object.assign(A,{pickFrom:now-2*DAY,pickTo:now+DAY,delFrom:now-DAY,delTo:now+2*DAY,createdAt:pub,publishedAt:pub,carga:{por:'coord',u:'coordina',mailAt:pub-30*60000},venc:{}});
    const [c,d]=A.containers;A.dchk={bkg:{at:pub},fac:{at:pub},dex:{at:pub},vgm:{at:pub}};A.containers.forEach(x=>{if(x!==c){x.status='asignado';x.tramos=[];x.t={};x.incs=[];x.bod=null;}});
    const X=now-30*HOUR;c.status='entregado';c.number='MSKU 720001-1';c.driver='José Batista';c.plate='AK1043';c.seal='S1';c.carrierId='c1';c.incs=[{at:now,m:'Fila larga en el puerto',by:'x',n:1}];
    c.proofs=[{type:'EIR retiro'},{type:'Foto puerta + sello'},{type:'EIR entrega lleno'}];
    c.t={publicado:pub,retiro:now-40*HOUR,bodega:X,transito:X+2*HOUR,entregado:X+5*HOUR};
    c.tramos=[{carrierId:'c1',driverId:'d1',driver:'José Batista',plate:'AK1043',asg:pub+10*60000,ret:now-40*HOUR,ent:now-36*HOUR},{carrierId:'c1',driverId:'d2',driver:'Luis Pinto',plate:'AK1043',asg:X+60*60000,ret:X+2*HOUR,ent:X+5*HOUR}];
    c.bod={estado:'completa',desde:X,hist:[{e:'llego',at:now-36*HOUR},{e:'completa',at:X}]};
    const bp=now-4*DAY;Object.assign(Bi,{pickFrom:now-5*DAY,pickTo:now-3*DAY,delFrom:now-2*DAY,delTo:now+5*DAY,createdAt:bp,publishedAt:bp,carga:{por:'coord',u:'coordina',mailAt:bp-2*HOUR},venc:{ret:now-3*DAY},alertas:{}});
    Bi.containers.forEach((x,i)=>{x.carrierId='c2';x.tramos=[];x.incs=[];x.bod=null;x.proofs=[];if(i===0){x.status='retiro';x.number='TGHU 720002-2';x.t={retiro:now-DAY};x.tramos=[{carrierId:'c2',ret:now-DAY}];}else{x.status='retiro';x.number='TGHU 72000'+(i+3)+'-1';x.t={retiro:Bi.pickTo-HOUR};x.tramos=[{carrierId:'c2',ret:Bi.pickTo-HOUR}];}});
    const ok1={at:bp};Bi.aduana=Object.assign(Bi.aduana||{},{bl:ok1,lev:ok1});Bi.dchk={fac:ok1};
    state.incid=[];state._r=[A.id,Bi.id,A.containers.length+Bi.containers.length,Bi.containers.length];`);
  const [aid,bid,N,nB]=(await L.st(p))._r;
  await L.login(p,'admin');await L.sec(p,'reportes');
  ok(/Indicadores/.test(await p.evaluate(()=>document.querySelector('.sc-title').textContent)),'la pantalla se llama «Indicadores»');
  ok(await p.evaluate(()=>[...document.querySelectorAll('.drawer-item')].some(x=>x.dataset.k==='reportes'&&/Indicadores/.test(x.textContent))),'en el menú: «Indicadores»');
  const tabs=await p.evaluate(()=>[...document.querySelectorAll('.ix-tabs .htab')].map(x=>x.dataset.v));
  ok(JSON.stringify(tabs)==='["res","coord","tramos","bod","plz","cal","rep"]','siete pestañas: resumen, coordinación, tramos y choferes, bodega, plazos y costo, calidad, reportes');
  ok(JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.rp-per .htab')].map(x=>x.textContent)))==='["Hoy","7 días","30 días","Este mes","Rango"]','filtro Hoy / 7 días / 30 días / Este mes / Rango');
  await L.act(p,'rp',{v:'7'});
  const tile=k=>p.evaluate(k=>{const e=document.querySelector('[data-ind="'+k+'"]');return e?{n:e.querySelector('.rpt-n').textContent,sub:e.querySelector('.rp-sub').textContent,def:(e.querySelector('.rp-def')||{}).textContent||''}:null;},k);
  ok(await p.evaluate(()=>document.getElementById('rpCnt').dataset.n)===String(N),'el período cuenta los '+N+' contenedores de prueba');
  let x=await tile('carga');ok(x&&/^1 de 2/.test(x.sub)&&/50 %/.test(x.n),'booking cargado a tiempo: 1 de 2 (30 min sí, 2 h no)');
  x=await tile('asg');ok(x&&/^1 de 2/.test(x.sub),'chofer asignado a tiempo: tramo 1 en 10 min sí, tramo 2 en 60 min no');
  x=await tile('lis');ok(x&&/^1 de 1/.test(x.sub),'listo sin salir ≤ 4 h');
x=await tile('cost');ok(x&&/^2 días/.test(x.n)&&/2 de almacenaje/.test(x.sub),'costo evitable: 2 días de almacenaje');
  x=await tile('plz');ok(x&&x.n==='1'&&/Istmo/.test(x.sub)&&!/Documentos/.test(x.sub),'plazos vencidos por responsable');
  // cada pestaña: sin errores, cada indicador con su definición, sin «Confirmados ≤ 1 h»
  for(const v of tabs){await L.act(p,'ix',{v});const sinDef=await p.evaluate(()=>[...document.querySelectorAll('[data-ind]')].filter(e=>!(e.querySelector('.rp-def')||{}).textContent).length);
    ok(!sinDef&&!/Confirmados ≤ 1 h|Confirmación ≤ 1 h/.test(await L.texto(p))&&!p.errs.length,'pestaña '+v+': cada indicador con su línea de definición');}
  await L.act(p,'ix',{v:'bod'});x=await tile('bod');ok(x&&/6 h/.test(x.n),'tiempo en bodega: 6 h desde la llegada hasta la carga completa');
  // los totales cuadran con el detalle
  await L.act(p,'ix',{v:'tramos'});
  const tot=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.rp-car tbody tr:not(.rp-tot)')].map(r=>+r.children[1].textContent);return {sum:rows.reduce((s,v)=>s+v,0),tot:+document.querySelector('[data-tot]').dataset.tot,n:+document.getElementById('rpCnt').dataset.n};});
  ok(tot.sum===tot.tot&&tot.tot===tot.n,'por transportista: la suma y el total cuadran con los contenedores del período ('+JSON.stringify(tot)+')');
  ok(/Luis Pinto/.test(await L.texto(p))&&/José Batista/.test(await L.texto(p)),'por chofer y tramo');
  // reporte mensual del contrato
  await L.act(p,'ix',{v:'coord'});let t=await L.texto(p);
  ok(/Reporte de servicio del contrato/.test(t)&&await L.cuantos(p,'.rp-contrato tbody tr')===8&&await L.cuantos(p,'.rp-mes .htab')===6,'reporte del contrato: 8 indicadores frente a la meta y 6 meses');
  ok(await p.evaluate(()=>[...document.querySelectorAll('.rp-contrato .rk')].every(e=>/\b(on|off|wait|mute)\b/.test(e.className))),'cada resultado en verde, ámbar o rojo');
  await L.act(p,'rpMes',{v:'1'});ok(!p.errs.length,'mes anterior sin errores');
  // rango de fechas
  await L.act(p,'rp',{v:'rango'});ok(await L.hay(p,'#rpDe')&&await L.hay(p,'#rpA'),'rango con desde y hasta');
  const d=new Date(Date.now()-5*L.HOUR-3*L.DAY).toISOString().slice(0,10);
  await p.fill('#rpDe',d);await p.dispatchEvent('#rpDe','change');await p.waitForTimeout(200);
  ok(await p.evaluate(()=>document.getElementById('rpCnt').dataset.n)===String(N-nB),'el rango deja fuera el booking que empezó antes');
  // catálogo de reportes y Excel por bloque (en pruebas se descarga CSV)
  await L.act(p,'rp',{v:'7'});await L.act(p,'ix',{v:'rep'});t=await L.texto(p);
  ok(['Servicio de coordinación','Tramos y choferes','Bodega','Plazos y costos','Documentos','Detalle de contenedores'].every(n=>t.indexOf(n)>=0),'catálogo con los seis bloques');
  const baja=async k=>{const [dl]=await Promise.all([p.waitForEvent('download'),L.act(p,'xlsx',{k})]);return fs.readFileSync(await dl.path(),'utf8').replace(/^﻿/,'').split('\r\n');};
  let lin=await baja('det');ok(lin.length===N+1&&/Booking;?/.test(lin[0].replace(/"/g,'')),'detalle de contenedores: una fila por contenedor ('+(lin.length-1)+')');
  lin=await baja('coord');ok(/Reporte de servicio del contrato/.test(lin[0]),'Excel del servicio de coordinación');
  lin=await baja('doc');ok(lin.length===3,'Excel de documentos: un booking por fila');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await L.salir(p);
  await L.login(p,'coordina');ok(await p.evaluate(()=>[...document.querySelectorAll('.drawer-item')].some(x=>x.dataset.k==='reportes')),'coordinación también ve Indicadores');
  await L.salir(p);await L.login(p,'costa');ok(!(await p.evaluate(()=>[...document.querySelectorAll('.drawer-item')].some(x=>x.dataset.k==='reportes'))),'el transportista no');
  await p.context().close();
}};
