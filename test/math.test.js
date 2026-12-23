import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExpression, derivative, solve } from '../src/math.js';
test('parses arithmetic, powers, implicit products and functions', () => {
  assert.equal(parseExpression('2x + (x-1)(x+1)')(3), 14);
  assert.equal(parseExpression('-x^2')(3), -9);
  assert.equal(parseExpression('2^3^2')(0), 512);
  assert.equal(parseExpression('f(x) = sin(pi/2) + sqrt(4)')(0), 3);
  assert.equal(parseExpression('ln(exp(x))')(2), 2);
  assert.equal(parseExpression('1e-3*x')(2), .002);
});
test('rejects malformed and unsafe expressions', () => {
  for (const s of ['alert(1)', 'x;globalThis', 'x+', '(x', 'sin x', 'x.constructor', ''])
    assert.throws(() => parseExpression(s), undefined, s);
});
test('central derivative', () => {
  assert.ok(Math.abs(derivative(parseExpression('x^3 - x - 2'), 2) - 11) < 1e-7);
});
for (const method of ['bisect','regula','newton']) {
  test(method + ' finds the cubic root', () => {
    const r = solve(parseExpression('x^3-x-2'), method, { a:1,b:2,x0:1.5,tol:1e-9,max:100 });
    assert.equal(r.status, 'converged');
    assert.ok(Math.abs(r.rows.at(-1).fx) <= 1e-9);
    assert.ok(Math.abs(r.rows.at(-1).x - 1.5213797068) < 1e-8);
    for (const row of r.rows) assert.ok(Number.isFinite(row.x));
  });
}
test('validates bracket, tolerance and iteration count', () => {
  assert.throws(() => solve(x=>x*x+1,'bisect',{a:-1,b:1}));
  assert.throws(() => solve(x=>x,'regula',{a:1,b:0}));
  assert.throws(() => solve(x=>x,'newton',{tol:0}));
  assert.throws(() => solve(x=>x,'newton',{max:501}));
});
test('handles exact endpoint and zero derivative', () => {
  assert.equal(solve(x=>x-1,'bisect',{a:1,b:2}).rows[0].x,1);
  assert.equal(solve(x=>x*x+1,'newton',{x0:0}).status,'error');
});
test('does not report a pole as a root on a shrinking interval', () => {
  const r = solve(x=>1/(x-.3),'bisect',{a:0,b:1,tol:1e-8,max:60});
  assert.notEqual(r.status,'converged');
});
test('iteration limit remains visible', () => {
  const r=solve(x=>x*x-2,'bisect',{a:1,b:2,tol:1e-12,max:1});
  assert.equal(r.status,'limit'); assert.equal(r.rows.length,1);
});
