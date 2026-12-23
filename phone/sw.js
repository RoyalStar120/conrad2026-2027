// Offline support for the phone demo: network first (so updates show), cached copy when offline.
// Caches only this site's own files. No data is collected or sent anywhere.
const CACHE = 'scamdog-phone-v5';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  '../src/ui/app.css', '../src/phone/phone.css', '../src/call/screens.js', '../assets/fonts/instrument-sans.woff2', '../src/phone/app.js', '../src/phone/session.js',
  '../src/engine/risk.js', '../src/engine/history.js', '../src/engine/randompay.js', '../src/engine/flow.js', '../src/ui/format.js', '../src/ui/mascot.js', '../assets/mark.svg',
  '../data/customer.json', '../data/riskConfig.json', '../data/bankRules.json', '../data/stateRules.json', '../data/scamScript.json',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/live/')) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { if (!res.ok) return res; const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
