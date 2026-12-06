/* Arnés de pruebas de DP Bridge (Last Mile). Playwright sobre el prototipo; el estado vive en localStorage.
   El script de la app está dentro de una IIFE: las pruebas actúan con clics (data-act) y leen/escriben localStorage. */
const path=require('path');
let pw;try{pw=require('playwright');}catch(e){pw=require('/opt/node22/lib/node_modules/playwright');}
const KEY='dpw-lastmile-v8';
const BASE=process.env.DPB_BASE||('file://'+path.resolve(__dirname,'../prototype/index.html'));
const HOUR=3600e3,DAY=24*HOUR;

async function abrir(browser,{w=1280,h=900,query=''}={}){
  const ctx=await browser.newContext({viewport:{width:w,height:h}});
  const p=await ctx.newPage();p.errs=[];
  p.on('pageerror',e=>p.errs.push(e.message));
  await p.goto(BASE+query);
  await p.evaluate(()=>{localStorage.clear();localStorage.setItem('dpw_tema','light');localStorage.setItem('dpw-theme','light');});
  await p.goto(BASE+query);await p.waitForTimeout(300);
  return p;
}
async function login(p,u,pass='demo'){
  await p.fill('#lg-user',u);await p.fill('#lg-pass',pass);await p.press('#lg-pass','Enter');await p.waitForTimeout(350);
}
async function salir(p){await act(p,'logout');await p.waitForTimeout(250);}
/* dispara una acción como si se tocara un botón con data-act */
async function act(p,a,data={}){
  await p.evaluate(([a,data])=>{const b=document.createElement('button');b.dataset.act=a;Object.keys(data).forEach(k=>b.dataset[k]=data[k]);b.style.display='none';document.body.appendChild(b);b.click();b.remove();},[a,data]);
  await p.waitForTimeout(200);
}
async function sec(p,k){await act(p,'sec',{k});}
/* el estado se guarda compacto (ids en lugar de copias, sin vacíos): se lee completo con el mismo formato de la app */
const leer=p=>p.evaluate(K=>{const r=JSON.parse(localStorage.getItem(K)||'null');if(r&&r.state&&window.DPB_formato)r.state=window.DPB_formato.unpack(r.state);return r;},KEY);
const st=async p=>((await leer(p))||{}).state;
/* modifica el estado guardado con una función (texto) y recarga; fn(state,ui,ARG,HOUR,DAY) */
async function mod(p,fn,arg){
  await p.evaluate(([K,src,arg])=>{const r=JSON.parse(localStorage.getItem(K));const f=new Function('state','ui','ARG','HOUR','DAY',src);f(r.state,r.ui,arg,3600e3,864e5);localStorage.setItem(K,JSON.stringify(r));},[KEY,fn,arg]);
  await p.reload();await p.waitForTimeout(350);
}
/* texto visible tal como está escrito (sin el text-transform del CSS), sin scripts */
const texto=p=>p.evaluate(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,style,template').forEach(x=>x.remove());return c.textContent.replace(/\s+/g,' ');});
const hay=(p,sel)=>p.evaluate(s=>!!document.querySelector(s),sel);
const cuantos=(p,sel)=>p.evaluate(s=>document.querySelectorAll(s).length,sel);
const visible=(p,sel)=>p.evaluate(s=>{const e=document.querySelector(s);return !!e&&!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);},sel);
/* fecha local de Panamá para inputs datetime-local */
const paLocal=t=>new Date(t-5*HOUR).toISOString().slice(0,16);

module.exports={pw,KEY,BASE,HOUR,DAY,abrir,login,salir,act,sec,leer,st,mod,texto,hay,cuantos,visible,paLocal};
