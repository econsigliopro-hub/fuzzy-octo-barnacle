const CACHE = 'noobs-v45';
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll([
    './','./index.html','./styles.css','./app.js','./manifest.json','./logo.png','./favicon.png','./apple-touch-icon.png'
  ])));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{e.waitUntil(clients.claim());});
self.addEventListener('fetch',e=>{
  e.respondWith(caches.match(e.request).then(r=> r || fetch(e.request).then(resp=>{
    const copy = resp.clone();
    caches.open(CACHE).then(c=> c.put(e.request, copy));
    return resp;
  })).catch(()=>caches.match('./index.html')));
});
