/* Dos equipos con el mismo booking (espacio dp_bridge_test, necesita red): uno queda sin conexión (como un teléfono dormido),
   el otro adjunta un documento; el primero marca otro documento recibido y al volver no pisa el adjunto: se mezclan los dos. */
const SRV={url:'https://nfqunrphpkopfodmcwar.supabase.co',anon:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5mcXVucnBocGtvcGZvZG1jd2FyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5NzI1NjgsImV4cCI6MjA5MjU0ODU2OH0.KdiHB3Vh8uHzVxBaQvmXDBhZRsyWf-4K095Znvrb_jg',key:'dp_bridge_test'};
const CACHE='dpw-lastmile-srv-'+SRV.key;
module.exports={nombre:'Equipos sin pisarse',async run({ok,L}){
  const prox=process.env.HTTPS_PROXY||process.env.https_proxy;
  const browser=await L.pw.chromium.launch(prox?{proxy:{server:prox}}:{});
  const ctxs=[];
  const tel=async()=>{const ctx=await browser.newContext({viewport:{width:1280,height:900},ignoreHTTPSErrors:true});ctxs.push(ctx);
    await ctx.addInitScript(c=>{window.DPB_SERVIDOR=c;},SRV);
    const p=await ctx.newPage();p.ctx=ctx;p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(L.BASE);await p.evaluate(()=>{localStorage.clear();localStorage.setItem('dpw_tema','light');});await p.goto(L.BASE);await p.waitForTimeout(1500);return p;};
  const est=p=>p.evaluate(K=>{const r=JSON.parse(localStorage.getItem(K)||'null');return r&&r.state?window.DPB_formato.unpack(r.state):null;},CACHE);
  const ses=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('dpw-lastmile-ses')||'null'));
  const hasta=async(fn,ms=12000)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await fn())return Date.now()-t0;await new Promise(r=>setTimeout(r,400));}return -1;};
  const rpc=(p,f,a)=>p.evaluate(async([S,f,a])=>{const r=await fetch(S.url+'/rest/v1/rpc/'+f,{method:'POST',headers:{apikey:S.anon,Authorization:'Bearer '+S.anon,'Content-Type':'application/json'},body:JSON.stringify(a)});return {st:r.status,j:await r.json().catch(()=>null)};},[SRV,f,a]);
  const entrar=async(p,u)=>{await p.fill('#lg-user',u);await p.fill('#lg-pass','demo');await p.press('#lg-pass','Enter');return hasta(()=>p.evaluate(K=>{const r=JSON.parse(localStorage.getItem(K)||'null');return !!(r&&r.ui&&r.ui.auth);},CACHE),15000);};
  const A=await tel();
  ok(await hasta(async()=>{const r=await rpc(A,'lm_bodega_publica',{p_key:SRV.key});return r.st===200&&r.j.length>0;},30000)>=0,'el espacio de pruebas está listo');
  ok(await entrar(A,'admin')>=0,'equipo A (admin) entra');
  const B=await tel();ok(await entrar(B,'coordina')>=0,'equipo B (coordinación) entra');
  const s=await est(A);
  const b=s.bookings.find(x=>x.tipo!=='impo'&&!x.cancelado&&!(x.dchk||{}).fac);
  ok(!!b,'hay un booking de exportación con la factura por recibir');
  if(b){
    // A se queda sin conexión (teléfono dormido)
    await A.ctx.setOffline(true);
    // B adjunta un documento al booking por el servidor
    const sb=(await est(B)).bookings.find(x=>x.id===b.id),d=Object.assign({},sb);delete d.containers;d.docs=(d.docs||[]).concat('adjunto_de_B.pdf');
    let r=await rpc(B,'lm_guardar',{p_token:(await ses(B)).tok,p_key:SRV.key,p_cambios:{bookings:[{id:b.id,data:d}]}});
    ok(r.st===200&&r.j.ok,'B adjunta un documento mientras A está sin conexión');
    // A, con su copia vieja, marca la factura recibida
    await L.act(A,'detail',{id:b.id});await L.act(A,'docOk',{id:b.id,k:'fac'});await A.waitForTimeout(800);
    const sa=await est(A),ba=sa.bookings.find(x=>x.id===b.id);
    ok(!!(ba.dchk||{}).fac&&(ba.docs||[]).indexOf('adjunto_de_B.pdf')<0,'A marca la factura con su copia vieja (todavía no ve el adjunto de B)');
    // A vuelve: no pisa el adjunto de B y su marca llega al servidor
    await A.ctx.setOffline(false);await A.evaluate(()=>window.dispatchEvent(new Event('online')));
    const enSrv=async()=>{const x=await rpc(B,'lm_cambios',{p_token:(await ses(B)).tok,p_key:SRV.key,p_desde:0});const f=((x.j||{}).bookings||[]).find(y=>y.id===b.id);return f&&f.d;};
    ok(await hasta(async()=>{const f=await enSrv();return f&&(f.dchk||{}).fac;},15000)>=0,'la marca de A llega al servidor al volver la conexión');
    const f=await enSrv()||{};
    ok((f.docs||[]).indexOf('adjunto_de_B.pdf')>=0,'el adjunto de B sigue en el servidor: A no lo pisó');
    ok(await hasta(async()=>{const x=(await est(A)).bookings.find(y=>y.id===b.id);return (x.docs||[]).indexOf('adjunto_de_B.pdf')>=0&&(x.dchk||{}).fac;},12000)>=0,'A ve el adjunto de B y conserva su marca');
    ok(await hasta(async()=>{const x=(await est(B)).bookings.find(y=>y.id===b.id);return x&&(x.dchk||{}).fac&&(x.docs||[]).indexOf('adjunto_de_B.pdf')>=0;},12000)>=0,'B ve la marca de A y su adjunto');
  }
  for(const p of [A,B])ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  // no deja datos: se vacía el espacio de pruebas
  const r=await rpc(A,'lm_limpiar_prueba',{p_token:(await ses(A)).tok});ok(r.st===200&&r.j.ok,'espacio de pruebas vaciado al terminar');
  await browser.close();
}};
