// Immer zuerst aus dem Netz, damit neue Versionen sofort da sind. Ohne Netz hilft die letzte Kopie.
// Modellpakete heißen nach ihrem Inhalt und ändern sich nie, die kommen direkt aus der Kopie. Sie bleiben verschlüsselt.
const C = "entwurfstisch";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => { const c = await caches.open(C);
    if (/\/daten\/[0-9a-f]{32}\.bin$/.test(e.request.url)) { const k = await c.match(e.request); if (k) return k; }
    try { const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()); return r; }
    catch (f) { return (await c.match(e.request, { ignoreSearch: true })) ?? Promise.reject(f); } })());
});
