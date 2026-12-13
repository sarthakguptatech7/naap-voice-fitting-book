import http from 'node:http';
import { publicPage } from './page-route.mjs';
import { Readable } from 'node:stream';
import { fitApi, fitBudget } from './interpret-api.mjs';
import { speechApi, localBudget } from './speech-api.mjs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const portFlag = process.argv.indexOf('--port');
const hostFlag = process.argv.indexOf('--host');
const port = Number(portFlag >= 0 ? process.argv[portFlag + 1] : (process.env.PORT || 8080));
const host = hostFlag >= 0 ? process.argv[hostFlag + 1] : '0.0.0.0';
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
  '.mp4': 'video/mp4', '.webp': 'image/webp'
};

export function createServer(root = ROOT, {key=process.env.SARVAM_API_KEY, elevenKey=process.env.ELEVENLABS_API_KEY, send, fitKey=process.env.OPENROUTER_API_KEY, sendFit}={}) {
  const reserve=localBudget(), fits=fitBudget();
  return http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    const route=req.url.split('?')[0];
    if (route==='/api/speech'||route==='/api/interpret') {
      const controller=new AbortController();
      res.on('close',()=>{if(!res.writableEnded) controller.abort();});
      try {
        const base='http://'+req.headers.host;
        const init={method:req.method,headers:req.headers,signal:controller.signal};
        if(req.method==='POST') { init.body=Readable.toWeb(req); init.duplex='half'; }
        const request=new Request(base+req.url,init);
        const answer=route==='/api/interpret'
          ? await fitApi(request,{key:fitKey,send:sendFit,reserve:fits})
          : await speechApi(request,{key,elevenKey,send,reserve});
        res.writeHead(answer.status,Object.fromEntries(answer.headers));
        res.end(await answer.text());
      } catch { res.writeHead(400,{'Cache-Control':'no-store'});res.end(); }
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }); res.end('Method not allowed'); return;
    }
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { res.writeHead(400); res.end('Invalid path'); return; }
    if (pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(req.method === 'HEAD' ? '' : JSON.stringify({ status: 'ok', app: 'Naap' })); return;
    }
    const requested = publicPage({ pathname, searchParams: new URL(req.url, 'http://localhost').searchParams });
    const target = path.resolve(root, '.' + requested);
    const relative = path.relative(root, target);
    if (relative.startsWith('..') || path.isAbsolute(relative) || requested.includes('\0')) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    try {
      if (!(await stat(target)).isFile()) { res.writeHead(404); res.end('Not found'); return; }
      const body = await readFile(target);
      res.writeHead(200, {
        'Content-Type': types[path.extname(target)] || 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': 'no-cache'
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createServer().listen(port, host, () => {
    console.log(`Naap is ready on port ${port}. Browser mode works without a key.`);
  });
}
