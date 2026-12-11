const V = 'n77-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/')) {
    e.respondWith(fetch(r).catch(() => new Response(JSON.stringify({ok:false,error:'OFFLINE'}), {
      status: 503, headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}
    })));
    return;
  }
  e.respondWith(fetch(r).then(res => {
    if (res.ok && r.mode === 'navigate') {
      const cp = res.clone();
      caches.open(V).then(c => c.put('./index.html', cp));
    }
    return res;
  }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
