import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    const route = pathname.replace(/\/$/, '');
    const name = ({
      '': '/index.html',
      '/cases': '/cases.html',
      '/staff/cases': '/staff-cases.html',
      '/staff/cases/edit': '/staff-case-edit.html',
    })[route] || (/^\/cases\/[^/]+$/.test(route) ? '/case-detail.html' : pathname);
    const file = resolve(root, '.' + name);
    if (!file.startsWith(root + sep)) {
      response.writeHead(404).end();
      return;
    }
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    response.end(content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(process.env.PORT || 4173), '127.0.0.1', function () {
  console.log('http://127.0.0.1:' + this.address().port);
});
