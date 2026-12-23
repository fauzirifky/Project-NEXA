// A small expression parser. User input is never evaluated as JavaScript.
const functions = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin,
  acos: Math.acos, atan: Math.atan, exp: Math.exp, ln: Math.log,
  log: Math.log10, sqrt: Math.sqrt, abs: Math.abs, sinh: Math.sinh,
  cosh: Math.cosh, tanh: Math.tanh
};
export function parseExpression(input) {
  let s = String(input).trim().replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^');
  s = s.replace(/^(?:f\s*\(\s*x\s*\)|y)\s*=\s*/i, '');
  if (!s || s.length > 240) throw new Error('Masukkan ekspresi dengan panjang maksimal 240 karakter.');
  const tokens = [];
  for (let i = 0; i < s.length;) {
    if (/\s/.test(s[i])) { i++; continue; }
    const num = s.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
    if (num) { tokens.push({ kind: 'num', value: Number(num[0]) }); i += num[0].length; continue; }
    const word = s.slice(i).match(/^[a-zA-Z]+/);
    if (word) {
      const w = word[0].toLowerCase();
      if (!['x','pi','e', ...Object.keys(functions)].includes(w)) throw new Error('Nama tidak dikenal: ' + w);
      tokens.push({ kind: 'word', value: w }); i += word[0].length; continue;
    }
    if ('+-*/^()'.includes(s[i])) { tokens.push({ kind: s[i], value: s[i] }); i++; continue; }
    throw new Error('Karakter tidak didukung: ' + s[i]);
  }
  let pos = 0, depth = 0;
  const peek = () => tokens[pos]?.kind;
  function take(k) { if (peek() === k) { pos++; return true; } return false; }
  function primary() {
    if (++depth > 70) throw new Error('Ekspresi terlalu bertingkat.');
    let t = tokens[pos++], f;
    if (!t) throw new Error('Ekspresi belum lengkap.');
    if (t.kind === 'num') f = () => t.value;
    else if (t.kind === '(') {
      f = sum(); if (!take(')')) throw new Error('Kurung penutup diperlukan.');
    } else if (t.kind === 'word') {
      if (t.value === 'x') f = x => x;
      else if (t.value === 'pi') f = () => Math.PI;
      else if (t.value === 'e') f = () => Math.E;
      else {
        if (!take('(')) throw new Error('Gunakan ' + t.value + '(x).');
        const arg = sum();
        if (!take(')')) throw new Error('Kurung penutup diperlukan.');
        f = x => functions[t.value](arg(x));
      }
    } else throw new Error('Ekspresi tidak valid.');
    depth--; return f;
  }
  function power() {
    const a = primary();
    if (take('^')) { const b = unary(); return x => a(x) ** b(x); }
    return a;
  }
  function unary() {
    if (take('+')) return unary();
    if (take('-')) { const a = unary(); return x => -a(x); }
    return power();
  }
  function product() {
    let a = unary();
    while (true) {
      let op;
      if (take('*')) op = '*';
      else if (take('/')) op = '/';
      else if (['num','word','('].includes(peek())) op = '*';
      else break;
      const b = unary(), prev = a;
      a = op === '*' ? x => prev(x) * b(x) : x => prev(x) / b(x);
    }
    return a;
  }
  function sum() {
    let a = product();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[pos++].kind, b = product(), prev = a;
      a = op === '+' ? x => prev(x) + b(x) : x => prev(x) - b(x);
    }
    return a;
  }
  const fn = sum();
  if (pos !== tokens.length) throw new Error('Ada bagian ekspresi yang tidak valid.');
  return fn;
}
export const derivative = (f, x) => {
  const h = Math.cbrt(Number.EPSILON) * Math.max(1, Math.abs(x));
  return (f(x + h) - f(x - h)) / (2 * h);
};
export function solve(f, method, { a = 1, b = 2, x0 = 1.5, tol = 1e-6, max = 60 }) {
  const rows = [];
  if (!(tol > 0 && Number.isFinite(tol)) || !Number.isInteger(max) || max < 1 || max > 500)
    throw new Error('Toleransi harus positif dan iterasi antara 1–500.');
  if (!['bisect','regula','newton'].includes(method)) throw new Error('Metode tidak dikenal.');
  const finish = (status, message) => ({ rows, status, message });
  const finite = (...v) => v.every(Number.isFinite);
  if (method !== 'newton') {
    if (!finite(a,b) || a >= b) throw new Error('Gunakan batas a < b yang berhingga.');
    const fa = f(a), fb = f(b);
    if (!finite(fa,fb)) throw new Error('Fungsi tidak berhingga pada batas interval.');
    if (fa === 0 || fb === 0) {
      const x = fa === 0 ? a : b;
      rows.push({ k: 0, x, fx: 0, delta: 0, a, b, fa, fb });
      return finish('converged','Akar ditemukan pada batas interval.');
    }
    if (Math.sign(fa) === Math.sign(fb)) throw new Error('f(a) dan f(b) harus berlainan tanda.');
    let lo = a, hi = b, flo = fa, fhi = fb, prev;
    for (let k = 1; k <= max; k++) {
      const x = method === 'bisect' ? lo + (hi - lo) / 2 : lo - flo * (hi - lo) / (fhi - flo);
      const fx = f(x), delta = prev === undefined ? null : Math.abs(x - prev);
      if (!finite(x,fx)) return finish('error','Evaluasi fungsi tidak berhingga. Periksa domain atau diskontinuitas.');
      rows.push({ k, x, fx, delta, a: lo, b: hi, fa: flo, fb: fhi });
      if (Math.abs(fx) <= tol) return finish('converged','Residual memenuhi toleransi.');
      if (x <= lo || x >= hi || x === prev) return finish('stalled','Iterasi berhenti bergerak sebelum residual memenuhi toleransi.');
      if (Math.sign(fx) === Math.sign(flo)) { lo = x; flo = fx; }
      else { hi = x; fhi = fx; }
      prev = x;
    }
  } else {
    if (!finite(x0)) throw new Error('Tebakan awal harus berhingga.');
    let old = x0;
    const initial = f(old);
    if (!finite(initial)) throw new Error('Fungsi tidak terdefinisi pada tebakan awal.');
    if (Math.abs(initial) <= tol) {
      rows.push({ k: 0, x: old, fx: initial, delta: 0, old, slope: null });
      return finish('converged','Tebakan awal memenuhi toleransi residual.');
    }
    for (let k = 1; k <= max; k++) {
      const fold = f(old), slope = derivative(f, old);
      if (!finite(fold,slope) || Math.abs(slope) < 1e-12)
        return finish('error','Turunan nol, terlalu kecil, atau tidak berhingga. Ubah tebakan awal.');
      const x = old - fold / slope, fx = f(x), delta = Math.abs(x - old);
      if (!finite(x,fx,delta)) return finish('error','Iterasi keluar dari domain fungsi.');
      rows.push({ k, x, fx, delta, old, fold, slope });
      if (Math.abs(fx) <= tol) return finish('converged','Residual memenuhi toleransi.');
      if (x === old) return finish('stalled','Iterasi berhenti bergerak sebelum residual memenuhi toleransi.');
      old = x;
    }
  }
  return finish('limit','Batas iterasi tercapai. Periksa residual dan parameter.');
}
