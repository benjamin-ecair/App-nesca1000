// Fichiers de l'appli : toujours le réseau d'abord, la copie locale seulement
// si le réseau est absent ou trop lent. Une nouvelle version arrive donc seule,
// sans numéro à changer ici. Les données (Firestore) ne passent pas par ce cache.
const CACHE = 'appli';
const SDK = 'https://www.gstatic.com/firebasejs/';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (request.url.startsWith(SDK)) return e.respondWith(copieDAbord(request));
  // « /__/ » sert à la connexion Google : ne jamais l'intercepter.
  if (url.origin === location.origin && !url.pathname.startsWith('/__/')) {
    e.respondWith(reseauDAbord(e, request));
  }
});

// Le SDK Firebase a sa version dans l'adresse : il ne change jamais.
async function copieDAbord(request) {
  const cache = await caches.open(CACHE);
  const copie = await cache.match(request.url);
  if (copie) return copie;
  const reponse = await fetch(request);
  if (reponse.ok) await cache.put(request.url, reponse.clone());
  return reponse;
}

async function reseauDAbord(e, request) {
  const cache = await caches.open(CACHE);
  const cle = request.mode === 'navigate' ? '/' : request.url;
  const reseau = fetch(request, { cache: 'no-cache' }).then(async (r) => {
    if (r.ok) await cache.put(cle, r.clone());
    return r;
  });
  e.waitUntil(reseau.catch(() => {}));
  const copie = await cache.match(cle);
  if (!copie) return reseau;
  const delai = new Promise((ok) => setTimeout(ok, 4000, copie));
  return Promise.race([reseau.catch(() => copie), delai]);
}
