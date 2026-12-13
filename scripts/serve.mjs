import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };

export function startServer(port = 5173) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') {
      const q = new URL(req.url, 'http://x').search;
      res.writeHead(302, { Location: '/src/index.html' + q });
      return res.end();
    }
    const file = path.join(root, p);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => resolve(server));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // if the port is taken (e.g. a preview is already running), try the next ones
  let port = Number(process.env.PORT) || 5173;
  for (let i = 0; i < 20; i++, port++) {
    try {
      await startServer(port);
      console.log(`Preview: http://localhost:${port}/`);
      break;
    } catch (e) {
      if (e.code !== 'EADDRINUSE') throw e;
    }
  }
}
