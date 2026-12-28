// Immer zuerst aus dem Netz, damit neue Versionen sofort da sind. Ohne Netz hilft die letzte Kopie.
const C = "entwurfstisch";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => { const c = await caches.open(C); try { const r = await fetch(e.request); if (r.ok) { if (e.request.url.endsWith("modelle/index.json")) { const l = await r.clone().json(); for (const k of await c.keys()) { const m = k.url.match(/modelle\/([^/]+)\//); if (m && !l.some(x => x.id === m[1])) await c.delete(k); } } await c.put(e.request, r.clone()); } return r; } catch (f) { return (await c.match(e.request, { ignoreSearch: true })) ?? Promise.reject(f); } })());
});
