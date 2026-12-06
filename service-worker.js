// RestoSmart : service worker. Changez V (v1 -> v2...) à chaque mise à jour du site pour forcer le rafraîchissement.
const V = "restosmart-v2", IMG = "restosmart-img";
const STATIC = ["./", "index.html", "style.css", "app.js", "menu-data.js", "firebase-config.js", "manifest.json", "admin-login.html", "staff.js", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"];
const OFFLINE = '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;text-align:center;padding:48px 20px"><h2 style="color:#FF6B00">RestoSmart</h2><p style="font-size:20px">Pas de connexion, vérifiez votre connexion et réessayez.</p><button onclick="location.reload()" style="padding:16px 28px;font-size:18px;border:0;border-radius:14px;background:#FF6B00;color:#fff">Réessayer</button></body></html>';

self.addEventListener("install", e => {
  // Un fichier manquant (ex : icône pas encore ajoutée) ne bloque pas l'installation
  e.waitUntil(caches.open(V).then(c => Promise.all(STATIC.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Page (y compris ?table=...&code=... : la page est la même, c'est app.js qui lit l'adresse) : réseau d'abord, sinon cache, sinon message
async function page(r) {
  const c = await caches.open(V);
  try {
    const net = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(no, 4000))]);
    if (net.ok) c.put(new URL(r.url).pathname.endsWith("admin-login.html") ? "admin-login.html" : "index.html", net.clone());
    return net;
  } catch (_) {
    return (await c.match(new URL(r.url).pathname.endsWith("admin-login.html") ? "admin-login.html" : "index.html")) || new Response(OFFLINE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}
// Fichiers du site (css, js) : réseau d'abord (3 s), sinon cache => toujours à jour, et ça marche hors ligne
async function files(r) {
  const c = await caches.open(V);
  try {
    const net = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(no, 3000))]);
    if (net.ok) c.put(r, net.clone());
    return net;
  } catch (_) { return (await c.match(r)) || new Response("", { status: 504 }); }
}
// Bibliothèques versionnées (Firebase, QR) : cache d'abord, mise à jour en arrière-plan
async function libs(r) {
  const c = await caches.open(V), hit = await c.match(r);
  const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || new Response("", { status: 504 });
}
// Photos des plats : cache d'abord (affichage immédiat), 150 images maximum
async function images(r) {
  const c = await caches.open(IMG), hit = await c.match(r);
  if (hit) return hit;
  try {
    const res = await fetch(r);
    if (res.ok || res.type === "opaque") { c.put(r, res.clone()); c.keys().then(k => { if (k.length > 150) c.delete(k[0]); }); }
    return res;
  } catch (_) { return Response.error(); }
}
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (r.mode === "navigate") return e.respondWith(page(r));
  if (u.origin === location.origin) return e.respondWith(r.destination === "image" ? images(r) : files(r));
  if ((u.hostname === "www.gstatic.com" && u.pathname.includes("/firebasejs/")) || u.hostname === "cdnjs.cloudflare.com") return e.respondWith(libs(r));
  if (r.destination === "image") return e.respondWith(images(r));
  // Tout le reste (Firestore, connexion) n'est PAS touché : les données du menu sont gardées par le cache Firestore (voir firebase-config.js)
});
