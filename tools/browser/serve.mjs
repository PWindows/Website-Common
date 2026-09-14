import http from 'node:http';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';

const root = path.resolve(process.env.STATIC_ROOT);
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.woff':'font/woff', '.woff2':'font/woff2' };
http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const base = path.resolve(root, `.${pathname}`);
    if (base !== root && !base.startsWith(`${root}${path.sep}`)) throw new Error('Invalid path');
    // Match Pages' extensionless routes even when staff.html coexists with staff/.
    const candidates = path.extname(base) ? [base] : [`${base}.html`, path.join(base, 'index.html'), base];
    for (const file of candidates) {
      if (!(await stat(file).catch(() => null))?.isFile()) continue;
      response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
      response.end(await readFile(file));
      return;
    }
    response.writeHead(404); response.end('Not found');
  } catch { response.writeHead(400); response.end('Bad request'); }
}).listen(Number(process.argv[2]), '127.0.0.1');
