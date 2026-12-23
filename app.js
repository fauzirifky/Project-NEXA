import { parseExpression, solve } from './math.js';
const $ = id => document.getElementById(id);
const methods = { bisect: 'Biseksi', regula: 'Regula Falsi', newton: 'Newton–Raphson' };
const hints = {
  bisect: 'Memilih titik tengah interval yang mengurung akar.',
  regula: 'Memakai perpotongan garis secan dengan sumbu x, sambil mempertahankan interval pengurung.',
  newton: 'Memakai garis singgung pada tebakan saat ini. Turunan dihitung dengan beda hingga pusat.'
};
let state = null, index = 0, timer = null;
const method = () => document.querySelector('input[name="method"]:checked').value;
const fmt = n => n == null || !Number.isFinite(n) ? '—' :
  (n !== 0 && (Math.abs(n) < 0.0001 || Math.abs(n) >= 1e6) ? n.toExponential(4) : String(Number(n.toPrecision(8))));
function pause() {
  if (timer !== null) clearInterval(timer);
  timer = null; $('play').textContent = '▶ Putar';
}
function mode() {
  const m = method();
  $('bracket-fields').hidden = m === 'newton';
  $('newton-fields').hidden = m !== 'newton';
  $('a').required = $('b').required = m !== 'newton';
  $('x0').required = m === 'newton';
  $('method-hint').textContent = hints[m];
}
function number(id) {
  const value = $(id).value.trim();
  if (!value || !Number.isFinite(Number(value))) throw new Error('Isi semua parameter dengan angka berhingga.');
  return Number(value);
}
function calculate() {
  pause(); $('error').hidden = true;
  try {
    const m = method(), f = parseExpression($('expression').value);
    const options = { tol: number('tol'), max: number('max') };
    if (m === 'newton') options.x0 = number('x0');
    else { options.a = number('a'); options.b = number('b'); }
    const result = solve(f, m, options);
    state = { f, m, options, result, expression: $('expression').value };
    index = 0; render();
  } catch (e) {
    state = null;
    $('error').textContent = e.message; $('error').hidden = false;
    $('graph').replaceChildren(); $('trace-head').replaceChildren(); $('trace-body').replaceChildren();
    $('explanation').textContent = 'Perbaiki konfigurasi, lalu hitung kembali.';
    for (const id of ['metric-x','metric-r','metric-d']) $(id).textContent = '—';
    $('status').textContent = 'Perlu perbaikan'; $('status').className = 'status warn';
    $('step').textContent = ''; $('trace-count').textContent = '';
    for (const id of ['reset','prev','next','play']) $(id).disabled = true;
  }
}
const ns = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, text = '') {
  const el = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  if (text !== '') el.textContent = text;
  return el;
}
function plot(row) {
  const svg = $('graph'); svg.replaceChildren();
  const W = 800, H = 390, L = 60, R = 22, T = 22, B = 42;
  const pw = W-L-R, ph = H-T-B;
  let lo, hi;
  if (state.m !== 'newton') {
    const { a, b } = state.options, pad = (b-a)*0.25;
    lo = a-pad; hi = b+pad;
  } else {
    const values = [state.options.x0, row?.old, row?.x].filter(Number.isFinite);
    lo = Math.min(...values); hi = Math.max(...values);
    const pad = Math.max(1, (hi-lo)*0.25);
    lo -= pad; hi += pad;
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo || hi-lo > 1e100) {
    svg.append(svgEl('text', { x: 400, y: 190, 'text-anchor': 'middle', fill: '#617087' }, 'Rentang grafik terlalu besar.'));
    return;
  }
  const samples = Array.from({ length: 501 }, (_, i) => {
    const x = lo + (hi-lo)*i/500;
    return { x, y: state.f(x) };
  });
  const ys = samples.map(p => p.y).filter(Number.isFinite).sort((a,b) => a-b);
  let ymin = Math.min(0, ys[Math.floor(ys.length*.04)] ?? -1);
  let ymax = Math.max(0, ys[Math.floor(ys.length*.96)] ?? 1);
  if (!Number.isFinite(ymin) || !Number.isFinite(ymax) || ymax-ymin < 1e-12) { ymin = -1; ymax = 1; }
  const pad = (ymax-ymin)*.12; ymin -= pad; ymax += pad;
  const X = x => L + (x-lo)/(hi-lo)*pw;
  const Y = y => T + (ymax-y)/(ymax-ymin)*ph;
  const add = (tag, attrs, text) => { const el = svgEl(tag,attrs,text); svg.append(el); return el; };
  const defs = svgEl('defs'), clip = svgEl('clipPath', { id: 'plot-clip' });
  clip.append(svgEl('rect', { x:L,y:T,width:pw,height:ph })); defs.append(clip); svg.append(defs);
  add('rect', { x:L,y:T,width:pw,height:ph,fill:'#fff',rx:5 });
  const line = (x1,y1,x2,y2,stroke,width=1,dash='') =>
    add('line',{x1,y1,x2,y2,stroke,'stroke-width':width,...(dash?{'stroke-dasharray':dash}:{})});
  const tick = n => Math.abs(n) < 1e-12 ? '0' : String(Number(n.toPrecision(4)));
  for (let i=0;i<=6;i++) {
    const x=lo+(hi-lo)*i/6, xx=X(x);
    line(xx,T,xx,T+ph,'#e1e8f2');
    add('text',{x:xx,y:T+ph+21,'text-anchor':'middle',fill:'#64748b','font-size':12},tick(x));
  }
  for (let i=0;i<=5;i++) {
    const y=ymin+(ymax-ymin)*i/5, yy=Y(y);
    line(L,yy,L+pw,yy,'#e1e8f2');
    add('text',{x:L-9,y:yy+4,'text-anchor':'end',fill:'#64748b','font-size':12},tick(y));
  }
  line(L,Y(0),L+pw,Y(0),'#53657e',1.6);
  if (lo<=0 && hi>=0) line(X(0),T,X(0),T+ph,'#53657e',1.6);
  add('text',{x:L+pw,y:H-5,'text-anchor':'end',fill:'#33425b','font-size':13},'x');
  add('text',{x:L-12,y:14,'text-anchor':'end',fill:'#33425b','font-size':13},'f(x)');
  const layer = add('g',{'clip-path':'url(#plot-clip)'});
  const lay = (tag,attrs,text) => { const el=svgEl(tag,attrs,text); layer.append(el); return el; };
  const lline = (x1,y1,x2,y2,stroke,width=2,dash='') => lay('line',{x1,y1,x2,y2,stroke,'stroke-width':width,...(dash?{'stroke-dasharray':dash}:{})});
  let d='', previous=null;
  for (const p of samples) {
    if (!Number.isFinite(p.y) || p.y < ymin || p.y > ymax) { previous=null; continue; }
    const xx=X(p.x), yy=Y(p.y);
    d += (previous && Math.abs(yy-previous.y)<ph*.65 ? 'L' : 'M') + xx.toFixed(2)+' '+yy.toFixed(2)+' ';
    previous={y:yy};
  }
  lay('path',{d,fill:'none',stroke:'#315dcc','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'});
  if (!row) return;
  const teal='#087e83', orange='#d36d21';
  if (state.m !== 'newton' && row.a != null) {
    lay('rect',{x:X(row.a),y:T,width:X(row.b)-X(row.a),height:ph,fill:'#10a69d','fill-opacity':.075});
    for (const [x,y] of [[row.a,row.fa],[row.b,row.fb]]) {
      lline(X(x),Y(0),X(x),Y(y),teal,1.8,'5 4');
      lay('circle',{cx:X(x),cy:Y(y),r:4,fill:teal});
    }
    if (state.m === 'regula') lline(X(row.a),Y(row.fa),X(row.b),Y(row.fb),teal,2.3);
    else lline(X(row.a),Y(0)+9,X(row.b),Y(0)+9,teal,3);
  }
  if (state.m === 'newton' && row.slope != null) {
    const x1=lo, x2=hi, y1=row.fold+row.slope*(x1-row.old), y2=row.fold+row.slope*(x2-row.old);
    lline(X(x1),Y(y1),X(x2),Y(y2),teal,2.3,'6 4');
    lay('circle',{cx:X(row.old),cy:Y(row.fold),r:4,fill:teal});
  }
  if (Number.isFinite(row.fx)) {
    lline(X(row.x),Y(0),X(row.x),Y(row.fx),orange,1.8,'4 3');
    lay('circle',{cx:X(row.x),cy:Y(row.fx),r:5,fill:orange,stroke:'#fff','stroke-width':1.5});
    lay('circle',{cx:X(row.x),cy:Y(0),r:5,fill:orange,stroke:'#fff','stroke-width':1.5});
    const tx = Math.min(L+pw-95,Math.max(L+5,X(row.x)+8));
    add('text',{x:tx,y:Math.max(T+15,Math.min(T+ph-7,Y(0)-12)),fill:'#a64d0a','font-size':12,'font-weight':700},
      'x = '+fmt(row.x));
  }
}
function render() {
  if (!state) return;
  const { rows, status, message } = state.result;
  const row = rows[index];
  plot(row);
  $('metric-x').textContent = fmt(row?.x);
  $('metric-r').textContent = row ? fmt(Math.abs(row.fx)) : '—';
  $('metric-d').textContent = fmt(row?.delta);
  const last = index >= rows.length-1;
  $('status').textContent = last ? (status === 'converged' ? 'Konvergen' : 'Berhenti') : 'Iterasi siap';
  $('status').className = 'status ' + (last ? (status === 'converged' ? 'good' : 'warn') : '');
  $('step').textContent = rows.length ? 'Langkah '+(index+1)+' / '+rows.length : 'Tanpa iterasi';
  $('reset').disabled = $('prev').disabled = index === 0;
  $('next').disabled = last; $('play').disabled = rows.length < 2;
  const explanation = !row ? message : state.m === 'bisect' ?
    'Titik tengah x = (a + b)/2. Area hijau menunjukkan interval saat ini.' :
    state.m === 'regula' ? 'Garis hijau menghubungkan (a, f(a)) dan (b, f(b)). Titik potong sumbu x menjadi estimasi baru.' :
    'Garis hijau adalah garis singgung di tebakan sebelumnya. Titik potong sumbu x menjadi estimasi baru; turunan dihitung secara numerik.';
  $('explanation').textContent = explanation + (last && row ? ' '+message : '') +
    (state.m === 'newton' ? ' Pemilihan tebakan awal dan besar turunan memengaruhi konvergensi.' :
    ' Pastikan fungsi kontinu pada interval pengurung untuk menjamin keberadaan akar.');
  const headers = state.m === 'newton' ? ['k','x sebelumnya',"f′(x sebelumnya)",'x baru','f(x baru)','|Δx|'] :
    ['k','a','b','x estimasi','f(x)','|Δx|'];
  $('trace-head').replaceChildren();
  const tr = document.createElement('tr');
  for (const h of headers) { const th=document.createElement('th'); th.scope='col'; th.textContent=h; tr.append(th); }
  $('trace-head').append(tr); $('trace-body').replaceChildren();
  rows.slice(0,index+1).forEach((r,i) => {
    const tr=document.createElement('tr'); if (i===index) tr.className='current';
    const vals=state.m==='newton' ? [r.k,r.old,r.slope,r.x,r.fx,r.delta] : [r.k,r.a,r.b,r.x,r.fx,r.delta];
    for (const val of vals) { const td=document.createElement('td'); td.textContent=fmt(val); tr.append(td); }
    $('trace-body').append(tr);
  });
  $('trace-count').textContent = methods[state.m]+' · '+(index+1)+' baris ditampilkan';
}
$('config').addEventListener('submit', e => { e.preventDefault(); calculate(); });
document.querySelectorAll('input[name="method"]').forEach(el => el.addEventListener('change', () => { mode(); calculate(); }));
$('example').addEventListener('change', e => {
  if (!e.target.value) return;
  $('expression').value=e.target.value;
  const ranges = { 'x^3 - x - 2':[1,2,1.5], 'x^2 - 2':[1,2,1.5],
    'cos(x) - x':[0,1,.5], 'exp(x) - 3':[0,2,1] };
  const [a,b,x0]=ranges[e.target.value]; $('a').value=a; $('b').value=b; $('x0').value=x0;
  calculate();
});
$('reset').onclick = () => { pause(); index=0; render(); };
$('prev').onclick = () => { pause(); index=Math.max(0,index-1); render(); };
$('next').onclick = () => { pause(); if (state) index=Math.min(state.result.rows.length-1,index+1); render(); };
$('play').onclick = () => {
  if (timer !== null) { pause(); return; }
  if (!state || state.result.rows.length<2) return;
  if (index>=state.result.rows.length-1) { index=0; render(); }
  $('play').textContent='Ⅱ Jeda';
  timer=setInterval(() => {
    if (index<state.result.rows.length-1) { index++; render(); }
    if (index>=state.result.rows.length-1) pause();
  },800);
};
mode(); calculate();
