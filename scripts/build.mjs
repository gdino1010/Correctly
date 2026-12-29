import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = new URL('../dist/', import.meta.url);
await rm(out, {recursive: true, force: true});
await mkdir(out, {recursive: true});
for (const file of await readdir(new URL('../extension/', import.meta.url))) {
  await cp(new URL('../extension/' + file, import.meta.url), new URL(file, out));
}
await mkdir(new URL('src/', out));
for (const file of ['main.js', 'style.css']) await cp(new URL('../src/' + file, import.meta.url), new URL('src/' + file, out));
const html = (await readFile(new URL('../index.html', import.meta.url), 'utf8')).replace('./extension/engine.js', './engine.js');
await writeFile(new URL('index.html', out), html);
console.log(`Built SpellWise. Load unpacked: ${root}dist`);
