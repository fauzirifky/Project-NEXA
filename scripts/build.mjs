import { mkdir, rm, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const out = new URL('dist/', root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of ['index.html','styles.css','app.js','math.js']) {
  await copyFile(new URL(name, root), new URL(name, out));
}
console.log('Build static:', fileURLToPath(out));
