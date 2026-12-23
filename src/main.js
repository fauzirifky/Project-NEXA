import './style.css';
import { parseExpression, solve } from './math.js';
import { Observatory } from './world.js';

const $=id=>document.getElementById(id);
const names={bisect:'Biseksi',regula:'Regula Falsi',newton:'Newton–Raphson'};
const fmt=n=>Number.isFinite(n)?(Math.abs(n)>0&&(Math.abs(n)<1e-4||Math.abs(n)>=1e6)?n.toExponential(3):String(Number(n.toPrecision(8)))):'—';
let world, data=null, index=0, zoom=1, timer=null, device='pc', supported=false, active=false;
let lastSuccessfulOpts=null;
const MAX_ZOOM=1000000;
try { world=new Observatory($('canvas-host'),action); }
catch(e){$('fatal').hidden=false;$('fatal').textContent='Ruang 3D tidak dapat dimuat. Aktifkan WebGL atau gunakan browser yang mendukung WebGL. '+e.message;}
function pause(){if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='▶ Putar';}
function mode(){
  const n=$('method').value==='newton';
  $('bracket').hidden=n;$('newton').hidden=!n;
  $('a').required=$('b').required=!n;$('x0').required=n;
  $('anchor-mode').value=n?'x0':'a';world?.setSelectedHandle(n?'x0':'a');
}
function numeric(id){const v=$(id).value.trim();if(!v||!Number.isFinite(Number(v)))throw Error('Isi parameter dengan angka berhingga.');return Number(v);}
function calculate(){
  pause();$('error').hidden=true;
  try{
    const f=parseExpression($('expression').value), m=$('method').value;
    const opts={tol:numeric('tol'),max:numeric('max')};
    if(m==='newton')opts.x0=numeric('x0');else{opts.a=numeric('a');opts.b=numeric('b');}
    const result=solve(f,m,opts);
    const range=m==='newton'?[opts.x0-1,opts.x0+1]:[opts.a,opts.b];
    data={f,m,opts,result,range};lastSuccessfulOpts={...opts};index=0;zoom=1;render();
  }catch(e){$('error').textContent=e.message;$('error').hidden=false;}
}
function render(){
  if(!data)return;
  const {result,m,f,range}=data, row=result.rows[index];
  const total=result.rows.length, last=index>=total-1;
  if($('autozoom').checked)zoom=Math.min(MAX_ZOOM,2**Math.floor(index/2));
  world?.setGraph(f,m,row,range,zoom,result.rows,index,data.opts);
  $('zoom-value').textContent=fmt(zoom)+'×';
  $('step').textContent=total?'Langkah '+(index+1)+' / '+total+' · '+(last?result.status:'berjalan'):'Tanpa iterasi';
  $('timeline').max=String(Math.max(0,total-1));$('timeline').value=String(index);
  $('metric-x').textContent=fmt(row?.x);$('metric-r').textContent=row?fmt(Math.abs(row.fx)):'—';
  $('metric-delta').textContent=row?.delta==null?'—':fmt(row.delta);
  $('metric-width').textContent=row?.a==null?'—':fmt(Math.abs(row.b-row.a));
  const span=Math.abs(range[1]-range[0])*1.44/zoom;
  $('window-info').textContent='Jendela detail: lebar ≈ '+fmt(span)+' · pembesaran '+fmt(zoom)+'× dari kondisi awal.';
  drawError(result.rows,index);
  $('prev').disabled=$('reset').disabled=index===0;
  $('next').disabled=last;$('play').disabled=total<2;
  const note=m==='bisect'?'Saya membagi interval menjadi dua. Titik oranye adalah estimasi titik tengah.':
    m==='regula'?'Garis hijau menghubungkan kedua batas. Perpotongannya dengan sumbu x memberi estimasi baru.':
    'Garis hijau adalah garis singgung pada tebakan sebelumnya. Turunan dihitung dengan beda hingga pusat.';
  $('explanation').textContent=note+(last?' '+result.message:' Zoom out memperlihatkan bentuk global; zoom in memperlihatkan gerakan kecil. Klik kurva atau seret handle hologram.');
  $('rows').replaceChildren();
  result.rows.slice(0,index+1).forEach(r=>{
    const tr=document.createElement('tr');
    for(const v of [r.k,r.x,r.fx]){const td=document.createElement('td');td.textContent=fmt(v);tr.append(td);}
    $('rows').append(tr);
  });
}
function setZoom(n){
  if(!data)return;
  $('autozoom').checked=false;zoom=Math.min(MAX_ZOOM,Math.max(1,n));render();
}
function action(a,v){
  if(a==='probe') { $('probe').textContent=v || 'Arahkan kursor ke kurva untuk membaca f(x).';return; }
  if(a==='drag-anchor' || a==='pick-curve') { updateAnchor(v);return; }
  if(!data)return;
  if(['bisect','regula','newton'].includes(a)){$('method').value=a;mode();calculate();return;}
  if(a==='zoom-in'){setZoom(zoom*2);return;}
  if(a==='zoom-out'){setZoom(zoom/2);return;}
  if(a==='zoom-factor'){setZoom(zoom*v);return;}
  if(a==='play'){
    if(timer!==null){pause();return;}
    if(index>=data.result.rows.length-1){index=0;render();}
    if(data.result.rows.length<2)return;
    $('play').textContent='Ⅱ Jeda';
    timer=setInterval(()=>{if(index<data.result.rows.length-1){index++;render();}else pause();},900);
    return;
  }
  pause();
  if(a==='next')index=Math.min(data.result.rows.length-1,index+1);
  if(a==='prev')index=Math.max(0,index-1);
  if(a==='reset')index=0;
  render();
}
$('config').addEventListener('submit',e=>{e.preventDefault();calculate();});
$('method').addEventListener('change',()=>{mode();calculate();});
$('example').addEventListener('change',e=>{
  if(!e.target.value)return;
  $('expression').value=e.target.value;
  const ranges={'x^3 - x - 2':[1,2,1.5],'x^2 - 2':[1,2,1.5],'cos(x) - x':[0,1,.5],'exp(x) - 3':[0,2,1]};
  const [a,b,x]=ranges[e.target.value];$('a').value=a;$('b').value=b;$('x0').value=x;calculate();
});
for(const id of ['reset','prev','next','play','zoom-in','zoom-out'])$(id).addEventListener('click',()=>action(id));
$('view-overview').addEventListener('click',()=>world?.lookAtStation('overview'));
$('view-detail').addEventListener('click',()=>world?.lookAtStation('detail'));
$('view-error').addEventListener('click',()=>world?.lookAtStation('error'));
$('overview-mode').addEventListener('click',()=>{setZoom(1);world?.lookAtStation('overview');});
$('detail-mode').addEventListener('click',()=>{setZoom(Math.max(zoom,32));world?.lookAtStation('detail');});
$('timeline').addEventListener('input',e=>{pause();index=Math.min(data.result.rows.length-1,Math.max(0,Number(e.target.value)));render();});

$('autozoom').addEventListener('change',()=>{if($('autozoom').checked)render();});
$('home-view').addEventListener('click',()=>world?.home());
$('close-dock').addEventListener('click',()=>{$('dock').hidden=true;$('open-dock').hidden=false;});
$('open-dock').addEventListener('click',()=>{$('dock').hidden=false;$('open-dock').hidden=true;});
const hints={
  pc:'Seret ruang untuk melihat · WASD bergerak · Klik kurva, seret handle · Roda untuk zoom',
  mobile:'Geser ruang untuk melihat · Cubit untuk zoom · Sentuh/seret handle',
  vr:'Gerakkan kepala · Arahkan kontroler ke hologram / konsol'
};
function selectDevice(d){
  device=d;document.querySelectorAll('[data-device]').forEach(el=>{
    el.classList.toggle('selected',el.dataset.device===d);el.setAttribute('aria-pressed',String(el.dataset.device===d));
  });
  $('enter').textContent=d==='vr'?'Masuk VR →':'Masuk ruang 3D →';
  $('enter').disabled=d==='vr'&&!supported;
  $('gate-error').hidden=true;
}
document.querySelectorAll('[data-device]').forEach(el=>el.addEventListener('click',()=>selectDevice(el.dataset.device)));
$('change-device').addEventListener('click',()=>{$('gate').hidden=false;pause();});
async function checkXR(){
  if(!window.isSecureContext){$('xr-status').textContent='WebXR memerlukan HTTPS atau localhost.';return;}
  if(!navigator.xr){$('xr-status').textContent='Headset WebXR tidak terdeteksi. Mode PC dan mobile tetap tersedia.';return;}
  try{supported=await navigator.xr.isSessionSupported('immersive-vr');}catch{supported=false;}
  $('xr-status').textContent=supported?'Headset WebXR tersedia.':'WebXR immersive-vr tidak tersedia pada perangkat ini.';
  selectDevice(device);
}
$('enter').addEventListener('click',async()=>{
  if(!world){$('gate-error').textContent='WebGL diperlukan untuk masuk.';$('gate-error').hidden=false;return;}
  try{
    if(device==='vr')await world.enterXR();
    document.body.classList.toggle('mobile',device==='mobile');
    $('device-status').textContent={pc:'PC / Laptop',mobile:'Mobile / Tablet',vr:'Headset VR'}[device];
    $('movement-hint').textContent=hints[device];$('gate').hidden=true;active=true;
    if(device==='mobile'||matchMedia('(max-width:850px)').matches){
      $('dock').hidden=true;$('open-dock').hidden=false;
    }
  }catch(e){$('gate-error').textContent='Sesi VR gagal: '+e.message+'. Pilih PC / Laptop untuk mode desktop.';$('gate-error').hidden=false;}
});
for(const el of document.querySelectorAll('[data-move]')){
  const key={forward:'w',back:'s',left:'a',right:'d'}[el.dataset.move];
  const release=()=>world?.keys.delete(key);
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);world?.keys.add(key);});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,release);
}
function drawError(rows,until){
  const svg=$('error-chart');if(!svg)return;
  const NS='http://www.w3.org/2000/svg';
  svg.replaceChildren();
  const append=(tag,attrs,text)=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;svg.append(el);return el;};
  const L=37,R=328,T=15,B=143, n=Math.max(1,rows.length-1), eps=1e-15;
  const yVal=v=>Math.log10(Math.max(eps,Math.abs(v)));
  const residual=rows.map(r=>yVal(r.fx));
  const delta=rows.map(r=>r.delta==null?null:yVal(r.delta));
  const used=[...residual,...delta.filter(Number.isFinite)];
  let ymin=Math.floor(Math.min(...used,0)-.3), ymax=Math.ceil(Math.max(...used,0)+.3);
  if(ymax<=ymin)ymax=ymin+1;
  const X=i=>L+(R-L)*i/n, Y=v=>B-(v-ymin)/(ymax-ymin)*(B-T);
  for(let i=0;i<5;i++){
    const v=ymin+(ymax-ymin)*i/4, y=Y(v);
    append('line',{x1:L,y1:y,x2:R,y2:y,stroke:'#36506c','stroke-width':1});
    append('text',{x:32,y:y+4,fill:'#a9bdd2','text-anchor':'end','font-size':10},'10^'+v.toFixed(1));
  }
  append('line',{x1:L,y1:B,x2:R,y2:B,stroke:'#7995a9'});
  const series=[{vals:residual,color:'#f3b872'},{vals:delta,color:'#af99fd'}];
  for(const {vals,color} of series){
    let segment=[];
    function flush(){if(segment.length>1)append('polyline',{points:segment.join(' '),stroke:color,'stroke-width':2,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});segment=[];}
    vals.forEach((v,i)=>{if(i>until||!Number.isFinite(v)){flush();return;}segment.push(X(i)+','+Y(v));});flush();
    const current=vals[until];if(Number.isFinite(current))append('circle',{cx:X(until),cy:Y(current),r:4,fill:color,stroke:'#101b2f','stroke-width':2});
  }
  append('line',{x1:X(until),y1:T,x2:X(until),y2:B,stroke:'#d4e7f3','stroke-dasharray':'3 4',opacity:.65});
  append('text',{x:L,y:163,fill:'#a9bdd2','font-size':10},'k = 1');
  append('text',{x:R,y:163,fill:'#a9bdd2','text-anchor':'end','font-size':10},'k = '+rows.length);
}
function updateAnchor(info){
  if(!data||!info||!Number.isFinite(info.x))return;
  const kind=info.kind==='curve'?($('anchor-mode').value):info.kind;
  if(!['a','b','x0'].includes(kind))return;
  if((data.m==='newton') !== (kind==='x0')){
    $('probe').textContent='Metode '+names[data.m]+': ubah '+(data.m==='newton'?'x₀':'batas a atau b')+'.';return;
  }
  $(kind).value=String(Number(info.x.toPrecision(10)));
  $('anchor-mode').value=kind;
  $('probe').textContent='Titik '+kind+' = '+fmt(info.x)+' · '+(info.final?'pilihan diterapkan':'menggeser…');
  if(info.final){calculate();world?.setSelectedHandle(kind);}
  else world?.previewHandle(kind,info.x);
}
$('anchor-mode').addEventListener('change',()=>world?.setSelectedHandle($('anchor-mode').value));
mode();calculate();checkXR();

// NEXA_BOOT_READY
if(world){requestAnimationFrame(()=>requestAnimationFrame(()=>{document.body.classList.add('nexa-ready');document.getElementById('nexa-boot').hidden=true;}));}else{window.nexaBootFail?.();}
