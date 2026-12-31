/* Rampas en producción: Ruter muestra el muelle real de Control de Rampas (misma base, solo lectura),
   con las mismas bodegas (CLP 6 rampas + buffer, MSL 20 rampas sin buffer), estados, booking y tiempo. */
module.exports={nombre:'Rampas igual a Control de Rampas',async run({ok,L}){
  const browser=await L.pw.chromium.launch();const p=await L.abrir(browser,{w:390,h:844});await L.login(p,'admin');
  const r=await p.evaluate(()=>{
    const rvMuelle=window.DPB_rampas&&window.DPB_rampas.muelle;if(!rvMuelle)return null;
    const t=new Date(Date.now()-3*3600e3).toISOString();
    const ops=[{id:'a',bodega:'MSL',rampa:'R1',tipo:'SALIDA',contenedor:'CMAU8746177',cliente:'CERNAC',estado:'ESPERA_DOCS',booking:'PMA0185458',inicio:t,lleno:true},
      {id:'b',bodega:'MSL',rampa:'R2',tipo:'SALIDA',contenedor:'HPCU4862586',cliente:'CERNAC',estado:'P20',booking:'PMA0185406',inicio:t},
      {id:'c',bodega:'MSL',rampa:'R3',tipo:'SALIDA',contenedor:'X1',estado:'TRANSITO'},
      {id:'d',bodega:'CLP',rampa:null,tipo:'ENTRADA',contenedor:'Y1',estado:'ESPERA_RAMPA'}];
    const d=document.createElement('div');d.innerHTML=rvMuelle('MSL',ops)+rvMuelle('CLP',ops);
    const m=d.children[0],c=d.children[1];
    return {msl:m.querySelectorAll('.rslot').length,clp:c.querySelectorAll('.rslot').length,clpBuf:c.querySelectorAll('.bslot').length,
      sinBuf:/MSL SIN ZONA BUFFER/.test(m.textContent),r1:m.querySelectorAll('.rslot')[0].textContent,r2:m.querySelectorAll('.rslot')[1].textContent,
      r3libre:!!m.querySelectorAll('.rslot')[2].querySelector('.libre'),cola:c.querySelector('.bslot').textContent};
  });
  ok(r,'existe el muelle en vivo');
  if(r){
    ok(r.msl===20&&r.clp===6&&r.clpBuf===16&&r.sinBuf,'MSL 20 rampas sin buffer; CLP 6 rampas y 16 de buffer '+JSON.stringify([r.msl,r.clp,r.clpBuf,r.sinBuf]));
    ok(/DOCS/.test(r.r1)&&/CMAU8746177/.test(r.r1)&&/BK PMA0185458/.test(r.r1)&&/3h/.test(r.r1),'R1: esperando docs, con booking y tiempo '+r.r1);
    ok(/20%/.test(r.r2)&&/HPCU4862586/.test(r.r2),'R2: 20 % '+r.r2);
    ok(r.r3libre,'en tránsito ya no ocupa la rampa');
    ok(/Y1/.test(r.cola),'la entrada en espera queda en el buffer de CLP');
  }
  // fuera de producción (demo / pruebas) sigue el muelle simulado
  await L.sec(p,'rampas');ok(/Control de Rampas · CLP/i.test(await L.texto(p)),'en el demo sigue el muelle simulado');
  ok(!p.errs.length,'sin errores JS '+p.errs.join(' | '));
  await browser.close();
}};
