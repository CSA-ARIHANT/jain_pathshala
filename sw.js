// Jain Pathshala service worker.
// RELEASE: har nayi release par sirf VERSION badal dein (jaise 'v3') — users ko apne aap update milega.
const VERSION='v25';
const V='jp-'+VERSION;
const SHELL=['./','index.html','parent-registration.html','parent-approvals.html','live-class.html','config.js','manifest.json','logo.png','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
// New version downloads in background; it waits until the page tells it to take over (SKIP_WAITING).
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))));});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin!==location.origin)return; // Supabase / CDN: straight to network
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));return res;}).catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(m=>{const f=fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));}return res;}).catch(()=>m);return m||f;}));
});
