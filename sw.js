/* Pages come from the network first, so new versions show at once. Libraries are kept for offline use. */
const PAGE='page-1.1.0',LIB='lib-1',CORE=['./','manifest.webmanifest','icon-192.png','vendor/red-hat-text.woff2','vendor/red-hat-display.woff2'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(PAGE).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'no-cache'})))))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==PAGE&&n!==LIB).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('version.json'))return;
 if(u.pathname.includes('/vendor/'))return e.respondWith(caches.open(LIB).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request).then(r=>{if(r.ok)c.put(u.pathname,r.clone());return r})));
 const nav=e.request.mode==='navigate';
 e.respondWith(fetch(nav?new Request(u.href,{cache:'no-cache'}):e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(PAGE).then(c=>c.put(nav?'./':u.pathname,k))}return r}).catch(()=>caches.match(nav?'./':e.request,{ignoreSearch:true}).then(r=>r||Response.error())))});
