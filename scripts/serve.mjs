import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript'};
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).slice(1);
  // Only serve the demo, never dotfiles or arbitrary project files.
  if (!['index.html', 'src/main.js', 'src/style.css', 'extension/engine.js'].includes(relative)) {
    res.writeHead(404).end(); return;
  }
  try {
    const data = await readFile(path.join(root, relative));
    res.writeHead(200, {'Content-Type': types[path.extname(relative)] + '; charset=utf-8'}).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(5173, '127.0.0.1', () => console.log('SpellWise demo: http://127.0.0.1:5173'));
