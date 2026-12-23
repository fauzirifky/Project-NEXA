import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const world=readFileSync(new URL('../src/world.js',import.meta.url),'utf8');
test('Course identity and maker footer exist',()=>{
  for(const t of ['MA25-31017','Fakultas Sains','Program Studi Matematika','Institut Teknologi Sumatera','Made with','rifkyfauzi']) assert.ok(html.includes(t),t);
});
test('Linked zoom, iteration and error interfaces exist',()=>{
  for(const t of ['id="error-chart"','id="timeline"','id="view-overview"','id="view-detail"','id="view-error"','id="overview-mode"','id="detail-mode"']) assert.ok(html.includes(t),t);
  for(const t of ['drawError(result.rows,index)','setGraph(f,m,row,range,zoom,result.rows,index,data.opts)','drag-anchor']) assert.ok(main.includes(t),t);
});
test('Curve has interactive hologram station and VR targeting',()=>{
  for(const t of ['buildHolograms()','renderOverview()','renderError()','renderTrail()','this.curveTargets','this.dragging','pointToX(','renderer.xr.getController']) assert.ok(world.includes(t),t);
  assert.ok(!world.includes('buildBoard()'),'classroom board should be absent');
});
