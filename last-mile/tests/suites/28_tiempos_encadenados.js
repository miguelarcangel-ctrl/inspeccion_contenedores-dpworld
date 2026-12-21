/* Tiempos encadenados en exportación. El cliente o la naviera dan el corte documental (fin del retiro de vacío y del sello)
   y el corte físico (fin de la entrega del lleno). La carga en bodega la calculamos entre ambos: 24 h antes del corte físico
   (configurable, nunca menos de 12 h) y, si los cortes están más juntos, a mitad de camino; nunca antes del corte documental. */
module.exports={nombre:'Tiempos encadenados',async run({ok,L}){
  const browser=await L.pw.chromium.launch();
  const p=await L.abrir(browser,{w:1280,h:900});await L.login(p,'admin');
  const T0=Math.ceil(Date.now()/3600e3)*3600e3,H=3600e3,D=864e5;
  const prep=(margen,pt,dt)=>L.mod(p,`const base=state.bookings.find(x=>x.tipo!=='impo'),now=ARG.t;
    const b=Object.assign(JSON.parse(JSON.stringify(base)),{id:'tI',ref:'TIEMPOS',qty:1,pickFrom:now-DAY,pickTo:now+ARG.pt,delFrom:now,delTo:now+ARG.dt,publishedAt:now-HOUR,slaMin:99999,mode:'directo',directTo:'c1',alertas:{},venc:{},dchk:{},
      containers:[{id:'t1',seq:1,status:'asignado',carrierId:'c1',number:'',driver:'',plate:'',seal:'',loaded:null,proofs:[],t:{publicado:now-HOUR,asignado:now-HOUR}}]});
    state.bookings=[b];state.settings.auto=state.settings.auto||{};if(ARG.m===null)delete state.settings.auto.margenCarga;else state.settings.auto.margenCarga=ARG.m;`,{t:T0,m:margen,pt:pt,dt:dt});
  const f=t=>p.evaluate(t=>new Date(t).toLocaleString('es-PA',{timeZone:'America/Panama',weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}).replace(/,/g,'').replace(/\./g,''),t);
  const plazos=async()=>{await L.act(p,'detail',{id:'tI'});const r=await p.evaluate(()=>[...document.querySelectorAll('#sheet .plz-i')].map(x=>x.textContent));await L.act(p,'close');return r;};
  const fila=(rs,re)=>rs.find(x=>re.test(x))||'';
  // corte documental en 2 días, corte físico en 5
  await prep(null,2*D,5*D);let rs=await plazos();
  ok(fila(rs,/Retiro de vacío/).includes(await f(T0+2*D))&&/corte documental/.test(fila(rs,/Retiro de vacío/)),'el retiro de vacío vence en el corte documental');
  ok(fila(rs,/Documentos/).includes(await f(T0+2*D)),'los documentos y el sello vencen en el corte documental');
  ok(fila(rs,/Carga en bodega/).includes(await f(T0+4*D)),'la carga vence 24 h antes del corte físico');
  ok(fila(rs,/Entrega lleno/).includes(await f(T0+5*D))&&/corte físico/.test(fila(rs,/Entrega lleno/)),'la entrega del lleno vence en el corte físico');
  await prep(4,2*D,5*D);rs=await plazos();
  ok(fila(rs,/Carga en bodega/).includes(await f(T0+5*D-12*H)),'aunque se configure menos, la carga vence como mínimo 12 h antes del corte físico');
  await prep(36,2*D,5*D);rs=await plazos();
  ok(fila(rs,/Carga en bodega/).includes(await f(T0+5*D-36*H)),'el margen de carga se puede ampliar en Configuración');
  // cortes a 10 h uno del otro: la carga queda a mitad de camino, nunca antes del corte documental
  await prep(null,2*D,2*D+10*H);rs=await plazos();
  ok(fila(rs,/Carga en bodega/).includes(await f(T0+2*D+5*H)),'con los cortes muy juntos, la carga vence entre el corte documental y el físico');
  // corte documental aparte (p. ej. pases hasta el 24, documentación hasta el 28): documentos, datos y carga se miden desde él
  await L.mod(p,`const b=state.bookings[0];b.pickTo=ARG.t+2*DAY;b.docTo=ARG.t+3*DAY;b.delTo=ARG.t+5*DAY;delete state.settings.auto.margenCarga;`,{t:T0});rs=await plazos();
  ok(fila(rs,/Retiro de vacío/).includes(await f(T0+2*D))&&/pases/.test(fila(rs,/Retiro de vacío/)),'con corte documental aparte, el retiro de vacío vence al fin de los pases');
  ok(fila(rs,/Documentos/).includes(await f(T0+3*D)),'los documentos vencen en el corte documental dado aparte');
  ok(fila(rs,/Contenedor, tara y sello/).includes(await f(T0+3*D-12*H)),'contenedor, tara y sello hacen falta 12 h antes del corte documental dado aparte');
  ok(fila(rs,/Carga en bodega/).includes(await f(T0+4*D)),'la carga sigue venciendo 24 h antes del corte físico');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
