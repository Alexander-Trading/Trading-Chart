// Netz zuerst, Cache nur als Rückfall (offline). Kursdaten werden nie gecacht.
const C = 'chartwerk-v39';
const SHELL = ['./', 'index.html', 'js/indicators.js', 'js/core.js', 'js/history.js', 'js/draw.js', 'js/liq.js', 'js/cycle.js', 'js/p2v.js', 'js/ui.js', 'js/swipe.js', 'js/pane-tap.js', 'js/workspace.js', 'js/dropbox-sync.js', 'js/workspace.css', 'lib/lightweight-charts.standalone.production.js', 'manifest.webmanifest', 'icons/icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // OAuth return URLs contain one-time codes: never cache or persist them.
  if (u.searchParams.has('code') || u.searchParams.has('error') || u.searchParams.has('state')) {
    e.respondWith(fetch(e.request,{cache:'no-store',referrerPolicy:'no-referrer'}).catch(()=>caches.match('index.html'))); return;
  }
  // immer beim Server nachfragen, damit neue Versionen sofort ankommen (GitHub cacht sonst bis zu 10 Minuten)
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
