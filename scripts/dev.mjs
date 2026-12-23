import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const types = { 'index.html': 'text/html; charset=utf-8', 'styles.css': 'text/css; charset=utf-8',
  'app.js': 'text/javascript; charset=utf-8', 'math.js': 'text/javascript; charset=utf-8' };
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (!Object.hasOwn(types, name)) { res.writeHead(404); res.end('Not found'); return; }
  try { const data = await readFile(new URL(name, root)); res.writeHead(200, { 'Content-Type': types[name] }); res.end(data); }
  catch { res.writeHead(500); res.end('Server error'); }
}).listen(port, '0.0.0.0', () => console.log('NEXA: http://localhost:' + port));
