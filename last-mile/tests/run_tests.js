/* Corre todas las pruebas: node last-mile/tests/run_tests.js [filtro]
   DPB_BASE=https://dp-bridge.vercel.app/ para probar contra producción. */
const fs=require('fs'),path=require('path'),L=require('./lib');
(async()=>{
  const filtro=process.argv[2]||'';
  const files=fs.readdirSync(path.join(__dirname,'suites')).filter(f=>f.endsWith('.js')&&f.includes(filtro)).sort();
  const browser=await L.pw.chromium.launch();
  let total=0,fallas=0;const res=[];
  for(const f of files){
    const s=require('./suites/'+f);let n=0,m=0;const malas=[];
    const ok=(c,msg)=>{n++;if(!c){m++;malas.push(msg);}};
    const t0=Date.now();
    try{await s.run({browser,ok,L});}catch(e){m++;malas.push('excepción: '+e.message.split('\n')[0]);}
    total+=n;fallas+=m;res.push([s.nombre||f,n,m,Date.now()-t0]);
    console.log((m?'FALLA ':'OK    ')+(s.nombre||f).padEnd(28)+String(n-m).padStart(3)+'/'+n+'  '+((Date.now()-t0)/1000).toFixed(1)+' s');
    malas.forEach(x=>console.log('        - '+x));
  }
  await browser.close();
  console.log('\n'+(fallas?fallas+' fallas':'Todo en verde')+' · '+total+' controles · '+files.length+' grupos · '+L.BASE);
  process.exit(fallas?1:0);
})();
