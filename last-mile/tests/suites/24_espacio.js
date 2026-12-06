/* L13 · Espacio: formato compacto (ids en lugar de copias, sin vacíos, fechas enteras), presupuesto por contenedor
   medido con 100 contenedores de referencia, y archivo mensual comprimido del histórico al pasar de 1 MB. */
const PRESUPUESTO=1000;  // bytes guardados por contenedor terminado, con su parte del booking (exportación, dos tramos, bodega y 3 pruebas)
module.exports={nombre:'Espacio y archivo del histórico',async run({browser,ok,L}){
  const p=await L.abrir(browser,{w:1440,h:900});
  const raw=()=>p.evaluate(K=>localStorage.getItem(K).length,L.KEY);
  const S0=await raw();
  // 100 contenedores de referencia: 25 exportaciones de 4, terminadas, con chofer y camión de la flota en cada tramo
  await L.mod(p,`const F=state.flota,ch=F.choferes.filter(x=>x.carrierId==='c1'),tr=F.camiones.filter(x=>x.carrierId==='c1'),now=Date.now(),b0=state.bookings.find(x=>x.tipo!=='impo');
    for(let i=0;i<25;i++){const pf=now-3*DAY+i*60000,b=JSON.parse(JSON.stringify(b0));b.id='ref'+i;b.ref='REF '+(1000+i);b.pickFrom=pf;b.pickTo=pf+DAY;b.delFrom=pf+DAY;b.delTo=pf+2*DAY;b.qty=4;b.alertas={};b.venc={};b.hidden=[];b.declines=[];
      b.containers=[0,1,2,3].map(k=>{const c1=ch[k%ch.length],c2=ch[(k+1)%ch.length],t1=tr[k%tr.length],t2=tr[(k+1)%tr.length],T=pf+k*1000.37;
        return {id:'ref'+i+'k'+k,seq:k+1,status:'entregado',carrierId:'c1',confId:null,number:'MSKU '+(700000+i*10+k)+'-1',driverId:c2.id,truckId:t2.id,driver:c2.n,plate:t2.placa,seal:'S'+(9000+k),loaded:null,ramp:null,rampa:null,
          proofs:[{type:'EIR retiro',name:'EIR_retiro_MSKU'+(700000+i*10+k)+'1.pdf',by:'transportista'},{type:'Foto puerta + sello',name:'Foto_puerta_sello_MSKU'+(700000+i*10+k)+'1.pdf',by:'bodega'},{type:'EIR entrega lleno',name:'EIR_entrega_lleno_MSKU'+(700000+i*10+k)+'1.pdf',by:'transportista'}],
          t:{publicado:T,asignado:T+HOUR,retiro:T+3*HOUR,bodega:T+8*HOUR,transito:T+10*HOUR,entregado:T+12*HOUR},
          tramos:[{carrierId:'c1',driverId:c1.id,truckId:t1.id,driver:c1.n,plate:t1.placa,asg:T+HOUR,by:'coordina',ret:T+3*HOUR,ent:T+5*HOUR},{carrierId:'c1',driverId:c2.id,truckId:t2.id,driver:c2.n,plate:t2.placa,asg:T+8.5*HOUR,by:'coordina',ret:T+10*HOUR,ent:T+12*HOUR}],
          bod:{estado:'completa',desde:T+8*HOUR,motivo:'',hist:[{e:'llego',at:T+5*HOUR,u:'bp1'},{e:'cargando',at:T+6*HOUR,u:'bp1'},{e:'completa',at:T+8*HOUR,u:'bp1'}]}};});
      state.bookings.push(b);}`);
  await L.login(p,'admin');await L.salir(p);
  const S1=await raw(),por=(S1-S0)/100;
  ok(por<=PRESUPUESTO,'presupuesto: '+Math.round(por)+' bytes por contenedor terminado (máximo '+PRESUPUESTO+')');
  // formato: sin vacíos, fechas enteras, ids en lugar de copias; al leer vuelve completo
  const f=await p.evaluate(K=>{const s=JSON.parse(localStorage.getItem(K)).state,b=s.bookings.find(x=>x.id==='ref0'),c=b.containers[0];let vac=0,frac=0;
    const walk=o=>{if(o&&typeof o==='object')Object.keys(o).forEach(k=>{const v=o[k];if(v===null||v==='')vac++;if(typeof v==='number'&&v%1&&v>1e11)frac++;walk(v);});};s.bookings.concat(s.hist).forEach(x=>x.containers.forEach(walk));
    return {vac:vac,frac:frac,copia:!!(c.driver||c.plate||c.tramos[0].driver||c.tramos[1].plate),ids:!!(c.tramos[0].driverId&&c.tramos[0].truckId),pr:c.proofs.every(x=>typeof x==='string')};},L.KEY);
  ok(!f.vac&&!f.frac,'sin vacíos y con fechas enteras en contenedores ('+f.vac+' vacíos, '+f.frac+' fechas con decimales)');
  ok(!f.copia&&f.ids,'chofer y camión guardados solo por id de la flota');
  ok(f.pr,'pruebas con nombre y responsable por defecto guardadas solo con su tipo');
  const s=await L.st(p),c=s.bookings.find(x=>x.id==='ref0').containers[0];
  ok(c.driver&&c.plate&&c.tramos[0].driver&&c.tramos[1].plate&&c.proofs[0].name==='EIR_retiro_MSKU7000001.pdf'&&c.proofs[0].by==='transportista'&&c.loaded===undefined,'al leer, el contenedor vuelve completo (chofer, placa y pruebas)');
  await L.login(p,'admin');await L.act(p,'detail',{id:'ref0'});ok(new RegExp(c.tramos[0].driver).test(await L.texto(p)),'el detalle muestra el nombre del chofer');await L.act(p,'close');
  await L.sec(p,'config');let t=await L.texto(p);ok(/Formato compacto/.test(t)&&/ahorra/.test(t),'Uso de la app muestra el ahorro del formato compacto');
  ok(/Todavía no hay meses archivados/.test(t),'sin archivo mientras los datos están bajo 1 MB');
  await L.salir(p);
  // archivo mensual: el histórico pasa de 1 MB → los meses cerrados se archivan comprimidos y salen de los datos
  await L.mod(p,`const h=state.hist.slice(),d=new Date(Date.now()-5*HOUR),m0=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-2,10)+5*HOUR;let n=0;
    while(JSON.stringify(state).length<1250000){h.forEach(b=>{const x=JSON.parse(JSON.stringify(b));x.id='ar'+(n++);x.pickFrom=m0+(n%15)*DAY;x.pickTo=x.pickFrom+DAY;state.hist.push(x);});}
    const cur=JSON.parse(JSON.stringify(h[0]));cur.id='hoy1';cur.pickFrom=Date.now()-HOUR;state.hist.push(cur);state._n=state.hist.filter(b=>b.id.indexOf('ar')===0).reduce((s,b)=>s+b.containers.length,0);`);
  await p.waitForTimeout(2500);
  const A=await p.evaluate(K=>{const s=JSON.parse(localStorage.getItem(K)).state;return {len:localStorage.getItem(K).length,arch:s.arch||{},ar:s.hist.filter(b=>b.id.indexOf('ar')===0).length,hoy:s.hist.some(b=>b.id==='hoy1'),n:s._n};},L.KEY);
  const ms=Object.keys(A.arch);
  ok(ms.length>=1&&A.ar===0,'los meses cerrados salen de los datos ('+ms.join(', ')+')');
  ok(A.len<1048576,'los datos quedan bajo 1 MB ('+Math.round(A.len/1024)+' KB)');
  ok(A.hoy,'el histórico del mes en curso se queda');
  const kb=ms.reduce((s,m)=>s+A.arch[m].kb,0),sin=ms.reduce((s,m)=>s+A.arch[m].sin,0);
  ok(kb*4<sin,'comprimido: '+kb+' KB frente a '+sin+' KB sin comprimir');
  ok(ms.reduce((s,m)=>s+A.arch[m].c,0)>=A.n,'el índice cuenta los '+A.n+' contenedores archivados');
  await L.login(p,'admin');await L.sec(p,'config');ok(await L.hay(p,'#usoArchT'),'Uso de la app lista los meses archivados');
  // Indicadores vuelve a leer el archivo cuando el período lo incluye
  await L.sec(p,'reportes');await L.act(p,'rp',{v:'rango'});
  const d0=new Date(Date.now()-5*L.HOUR-80*L.DAY).toISOString().slice(0,10);await p.fill('#rpDe',d0);await p.dispatchEvent('#rpDe','change');await p.waitForTimeout(1200);
  const r=await p.evaluate(()=>({n:+document.getElementById('rpCnt').dataset.n,nota:(document.getElementById('rpArch')||{}).textContent||''}));
  ok(r.n>=A.n&&/Incluye/.test(r.nota),'Indicadores incluye el histórico archivado ('+r.n+' contenedores · '+r.nota+')');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));await p.context().close();
}};
