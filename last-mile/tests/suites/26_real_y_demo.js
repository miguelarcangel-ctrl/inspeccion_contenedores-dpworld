/* Operación real y demo. En crlruter.vercel.app la app trabaja en el espacio real (dp_bridge): sin usuarios de prueba,
   sin «Reiniciar demo», sin sembrar datos de ejemplo, y con «Ver demo» en el login y en el menú.
   Con ?demo corre la demo con datos de ejemplo solo en el equipo (no toca el servidor) y el menú lleva de vuelta a la app real.
   Se sirve el prototipo por http en este equipo; las llamadas a Supabase se interceptan, así no se toca la base real. */
const http=require('http'),fs=require('fs'),path=require('path');
const RAIZ=path.resolve(__dirname,'../../prototype'),TIPOS={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
module.exports={nombre:'Operación real y demo',async run({ok,L}){
  const srv=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';const p=path.join(RAIZ,f);
    if(!p.startsWith(RAIZ)||!fs.existsSync(p)){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':TIPOS[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r);});
  await new Promise(res=>srv.listen(0,'127.0.0.1',res));const U='http://127.0.0.1:'+srv.address().port+'/';
  const browser=await L.pw.chromium.launch();
  try{
    // 1 · operación real: servidor simulado (espacio vacío salvo la bodega)
    const llamadas=[];const ctx=await browser.newContext({viewport:{width:1100,height:800}});
    await ctx.route(/supabase\.co/,rt=>{const u=rt.request().url(),f=u.split('/rpc/')[1]||u;let b={};try{b=JSON.parse(rt.request().postData()||'{}');}catch(e){}llamadas.push([f,b.p_key]);
      rt.fulfill({status:200,contentType:'application/json',body:f==='lm_bodega_publica'?JSON.stringify([{id:'clp',n:'Bodega CLP',lugar:'Colón',personal:[]}]):'[]'});});
    const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(U);await p.waitForTimeout(1500);
    ok(await p.evaluate(()=>window.DPB_SERVIDOR&&window.DPB_SERVIDOR.key)==='dp_bridge','la dirección principal usa el espacio real (dp_bridge)');
    ok(llamadas.some(x=>x[0]==='lm_bodega_publica'&&x[1]==='dp_bridge'),'lee la bodega del espacio real');
    ok(!llamadas.some(x=>x[0]==='lm_sembrar'),'nunca siembra datos de ejemplo en el espacio real');
    ok(!(await p.isVisible('#lg-demoW')),'sin usuarios de prueba en el login');
    ok(await p.isVisible('#lgDemoLink')&&(await p.getAttribute('#lgDemoLink','href'))==='?demo','el login ofrece «Ver la demo»');
    ok(/DAL Colón Logistics Park/.test(await p.textContent('.login-ref'))&&!/Prototipo/.test(await p.textContent('.login-ref')),'el login no dice «Prototipo»');
    await p.click('#lg-chBtn');await p.click('#lgCh [data-v="0"]');ok(!(await p.isVisible('#lg-demoW')),'los usuarios de prueba no reaparecen al volver del acceso de chofer');
    const ver=await p.evaluate(()=>{const v=s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none';};return {reset:[...document.querySelectorAll('[data-act="reset"]')].some(e=>getComputedStyle(e).display!=='none'),pie:v('footer.gut'),demo:document.getElementById('drawerDemo').hidden,txt:document.getElementById('drawerDemo').textContent,t:document.getElementById('drawerDemo').target};});
    ok(!ver.reset&&!ver.pie,'sin «Reiniciar demo» ni pie de prototipo');
    ok(!ver.demo&&ver.txt==='Ver demo'&&ver.t==='_blank','el menú tiene «Ver demo» y la abre aparte');
    ok(!p.errs.length,'real: sin errores JS '+p.errs.join(' | '));await ctx.close();
    // 2 · demo: datos de ejemplo solo en este equipo
    const c2=await browser.newContext({viewport:{width:1100,height:800}});let red=0;await c2.route(/supabase\.co/,rt=>{red++;rt.abort();});
    const d=await c2.newPage();d.errs=[];d.on('pageerror',e=>d.errs.push(e.message));
    await d.goto(U+'?demo');await d.waitForTimeout(1200);
    ok(await d.evaluate(()=>!window.DPB_SERVIDOR),'con ?demo no hay servidor');
    ok(/^Demo/.test(await d.textContent('.login-ref'))&&await d.isVisible('#lg-demoW')&&!(await d.isVisible('#lgDemoLink')),'la demo muestra los usuarios de prueba y se identifica como demo');
    await d.click('button[data-u="admin"]');await d.click('#lgForm button[type=submit]');await d.waitForTimeout(1200);
    const n=await d.evaluate(()=>{const r=JSON.parse(localStorage.getItem('dpw-lastmile-v8')||'null');return r&&r.state?window.DPB_formato.unpack(r.state).bookings.length:0;});
    ok(n>0,'la demo trae bookings de ejemplo ('+n+')');
    ok(await d.evaluate(()=>{const a=document.getElementById('drawerDemo');return !a.hidden&&a.textContent==='Ir a la app real'&&!a.target&&a.getAttribute('href')==='/';}),'el menú de la demo lleva a la app real');
    ok(red===0,'la demo no llama al servidor');
    ok(!d.errs.length,'demo: sin errores JS '+d.errs.join(' | '));await c2.close();
  }finally{await browser.close();srv.close();}
}};
