const CACHE = 'naap-workbook-lab-v3';
const SHELL = ['./','./index.html','./home.css','./home.mjs','./sample.mjs','./fitting.webp','./book.html','./?book=1','./styles.css','./keypad.mjs','./workday.mjs','./daybook.mjs','./shop.mjs','./yaad.mjs','./yaad-search.mjs','./interpret.mjs','./kurta.mjs','./garments.mjs','./plates.mjs','./provider.mjs','./sarvam-mic.mjs','./mobile.mjs','./whatsapp.mjs','./app.mjs','./entry.mjs','./check.mjs','./pass.mjs','./qr.mjs','./reader.mjs','./reader.css','./reader-voice.mjs','./core.mjs','./backup.mjs','./slip.mjs','./speech.mjs','./labels.mjs','./trial.mjs','./manifest.webmanifest'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('naap-workbook-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  if(new URL(event.request.url).pathname.startsWith('/api/')) return;
  if(event.request.method!=='GET' || new URL(event.request.url).origin!==self.location.origin) return;
  const route = new URL(event.request.url);
  const p=route.searchParams;
  const book = ['/book','/book.html'].includes(route.pathname) || p.has('check') ||
    p.get('whatsapp')==='setup' || p.get('practice')==='1' || p.get('book')==='1';
  // Network first: a reload sees the current prototype. The cached shell is
  // only a fallback; browser speech recognition can still require internet.
  event.respondWith(fetch(event.request).then(response=>{
    if(response.ok){const saved=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,saved));}
    return response;
  }).catch(()=>caches.match(event.request).then(cached=>cached || (event.request.mode==='navigate'?caches.match(book?'./book.html':'./index.html'):Response.error()))));
});
