import * as THREE from "three";
import { MeshBVH, acceleratedRaycast } from "three-mesh-bvh";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const STIFTE = { aendern: ["#d8232f", "Ändern"], neu: ["#1560e8", "Neu hier"], lassen: ["#118a45", "So lassen"] };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rund = x => Math.round(x * 1000) / 1000;
const zahl = (r, v) => `${String(v).replace(".", ",")} ${r.einheit}`;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

// ---------- Bühne ----------
const leinwand = $("#bild"), renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const szene = new THREE.Scene(); szene.background = new THREE.Color("#d5dfda");
const kamera = new THREE.PerspectiveCamera(24, 1, 5, 2000); kamera.up.set(0, 0, 1);
szene.add(new THREE.HemisphereLight("#ffffff", "#a9b8b0", 1.7));
const sonne = new THREE.DirectionalLight("#fff6e8", 2.3); sonne.position.set(-70, -80, 130); sonne.castShadow = true;
sonne.shadow.mapSize.set(2048, 2048); Object.assign(sonne.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 20, far: 320 }); sonne.shadow.radius = 4; sonne.shadow.normalBias = .15; szene.add(sonne);
{ // Schneidematte mit 10-mm-Raster
  const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d");
  x.fillStyle = "#d5dfda"; x.fillRect(0, 0, 1024, 1024); x.strokeStyle = "#b9cac2"; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 1024); x.moveTo(0, i * 128); x.lineTo(1024, i * 128); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.CircleGeometry(200, 96), new THREE.MeshBasicMaterial({ map: t })); m.position.z = -.06; szene.add(m);
  const s = new THREE.Mesh(new THREE.CircleGeometry(200, 64), new THREE.ShadowMaterial({ opacity: .2 })); s.position.z = -.03; s.receiveShadow = true; szene.add(s);
}
let M, F, roh, basis, neuZeichnen = true;
const jetzt = new THREE.Group(), vorher = new THREE.Group(), tinte = new THREE.Group(); szene.add(jetzt, vorher, tinte); vorher.visible = false;
const netze = {}, alte = {}, schicht = { value: 0 };
const Z = { v: 0, werte: {}, farben: {}, fertig: {}, striche: [], notizen: [], ton: {}, tonBlicke: [], nr: 1, text: "" };
const FORMEN = { kratzen: -1, auftragen: 1, glaetten: 0, holen: 0 };
let werkzeug = "aendern", spitze = 2, faerbeTon = false, vergleich = false, echt = false, technikAn = false, fingerMalt = false, pxMm = +localStorage.getItem("et_pxmm") || 132 / 25.4;
const zeichne = () => { neuZeichnen = true; };

// ---------- Blick: Finger dreht, zwei Finger zoomen und schieben ----------
const blick = { ziel: new THREE.Vector3(), az: -.45, el: .5, d: 240 };
function setzeKamera(b = blick) {
  const c = Math.cos(b.el); kamera.position.set(b.ziel.x + b.d * c * Math.sin(b.az), b.ziel.y - b.d * c * Math.cos(b.az), b.ziel.z + b.d * Math.sin(b.el)); kamera.lookAt(b.ziel); kamera.updateMatrixWorld(); zeichne();
}
const hoehe = () => leinwand.clientHeight, halb = Math.tan(THREE.MathUtils.degToRad(12));
function passend() { const b = innerWidth, seite = b > 1100 ? 490 : 190, w = Math.max(220, (vergleich ? b / 2 - 60 : b - seite)), h = hoehe() - 230; return M.radius * 2 * hoehe() / (2 * halb) / Math.min(w, h) * 1.02; }
function echteGroesse(an) { echt = an; $("#echtinfo").hidden = !an; $('[data-sicht="echt"]').setAttribute("aria-pressed", an); if (an) blick.d = hoehe() / pxMm / (2 * halb); else blick.d = passend(); setzeKamera(); }
let flug;
function fliege(z) { const a = { ...blick, ziel: blick.ziel.clone() }, t0 = performance.now(), ruhig = matchMedia("(prefers-reduced-motion:reduce)").matches; cancelAnimationFrame(flug);
  let da = z.az - a.az; da = Math.atan2(Math.sin(da), Math.cos(da));
  const s = () => { const t = ruhig ? 1 : Math.min(1, (performance.now() - t0) / 420), k = 1 - (1 - t) ** 3; blick.az = a.az + da * k; blick.el = a.el + (z.el - a.el) * k; blick.d = a.d + (z.d - a.d) * k; blick.ziel.lerpVectors(a.ziel, z.ziel, k); setzeKamera(); if (t < 1) flug = requestAnimationFrame(s); }; s(); }
const merkeBlick = () => ({ az: +blick.az.toFixed(3), el: +blick.el.toFixed(3), d: +blick.d.toFixed(1), ziel: blick.ziel.toArray().map(v => +v.toFixed(2)) });

const finger = new Map(); let strich = null, stiftBis = 0;
function schiebe(dx, dy) { const s = 2 * halb * blick.d / hoehe(), r = new THREE.Vector3().setFromMatrixColumn(kamera.matrixWorld, 0), u = new THREE.Vector3().setFromMatrixColumn(kamera.matrixWorld, 1);
  blick.ziel.addScaledVector(r, -dx * s).addScaledVector(u, dy * s); blick.ziel.clampLength(0, 90); }
leinwand.addEventListener("pointerdown", e => {
  e.preventDefault(); if (document.activeElement !== document.body) document.activeElement.blur(); cancelAnimationFrame(flug);
  const stift = e.pointerType === "pen" || (e.pointerType === "mouse" && e.button === 0) || (fingerMalt && e.pointerType === "touch" && !finger.size);
  if (e.pointerType === "touch" && !fingerMalt && (strich || performance.now() < stiftBis)) return;   // Handballen
  try { leinwand.setPointerCapture(e.pointerId); } catch { }
  if (heftet) { const h = treffer(e); if (h) { Object.assign(heftet, { p: { teil: h.teil, f: h.f, b: h.b }, zone: h.zone }); sichern(); fotoSichern(heftet); heftet = null; stiftBis = performance.now() + 350; $("#toast").hidden = true; zeichne(); return; } }
  if (stift) { const h = treffer(e); if (h) { finger.clear(); beginne(e, h); return; } if (e.pointerType === "pen") return; }   // der Stift dreht nie
  if (strich?.id !== undefined && fingerMalt) { brichAb(); }
  finger.set(e.pointerId, [e.clientX, e.clientY]);
});
leinwand.addEventListener("pointermove", e => {
  if (strich && e.pointerId === strich.id) { const l = e.getCoalescedEvents?.() ?? []; for (const q of l.length ? l : [e]) weiter(q); return; }
  const p = finger.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1];
  if (finger.size === 1) { blick.az -= dx * .0075; blick.el = Math.min(1.54, Math.max(-1.3, blick.el + dy * .0075)); }
  else { const o = [...finger].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (!echt && a > 5) blick.d = Math.min(700, Math.max(45, blick.d * a / Math.max(b, 5))); schiebe(dx / 2, dy / 2); }
  finger.set(e.pointerId, [e.clientX, e.clientY]); setzeKamera();
});
const ende = e => { finger.delete(e.pointerId); if (strich && e.pointerId === strich.id) beende(e.type === "pointercancel"); };
leinwand.addEventListener("pointerup", ende); leinwand.addEventListener("pointercancel", ende);
leinwand.addEventListener("wheel", e => { e.preventDefault(); if (!echt) { blick.d = Math.min(700, Math.max(45, blick.d * Math.exp(e.deltaY * .0012))); setzeKamera(); } }, { passive: false });
for (const n of ["touchstart", "touchmove", "gesturestart"]) leinwand.addEventListener(n, e => e.preventDefault(), { passive: false });

// ---------- Treffer auf dem Modell ----------
const strahl = new THREE.Raycaster(), ndc = new THREE.Vector2(); strahl.firstHitOnly = true;
function treffer(e) {
  let x = e.clientX, b = innerWidth; if (vergleich) { b /= 2; x -= b; if (x < 0) return null; }
  ndc.set(x / b * 2 - 1, 1 - e.clientY / hoehe() * 2); strahl.setFromCamera(ndc, kamera);
  const h = strahl.intersectObjects(M.teile.filter(t => t.malbar !== false).map(t => netze[t.id]), false)[0]; if (!h) return null;
  const g = h.object, p = h.point.clone(), l = g.worldToLocal(p.clone()), i = h.faceIndex, a = ecken(g, i), k = new THREE.Vector3();
  THREE.Triangle.getBarycoord(l, ...a, k); if (!isFinite(k.x)) return null;
  // Für Zonen zählt die Lage im unverformten Modell
  const u = g.userData.ruhe, ix = g.geometry.index.array, q = [0, 1, 2].map(j => [0, 1, 2].reduce((s, m) => s + u[ix[i * 3 + m] * 3 + j] * [k.x, k.y, k.z][m], 0));
  return { teil: g.name, f: i, b: [k.x, k.y], zone: F.zone(g.name, ...q), technik: F.technik(g.name, ...q) };
}
function ecken(g, i) { const p = g.geometry.attributes.position, ix = g.geometry.index.array; return [0, 1, 2].map(m => new THREE.Vector3().fromBufferAttribute(p, ix[i * 3 + m])); }
const nA = new THREE.Vector3(), nB = new THREE.Vector3(), nC = new THREE.Vector3();
function ort(p) { // Punkt haftet an seinem Dreieck, auch wenn sich die Form ändert
  const g = netze[p.teil], e = ecken(g, p.f), w = [p.b[0], p.b[1], 1 - p.b[0] - p.b[1]], ix = g.geometry.index.array, N = g.geometry.attributes.normal;
  const o = e[0].multiplyScalar(w[0]).addScaledVector(e[1], w[1]).addScaledVector(e[2], w[2]).applyMatrix4(g.matrixWorld);
  nA.fromBufferAttribute(N, ix[p.f * 3]); nB.fromBufferAttribute(N, ix[p.f * 3 + 1]); nC.fromBufferAttribute(N, ix[p.f * 3 + 2]);
  return { o, n: nA.clone().multiplyScalar(w[0]).addScaledVector(nB, w[1]).addScaledVector(nC, w[2]).transformDirection(g.matrixWorld) };
}

// ---------- Malen ----------
const gesperrt = z => Z.fertig[z];
const zoneName = z => M.zonen.find(q => q.id === z)?.name ?? z;
function beginne(e, h) {
  if (werkzeug === "weg") { strich = { id: e.pointerId, weg: true, vor: schnappschuss() }; radiere(e); return; }
  if (gesperrt(h.zone)) { toast(`„${zoneName(h.zone)}“ ist als fertig abgehakt.`); return; }
  if (werkzeug in FORMEN) return formeAn(e, h);
  if (h.technik) toast(h.technik + " Dein Wunsch kommt trotzdem mit.");
  if (werkzeug === "notiz") { merke(); const n = { nr: Z.nr++, p: { teil: h.teil, f: h.f, b: h.b }, zone: h.zone, technik: !!h.technik, text: "", blick: merkeBlick() }; Z.notizen.push(n); strich = { id: e.pointerId, notiz: n }; pins(); return; }
  const s = { nr: Z.nr++, art: werkzeug, zone: h.zone, technik: !!h.technik, blick: merkeBlick(), punkte: [] };
  strich = { id: e.pointerId, s, vor: schnappschuss(s.nr), x: -99, y: -99, m: new THREE.Mesh(new THREE.BufferGeometry(), stoffe[s.art]), o: [] }; strich.m.userData.nr = s.nr; tinte.add(strich.m); punkt(e, h);
}
function punkt(e, h) {
  const s = strich.s, p = { teil: h.teil, f: h.f, b: h.b.map(v => +v.toFixed(3)), d: +(e.pointerType === "pen" ? Math.min(1, .35 + e.pressure * 1.1) : .7).toFixed(2) }, q = ort(p), l = strich.o.at(-1);
  if (l && l.o.distanceTo(q.o) > 5) { s.punkte.push(null); strich.o.push(null); }
  s.punkte.push(p); strich.o.push({ ...q, d: p.d }); strich.x = e.clientX; strich.y = e.clientY; if (h.technik) s.technik = true;
}
function weiter(e) {
  if (strich.notiz) return;
  if (strich.ton) return formeWeiter(e);
  if (strich.weg) return radiere(e);
  if (Math.hypot(e.clientX - strich.x, e.clientY - strich.y) < 2.5) return;
  const h = treffer(e); if (!h || gesperrt(h.zone)) { if (strich.o.at(-1)) { strich.s.punkte.push(null); strich.o.push(null); } return; }
  punkt(e, h); strich.offen = true; zeichne();
}
function beende(abbruch) {
  stiftBis = performance.now() + 350; const s = strich; strich = null;
  if (s.notiz) return oeffneNotiz(s.notiz);
  if (s.ton) return formeEnde(s);
  if (s.weg) { if (s.weg === "ja") { rueck.push(s.vor); wieder.length = 0; sichern(); } knoepfe(); return; }
  if (abbruch && s.s.punkte.length < 4) { tinte.remove(s.m); s.m.geometry.dispose(); return zeichne(); }
  rueck.push(s.vor); wieder.length = 0; Z.striche.push(s.s); band(s.m, s.o); sichern(); knoepfe(); zeichne();
}
function brichAb() { if (strich?.ton) { formeEnde(strich); } if (strich?.m) { tinte.remove(strich.m); } strich = null; zeichne(); }
function radiere(e) {
  let x = e.clientX, b = innerWidth, versatz = 0; if (vergleich) { b /= 2; versatz = b; }
  const nah = p => { const v = ort(p).o.project(kamera); return Math.hypot((v.x + 1) / 2 * b + versatz - x, (1 - v.y) / 2 * hoehe() - e.clientY) < 14; };
  const h = treffer(e); if (!h) return;
  const i = Z.striche.findIndex(s => !gesperrt(s.zone) && s.punkte.some(p => p && p.teil === h.teil && nah(p)));
  if (i >= 0) { Z.striche.splice(i, 1); strich.weg = "ja"; tinteNeu(); }
}
const stoffe = Object.fromEntries(Object.entries(STIFTE).map(([k, [f]]) => [k, new THREE.MeshBasicMaterial({ color: f, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })]));
function band(m, pts) { // Farbband auf der Oberfläche, Breite nach Stiftdruck
  const pos = [], idx = [], vor = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3();
  const kreis = (p, r) => { const a = pos.length / 3, u = t.set(0, 0, 1).cross(p.n).lengthSq() > .01 ? t.normalize().clone() : new THREE.Vector3(1, 0, 0), v = p.n.clone().cross(u), c = p.o.clone().addScaledVector(p.n, .09); pos.push(...c.toArray()); for (let i = 0; i < 10; i++) { const w = i * Math.PI / 5; pos.push(...c.clone().addScaledVector(u, r * Math.cos(w)).addScaledVector(v, r * Math.sin(w)).toArray()); idx.push(a, a + 1 + i, a + 1 + (i + 1) % 10); } };
  for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (!p) continue; const r = .16 + .3 * p.d, l = pts[i - 1], n = pts[i + 1];
    kreis(p, r); if (!l) continue; const rl = .16 + .3 * l.d; vor.subVectors(p.o, l.o); if (vor.lengthSq() < 1e-8) continue;
    const a = pos.length / 3; for (const [x, w] of [[l, rl], [p, r]]) { q.crossVectors(x.n, vor).normalize(); for (const s of [1, -1]) pos.push(...x.o.clone().addScaledVector(x.n, .09).addScaledVector(q, s * w).toArray()); } idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); m.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); m.geometry.setIndex(idx);
}
function tinteNeu() { for (const m of [...tinte.children]) { m.geometry.dispose(); tinte.remove(m); } for (const s of Z.striche) { const m = new THREE.Mesh(new THREE.BufferGeometry(), stoffe[s.art]); band(m, s.punkte.map(p => p && { ...ort(p), d: p.d })); tinte.add(m); } zeichne(); }

// ---------- Zurück und Vor, Sichern ----------
const rueck = [], wieder = [], FELDER = ["werte", "farben", "fertig", "striche", "notizen", "ton", "tonBlicke"];
const schnappschuss = () => JSON.stringify(FELDER.map(f => Z[f]));
const merke = () => { rueck.push(schnappschuss()); if (rueck.length > 60) rueck.shift(); wieder.length = 0; };
function lese(t) { JSON.parse(t).forEach((v, i) => { Z[FELDER[i]] = v; }); tonLaden(); hinweis(); allesNeu(); sichern(); }
$("#zurueck").onclick = () => { if (rueck.length) { wieder.push(schnappschuss()); lese(rueck.pop()); } };
$("#vor").onclick = () => { if (wieder.length) { rueck.push(schnappschuss()); lese(wieder.pop()); } };
function knoepfe() { $("#zurueck").disabled = !rueck.length; $("#vor").disabled = !wieder.length; $$("[data-werkzeug]").forEach(b => b.setAttribute("aria-pressed", b.dataset.werkzeug === werkzeug)); $("#spitze").hidden = !(werkzeug in FORMEN); $$("[data-spitze]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.spitze === spitze)); }
let schluessel, uhr; const sichern = () => { clearTimeout(uhr); Z.offen = true; uhr = setTimeout(speichere, 250); };
function speichere() { if (!schluessel) return; try { localStorage.setItem(schluessel, JSON.stringify(Z)); } catch { toast("Der Speicher ist voll. Schick deine Wünsche am besten jetzt ab."); } }
addEventListener("pagehide", speichere); addEventListener("visibilitychange", () => document.hidden && speichere());

// ---------- Modell ----------
function stoff(farbe) {
  const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: .92 });
  m.onBeforeCompile = s => { s.uniforms.uSchicht = schicht;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vHoehe;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHoehe = (modelMatrix * vec4(position, 1.)).z;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vHoehe; uniform float uSchicht;").replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { float p = vHoehe / .16, w = fwidth(p), a = uSchicht * (1. - smoothstep(.35, 1.1, w)); normal = normalize(normal + a * .38 * sin(6.28318 * p) * (viewMatrix * vec4(0., 0., 1., 0.)).xyz); diffuseColor.rgb *= 1. - a * .13 * (.5 - .5 * cos(6.28318 * p)); }`); };
  return m;
}
function baue(gruppe, ziel) { for (const t of M.teile) { const n = roh.netze[t.id], g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(n.idx, 1)); g.setAttribute("position", new THREE.BufferAttribute(n.pos ? n.pos.slice() : new Float32Array(n.n * 3), 3));
  const m = new THREE.Mesh(g, stoff(t.fest ?? "#fff")); m.name = t.id; m.castShadow = m.receiveShadow = t.malbar !== false; gruppe.add(m); ziel[t.id] = m; } }
function forme(ziel, alt) { const f = F.forme(roh, Z.werte, alt);
  for (const t of M.teile) { const m = ziel[t.id], g = m.geometry, a = g.attributes.position, u = m.userData; let q = f[t.id];
    if (q.pos && q.pos === u.quelle) q = { ...q, pos: null }; else if (q.pos) u.quelle = q.pos;      // unverändertes Feld: nichts neu rechnen
    if (q.skala) { m.scale.set(...q.skala); m.position.set(...q.ort); } m.updateMatrixWorld();
    if (q.pos || !u.basis) { if (q.pos) a.array.set(q.pos); a.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); u.ruhe ??= a.array.slice(); u.basis = a.array.slice(); u.normalen = g.attributes.normal.array.slice(); }
    if (alt) continue; if (!g.boundsTree) g.boundsTree = new MeshBVH(g); else if (q.pos) g.boundsTree.refit(); }
  if (!alt) for (const t of M.teile) tonAuf(t.id); }

// ---------- Formen wie Ton: jeder Punkt wandert entlang seiner Normalen, d in mm (minus = tiefer) ----------
const ton = {};   // Teil → Float32Array
function tonLaden() { for (const t of M.teile) { const n = roh.netze[t.id]; if (!n.tief) continue; const d = ton[t.id] = new Float32Array(netze[t.id].geometry.attributes.position.count), s = Z.ton[t.id]; if (!s) continue;
  const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)), q = new Int16Array(b.buffer); for (let i = 0; i < q.length; i++) d[i] = q[i] / 1000; } }
function tonMerken(id) { const d = ton[id]; if (!d.some(v => Math.abs(v) > .004)) { delete Z.ton[id]; return; } const n = roh.netze[id].tief.length, q = new Int16Array(n); for (let i = 0; i < n; i++) q[i] = Math.round(d[i] * 1000); const b = new Uint8Array(q.buffer); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); Z.ton[id] = btoa(s); }
function tonAuf(id) {
  const m = netze[id], n = roh.netze[id], d = ton[n.folgt ?? id], u = m.userData; if (!d) return;
  if (!d.some(Boolean) && !u.geformt) return; u.geformt = d.some(Boolean);
  const p = m.geometry.attributes.position, k = 1 / m.scale.x, N = n.folgt ? netze[n.folgt].userData.normalen : u.normalen;
  for (let i = 0; i < p.count; i++) { const j = n.nah ? n.nah[i] : i, v = d[j] * k; for (let x = 0; x < 3; x++) p.array[i * 3 + x] = u.basis[i * 3 + x] + N[j * 3 + x] * v; }
  p.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.boundsTree?.refit();
}
const nachbarn = {}; function nachbar(id) { return nachbarn[id] ??= (() => { const g = netze[id].geometry, ix = g.index.array, n = g.attributes.position.count, ab = new Uint32Array(n + 1); for (const i of ix) ab[i + 1] += 2; for (let i = 0; i < n; i++) ab[i + 1] += ab[i]; const z = ab.slice(), l = new Uint32Array(ab[n]); for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const v = ix[i + k]; l[z[v]++] = ix[i + (k + 1) % 3]; l[z[v]++] = ix[i + (k + 2) % 3]; } return { ab, l }; })(); }
function formeAn(e, h) {
  if (h.technik) { toast(h.technik); return; }
  strich = { id: e.pointerId, ton: werkzeug, teile: new Set(), vor: schnappschuss(), start: {}, x: -99, y: -99 }; formeWeiter(e, h);
}
function formeWeiter(e, h) {
  if (Math.hypot(e.clientX - strich.x, e.clientY - strich.y) < 2) { if (e.pointerType !== "pen" || Math.abs(e.pressure - strich.druck) < .03) return; }
  h ??= treffer(e); if (!h || gesperrt(h.zone) || !ton[h.teil]) return; strich.x = e.clientX; strich.y = e.clientY; strich.druck = e.pressure;
  const druck = e.pointerType === "pen" ? Math.min(1, Math.max(.03, e.pressure)) : .45, m = netze[h.teil], u = m.userData, n = roh.netze[h.teil], d = ton[h.teil], S = strich.start[h.teil] ??= d.slice();
  const q = ort(h), k = 1 / m.scale.x, c = m.worldToLocal(q.o.clone()), r = spitze * k, r2 = r * r, P = m.geometry.attributes.position.array, N = u.normalen, rn = q.n, R = u.ruhe, art = strich.ton, soll = Math.min(2.6, spitze * .95) * druck ** 1.35;
  const { ab, l } = art === "glaetten" ? nachbar(h.teil) : {}, neu = [], zu = Object.values(Z.fertig).some(Boolean); let stoss = 0;
  for (let i = 0; i < n.tief.length; i++) {
    const x = P[i * 3] - c.x, y = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z, a = x * x + y * y + z * z; if (a > r2) continue;
    if (N[i * 3] * rn.x + N[i * 3 + 1] * rn.y + N[i * 3 + 2] * rn.z < -.1) continue;                    // nicht durch dünne Stellen greifen
    if (zu && gesperrt(F.zone(h.teil, R[i * 3], R[i * 3 + 1], R[i * 3 + 2]))) continue;
    const w = (1 - a / r2) ** 2; let v = d[i];
    if (art === "kratzen") v = Math.min(v, S[i] - soll * w); else if (art === "auftragen") v = Math.max(v, S[i] + soll * w); else if (art === "holen") v -= v * w * Math.min(1, druck * 1.2);
    else { let gx = 0, gy = 0, gz = 0; const o = ab[i], b = ab[i + 1]; for (let j = o; j < b; j++) { const t = l[j] * 3; gx += P[t]; gy += P[t + 1]; gz += P[t + 2]; } const c2 = b - o || 1; v += ((gx / c2 - P[i * 3]) * N[i * 3] + (gy / c2 - P[i * 3 + 1]) * N[i * 3 + 1] + (gz / c2 - P[i * 3 + 2]) * N[i * 3 + 2]) / k * w * Math.min(.9, .25 + druck); }
    const g = Math.max(-n.tief[i], Math.min(n.hoch[i], v)); if (w > .5 && Math.abs(g - v) > .05 && (art === "kratzen" || art === "auftragen")) stoss++;
    neu.push(i, g);
  }
  for (let i = 0; i < neu.length; i += 2) d[neu[i]] = neu[i + 1];
  if (stoss > 2 && !strich.gesagt) { strich.gesagt = true; toast(F.formgrenze(h.teil, art === "kratzen")); }
  strich.teile.add(h.teil); planeTon(h.teil);
}
const tonOffen = new Set(); function planeTon(id) { tonOffen.add(id); zeichne(); }
function tonZeichnen() { for (const id of tonOffen) for (const t of M.teile) if (t.id === id || roh.netze[t.id].folgt === id) tonAuf(t.id); tonOffen.clear(); if (faerbeTon) tonFarbe(true); }
function formeEnde(s) { tonZeichnen(); for (const id of s.teile) tonMerken(id); if (!s.teile.size) return; const b = merkeBlick(), r = richtung(b); Z.tonBlicke = Z.tonBlicke.filter(q => richtung(q).dot(r) < .9).slice(-3); Z.tonBlicke.push(b); rueck.push(s.vor); if (rueck.length > 60) rueck.shift(); wieder.length = 0; tinteNeu(); knoepfe(); sichern(); }
// Für die Bilder beim Abschicken: Ausgekratztes blau, Aufgetragenes orange
function tonFarbe(an) { for (const id in ton) { const m = netze[id], d = ton[id], c = new Float32Array(d.length * 3).fill(1); if (an) for (let i = 0; i < d.length; i++) { const w = Math.min(1, Math.abs(d[i]) / .5), z = d[i] < 0 ? [.25, .6, 2.1] : [2.1, .95, .2]; for (let x = 0; x < 3; x++) c[i * 3 + x] = 1 + (z[x] - 1) * w; } if (an) m.geometry.setAttribute("color", new THREE.BufferAttribute(c, 3)); else m.geometry.deleteAttribute("color"); m.material.vertexColors = an; m.material.needsUpdate = true; } if (!an) zeigeTechnik(); }
function tonText() { return M.teile.filter(t => Z.ton[t.id]).map(t => { let a = 0, b = 0; for (const v of ton[t.id]) { a = Math.min(a, v); b = Math.max(b, v); } const z = v => v.toFixed(1).replace(".", ","); return `Geformt (${zoneName(t.id)}): ` + [a < -.05 && `bis ${z(-a)} mm tiefer`, b > .05 && `bis ${z(b)} mm höher`].filter(Boolean).join(", "); }); }
function faerbe() { for (const t of M.teile) { if (t.farbe) { netze[t.id].material.color.set(Z.farben[t.farbe]); alte[t.id].material.color.set(M.farben.find(f => f.id === t.farbe).wert); } } zeichne(); }
function zeigeTechnik() { if (!technikAn) for (const id in ton) netze[id].geometry.deleteAttribute("color"); for (const t of M.teile) { if (t.malbar === false) continue; const m = netze[t.id]; if (technikAn && !m.geometry.attributes.color) { const u = m.userData.ruhe, c = new Float32Array(u.length); for (let i = 0; i < u.length; i += 3) c.set(F.technik(t.id, u[i], u[i + 1], u[i + 2]) ? [1.5, .45, .05] : [1, 1, 1], i); m.geometry.setAttribute("color", new THREE.BufferAttribute(c, 3)); } m.material.vertexColors = technikAn; m.material.needsUpdate = true; } zeichne(); }
function allesNeu() { forme(netze); faerbe(); tinteNeu(); regler(); farben(); zonen(); knoepfe(); }

// ---------- Tafel ----------
function regler() { $("#regler").innerHTML = M.regler.map(r => `<div class="regler ${gesperrt(r.zone) ? "zu" : ""}"><label for="r_${r.id}">${esc(r.name)}<output>${zahl(r, Z.werte[r.id])}</output></label><input type="range" id="r_${r.id}" min="${r.min}" max="${r.max}" step="${r.schritt}" value="${Z.werte[r.id]}" ${gesperrt(r.zone) ? "disabled" : ""}><div><span>${esc(r.links)}</span><span>${esc(r.rechts)}</span></div></div>`).join("");
  for (const r of M.regler) { const i = $("#r_" + r.id); let vor = null;
    i.oninput = () => { vor ??= schnappschuss(); const w = +i.value, probe = { ...Z.werte, [r.id]: w }; let gut = w;
      if (!F.geht(probe)) { const s = Math.sign(w - Z.werte[r.id]) * r.schritt; gut = Z.werte[r.id]; if (s) for (let x = rund(gut + s); s > 0 ? x <= w : x >= w; x = rund(x + s)) { if (!F.geht({ ...Z.werte, [r.id]: x })) break; gut = x; } i.value = gut; hinweis(F.grenze(r.id, { ...Z.werte, [r.id]: gut }, w)); } else hinweis();
      Z.werte[r.id] = gut; i.closest(".regler").querySelector("output").textContent = zahl(r, gut); planeForm(); };
    i.onchange = () => { if (vor && vor !== schnappschuss()) { rueck.push(vor); wieder.length = 0; } vor = null; tinteNeu(); knoepfe(); sichern(); }; } }
let geplant; function planeForm() { if (geplant) return; geplant = true; requestAnimationFrame(() => { geplant = false; forme(netze); tinteNeu(); }); }
function hinweis(g) { const h = $("#hinweis"); h.hidden = !g; if (!g) return; h.innerHTML = `<div>${esc(g.text)}</div>` + g.wege.map((w, i) => `<button data-i="${i}">${esc(w.text)}</button>`).join("");
  h.querySelectorAll("button").forEach(b => b.onclick = () => { const w = g.wege[b.dataset.i].werte, zu = M.regler.find(r => w[r.id] !== Z.werte[r.id] && gesperrt(r.zone)); if (zu) return toast(`„${zoneName(zu.zone)}“ ist als fertig abgehakt.`); merke(); Z.werte = w; hinweis(); allesNeu(); sichern(); }); }
function farben() { $("#farben").innerHTML = M.farben.map(f => `<div class="farbe">${esc(f.name)}<div>${f.auswahl.map(c => `<button style="background:${c}" data-f="${f.id}" data-c="${c}" aria-label="Farbe ${c}" aria-pressed="${Z.farben[f.id] === c}" ${gesperrt("farben") ? "disabled" : ""}></button>`).join("")}<input type="color" data-f="${f.id}" value="${Z.farben[f.id]}" aria-label="Eigene Farbe" ${gesperrt("farben") ? "disabled" : ""}></div></div>`).join("");
  $$("#farben button").forEach(b => b.onclick = () => { merke(); Z.farben[b.dataset.f] = b.dataset.c; faerbe(); farben(); knoepfe(); sichern(); });
  $$("#farben input").forEach(i => { let vor; i.oninput = () => { vor ??= schnappschuss(); Z.farben[i.dataset.f] = i.value; faerbe(); }; i.onchange = () => { if (vor) rueck.push(vor); vor = null; farben(); knoepfe(); sichern(); }; }); }
function zonen() { $("#zonen").innerHTML = M.zonen.map(z => `<label><input type="checkbox" value="${z.id}" ${Z.fertig[z.id] ? "checked" : ""}>${esc(z.name)}</label>`).join(""); $$("#zonen input").forEach(i => i.onchange = () => { merke(); Z.fertig[i.value] = i.checked; hinweis(); regler(); farben(); knoepfe(); sichern(); }); }
$("#klappe").onclick = e => { const b = e.currentTarget; b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") !== "true"); };

// ---------- Notizen ----------
let offen; function oeffneNotiz(n) { offen = n; stiftBis = performance.now() + 350; $("#notiztext").value = n.text; $("#d_notiz").returnValue = ""; $("#d_notiz").showModal(); }
$("#d_notiz").addEventListener("close", () => { const t = $("#notiztext").value.trim(); if ($("#d_notiz").returnValue === "weg" || !t) { if (offen.text) merke(); Z.notizen = Z.notizen.filter(n => n !== offen && n.nr !== offen.nr); } else offen.text = t; pins(); knoepfe(); sichern(); zeichne(); });
function pins() { const b = $("#pins"), l = [...Z.notizen, ...fotos.filter(f => f.p)]; while (b.children.length > l.length) b.lastChild.remove(); while (b.children.length < l.length) b.append(document.createElement("button"));
  const w = vergleich ? innerWidth / 2 : innerWidth, v = new THREE.Vector3();
  l.forEach((n, i) => { const e = b.children[i], q = ort(n.p); v.copy(kamera.position).sub(q.o).normalize(); const vorn = v.dot(q.n) > -.1; v.copy(q.o).project(kamera);
    if (n.bild) { if (e.dataset.f !== String(n.id)) { e.innerHTML = `<img src="${n.bild}" alt="Foto">`; e.dataset.f = n.id; } e.className = "foto"; e.onclick = () => fotoAuf(n); } else { delete e.dataset.f; e.className = ""; e.textContent = n.text || "…"; e.onclick = () => oeffneNotiz(n); }
    e.style.left = (v.x + 1) / 2 * w + (vergleich ? w : 0) + "px"; e.style.top = (1 - v.y) / 2 * hoehe() + "px"; e.style.opacity = vorn ? 1 : .3; }); }

// ---------- Fotos: bleiben auf dem Gerät (IndexedDB) und überdauern neue Versionen des Modells ----------
let fotos = [], foto_ = null, heftet = null;
const db = new Promise((ja, nein) => { const q = indexedDB.open("entwurfstisch", 1); q.onupgradeneeded = () => q.result.createObjectStore("fotos", { keyPath: "id" }); q.onsuccess = () => ja(q.result); q.onerror = () => nein(q.error); });
const laden_ = async (art, f) => { const t = (await db).transaction("fotos", art), q = f(t.objectStore("fotos")); return new Promise((ja, nein) => { t.oncomplete = () => ja(q.result); t.onerror = t.onabort = () => nein(t.error); }); };
const fotoSichern = f => laden_("readwrite", s => s.put(f)).catch(() => toast("Das Foto konnte nicht gespeichert werden. Schick deine Wünsche am besten jetzt ab."));
// Fotos gehören zu einer Fassung. Beim ersten Öffnen einer neuen Fassung kommen sie mit, ohne dort zu haften; die vorherige behält ihre.
async function fotosLaden(erste) { const m = M, da = f => f.modell === m.basis; let l = [];
  try { l = (await laden_("readonly", s => s.getAll())).filter(da).sort((a, b) => a.id - b.id); } catch { } if (M !== m) return;
  const vor = m.alt ? null : liste.find(e => e.von === m.basis)?.version, fremd = m.alt ? [] : l.filter(f => f.version !== m.version), ausVor = fremd.some(f => f.version === vor); fotos = l.filter(f => f.version === m.version); let n = 0;
  for (const f of fremd) {
    if (f.version === vor) { if (erste) { const k = { ...f, id: Date.now() + n++, version: m.version, p: null }; fotos.push(k); fotoSichern(k); } }
    else if (erste && !ausVor) { f.p = null; f.version = m.version; fotos.push(f); fotoSichern(f); }
    else laden_("readwrite", s => s.delete(f.id)).catch(() => { });
  } fotoKnopf(); zeichne(); }
const fotoKnopf = () => { $("#fotos").textContent = fotos.length ? `Fotos (${fotos.length})` : "Fotos"; };
async function bildAus(blob) { const u = URL.createObjectURL(blob); try { const b = new Image(); b.src = u; await b.decode(); return b; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } }
async function fotoDazu(dateien) { let n = 0; const neu = [...dateien].filter(d => d.type.startsWith("image/") || /\.(heic|jpe?g|png|webp)$/i.test(d.name ?? "")); if (!neu.length) return toast("Das ist kein Bild.");
  for (const d of neu) { if (fotos.length >= 24) { toast("Mehr als 24 Fotos passen nicht in eine Runde."); break; }
    try { const b = await bildAus(d), k = Math.min(1, 1600 / Math.max(b.naturalWidth, b.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(b.naturalWidth * k); c.height = Math.round(b.naturalHeight * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);   // neu gespeichert: Aufnahmeort und andere Metadaten fallen weg
      const f = { id: Date.now() + n++, modell: M.basis, version: M.version, bild: c.toDataURL("image/jpeg", .82), w: c.width, h: c.height, text: "", striche: [], p: null }; fotos.push(f); sichern(); await fotoSichern(f); } catch { toast("Dieses Bild lässt sich hier nicht öffnen."); } }
  fotoKnopf(); wand(); if (n === 1) fotoAuf(fotos.at(-1)); else if (n && !$("#d_fotos").open) $("#d_fotos").showModal(); }
function wand() { $("#wand").innerHTML = fotos.map((f, i) => `<button data-i="${i}"><img src="${f.bild}" alt=""><span>${esc(f.text || "Noch ohne Beschreibung")}</span>${f.p ? `<small>Gehört zu: ${esc(zoneName(f.zone))}</small>` : ""}</button>`).join(""); $$("#wand button").forEach(b => b.onclick = () => fotoAuf(fotos[b.dataset.i])); }
let fBild; async function fotoAuf(f) { foto_ = f; fBild = new Image(); fBild.src = f.bild; await fBild.decode(); const c = $("#f_bild"); c.width = f.w; c.height = f.h; $("#f_text").value = f.text; fotoMalen(c, f, fBild); $("#f_heften").textContent = f.p ? "Andere Stelle zeigen" : "Stelle am Modell zeigen"; if (!$("#d_foto").open) $("#d_foto").showModal(); }
function fotoMalen(c, f, b) { const x = c.getContext("2d"), s = Math.max(f.w, f.h) / 1000; x.drawImage(b, 0, 0, f.w, f.h); x.lineCap = x.lineJoin = "round"; for (const [farbe, breite] of [["#fff", 12], [STIFTE.aendern[0], 7]]) { x.strokeStyle = farbe; x.lineWidth = breite * s; for (const l of f.striche) { x.beginPath(); l.forEach(([u, v], i) => x[i ? "lineTo" : "moveTo"](u * f.w, v * f.h)); if (l.length === 1) x.lineTo(l[0][0] * f.w + .1, l[0][1] * f.h); x.stroke(); } } $("#f_strich").disabled = !f.striche.length; }
{ const c = $("#f_bild"); let l = null, id; const ort2 = e => { const r = c.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)]; };
  c.addEventListener("pointerdown", e => { if (l) return; e.preventDefault(); $("#f_text").blur(); try { c.setPointerCapture(e.pointerId); } catch { } id = e.pointerId; l = [ort2(e)]; foto_.striche.push(l); sichern(); fotoMalen(c, foto_, fBild); });
  c.addEventListener("pointermove", e => { if (!l || e.pointerId !== id) return; const q = e.getCoalescedEvents?.() ?? []; for (const p of q.length ? q : [e]) l.push(ort2(p)); fotoMalen(c, foto_, fBild); });
  for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, e => { if (l && e.pointerId === id) { l = null; fotoSichern(foto_); } }); c.addEventListener("touchmove", e => e.preventDefault(), { passive: false }); }
$("#f_text").oninput = e => { foto_.text = e.target.value; sichern(); clearTimeout(foto_.uhr); const f = foto_, u = setTimeout(() => { delete f.uhr; fotoSichern(f); }, 300); Object.defineProperty(f, "uhr", { value: u, configurable: true, enumerable: false }); };
$("#f_strich").onclick = () => { foto_.striche.pop(); sichern(); fotoMalen($("#f_bild"), foto_, fBild); fotoSichern(foto_); };
$("#d_foto").addEventListener("close", () => { fotoSichern(foto_); wand(); zeichne(); });
$("#f_fertig").onclick = () => $("#d_foto").close();
$("#f_weg").onclick = () => { if (!confirm("Dieses Foto entfernen?")) return; const f = foto_; $("#d_foto").close(); fotos = fotos.filter(x => x !== f); sichern(); setTimeout(() => laden_("readwrite", s => s.delete(f.id)), 50); fotoKnopf(); wand(); zeichne(); };
$("#f_heften").onclick = () => { heftet = foto_; $("#d_foto").close(); $("#d_fotos").close(); toast("Tippe jetzt auf die Stelle am Modell, die du meinst."); };
$("#fotos").onclick = () => { wand(); $("#d_fotos").showModal(); }; $("#f_zu").onclick = () => $("#d_fotos").close();
$("#f_neu").onclick = () => $("#f_datei").click(); $("#f_datei").onchange = e => { fotoDazu(e.target.files); e.target.value = ""; };
$("#f_einfuegen").onclick = async () => { try { const l = []; for (const i of await navigator.clipboard.read()) { const t = i.types.find(t => t.startsWith("image/")); if (t) l.push(await i.getType(t)); } if (l.length) fotoDazu(l); else toast("Kopiere zuerst ein Bild, zum Beispiel in Safari oder Fotos."); } catch { toast("Kopiere zuerst ein Bild, zum Beispiel in Safari oder Fotos."); } };
addEventListener("paste", e => { const l = [...e.clipboardData?.files ?? []]; if (l.length && M) { e.preventDefault(); fotoDazu(l); } });
addEventListener("dragover", e => { e.preventDefault(); document.body.classList.add("zieht"); }); addEventListener("dragleave", e => { if (!e.relatedTarget) document.body.classList.remove("zieht"); });
addEventListener("drop", e => { e.preventDefault(); document.body.classList.remove("zieht"); if (M && e.dataTransfer.files.length) fotoDazu(e.dataTransfer.files); });
async function fotoFertig(f) { const b = new Image(); b.src = f.bild; await b.decode(); const c = document.createElement("canvas"); c.width = f.w; c.height = f.h; fotoMalen(c, f, b); return c.toDataURL("image/jpeg", .82); }

// ---------- Leisten ----------
$$("[data-werkzeug]").forEach(b => b.onclick = () => { werkzeug = b.dataset.werkzeug; knoepfe(); });
$$("[data-spitze]").forEach(b => b.onclick = () => { spitze = +b.dataset.spitze; knoepfe(); });
const schalter = (id, f) => { const b = $(id); b.onclick = () => { const an = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", an); f(an); zeichne(); }; };
schalter("#vergleich", an => { vergleich = an; $("#teiler").hidden = !an; if (an && $("#klappe").getAttribute("aria-expanded") === "true") $("#klappe").click(); if (!echt) { blick.d = passend(); setzeKamera(); } });
schalter("#schichten", an => { schicht.value = an ? 1 : 0; if (an && !echt && blick.d > 110) { const z = merkeBlick(); fliege({ ...z, d: 95, ziel: new THREE.Vector3(...z.ziel) }); toast("Näher heran siehst du die Schichten vom Drucken."); } });
schalter("#technik", an => { technikAn = an; zeigeTechnik(); if (an) toast("Orange Stellen sind für die Technik nötig und bleiben, wie sie sind."); });
schalter("#finger", an => { fingerMalt = an; toast(an ? "Ein Finger malt jetzt. Neben dem Modell drehst du weiter." : "Der Finger dreht wieder."); });
$$("[data-sicht]").forEach(b => b.onclick = () => { const s = b.dataset.sicht; if (s === "echt") return echteGroesse(!echt); if (echt) echteGroesse(false); const [az, el] = { vorn: [0, .18], seite: [Math.PI / 2, .18], oben: [0, 1.54] }[s]; fliege({ az, el, d: passend(), ziel: new THREE.Vector3(...M.mitte) }); });
$("#messen").onclick = () => { const r = $("#kartenregler"), k = $("#karte"), f = () => { k.style.width = 85.6 * r.value + "px"; k.style.height = 53.98 * r.value + "px"; }; r.value = pxMm; r.oninput = f; f(); $("#d_karte").showModal(); };
$("#d_karte").addEventListener("close", () => { pxMm = +$("#kartenregler").value; localStorage.setItem("et_pxmm", pxMm); echteGroesse(true); });
$("#titel").onclick = () => $("#d_info").showModal();
$("#leeren").onclick = () => { merke(); grund(); $("#d_info").close(); hinweis(); allesNeu(); sichern(); toast("Zurückgesetzt. Mit „Zurück“ holst du alles wieder."); };
let tu; function toast(t) { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(tu); tu = setTimeout(() => e.hidden = true, 4200); }
function grund() { Z.werte = Object.fromEntries(M.regler.map(r => [r.id, r.wert])); Z.farben = Object.fromEntries(M.farben.map(f => [f.id, f.wert])); Z.fertig = {}; Z.striche = []; Z.notizen = []; Z.ton = {}; Z.tonBlicke = []; Z.text = ""; tonLaden(); }

// ---------- Abschicken: eine Datei, für Menschen lesbar und mit genauen Daten ----------
function foto(b, nummern) {
  const W = 1200, H = 900, alt = { ...blick, ziel: blick.ziel.clone() }, c = document.createElement("canvas"); c.width = W; c.height = H;
  const pr = renderer.getPixelRatio(), v = vergleich; vergleich = false; vorher.visible = false; jetzt.visible = tinte.visible = true;
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); kamera.aspect = W / H; kamera.updateProjectionMatrix();
  setzeKamera({ ...b, ziel: new THREE.Vector3(...b.ziel), d: Math.max(b.d * .62, 60) }); renderer.render(szene, kamera); const x = c.getContext("2d"); x.drawImage(leinwand, 0, 0);
  x.font = "600 26px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"; const da = [];
  for (const n of nummern) { const q = ort(n.p ?? n.punkte.find(Boolean)).o.project(kamera); let px = Math.min(W - 24, Math.max(24, (q.x + 1) / 2 * W)), py = Math.min(H - 24, Math.max(24, (1 - q.y) / 2 * H - 26)); while (da.some(d => Math.hypot(d[0] - px, d[1] - py) < 42)) px += 44; da.push([px, py]);
    x.fillStyle = n.art ? STIFTE[n.art][0] : "#1c2b28"; x.beginPath(); x.arc(px, py, 20, 0, 7); x.fill(); x.fillStyle = "#fff"; x.fillText(n.nr, px, py + 1); }
  vergleich = v; renderer.setPixelRatio(pr); Object.assign(blick, alt); groesse(); return c.toDataURL("image/jpeg", .82);
}
const richtung = b => new THREE.Vector3(Math.cos(b.el) * Math.sin(b.az), -Math.cos(b.el) * Math.cos(b.az), Math.sin(b.el));
function sammle() {
  const alles = [...Z.striche, ...Z.notizen].filter(n => n.p || n.punkte.some(Boolean)).sort((a, b) => a.nr - b.nr), g = [];
  for (const n of alles) { const r = richtung(n.blick), t = g.find(q => q.r.dot(r) > .94 && q.blick.d / n.blick.d < 1.5 && n.blick.d / q.blick.d < 1.5) ?? (g.length < 10 ? null : g.at(-1)); if (t) t.n.push(n); else g.push({ r, blick: n.blick, n: [n] }); }
  const bilder = g.map(q => ({ bild: foto(q.blick, q.n), n: q.n })); if (Object.keys(Z.ton).length) { tonFarbe(true); for (const b of Z.tonBlicke) bilder.push({ bild: foto(b, []), n: [], ton: true }); tonFarbe(false); }
  const gesamt = foto({ az: -.45, el: .5, d: M.radius * 5.4, ziel: M.mitte }, []);
  const werte = M.regler.filter(r => Z.werte[r.id] !== r.wert).map(r => `${r.name}: ${zahl(r, r.wert)} → ${zahl(r, Z.werte[r.id])}`), farbig = M.farben.filter(f => Z.farben[f.id] !== f.wert).map(f => `Farbe ${f.name}: ${f.wert} → ${Z.farben[f.id]}`);
  return { bilder, gesamt, werte: [...werte, ...farbig, ...tonText()], fertig: M.zonen.filter(z => Z.fertig[z.id]).map(z => z.name) };
}
const satz = n => (n.art ? STIFTE[n.art][1] : "Notiz") + ` (${zoneName(n.zone)})` + (n.text ? `: ${n.text}` : "") + (n.technik ? " – berührt eine feste Stelle" : "");
const fotoSatz = (f, i) => `Foto ${i + 1}${f.p ? ` (${zoneName(f.zone)})` : ""}: ${f.text || "ohne Beschreibung"}`;
let paket;
function tonDaten() { const o = {}; for (const id in Z.ton) { const m = netze[id], u = m.userData, d = ton[id], p = [], n = [], w = [], v = new THREE.Vector3(); for (let i = 0; i < d.length; i++) { if (Math.abs(d[i]) < .01) continue; v.fromArray(u.basis, i * 3).applyMatrix4(m.matrixWorld); p.push(+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)); v.fromArray(u.normalen, i * 3); n.push(+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)); w.push(+d[i].toFixed(3)); } o[id] = { ort: p, normale: n, d: w }; } return o; }
function datei() {
  const mm = p => { if (!p) return null; const q = ort(p); return { ort: q.o.toArray().map(v => +v.toFixed(2)), normale: q.n.toArray().map(v => +v.toFixed(2)), teil: p.teil }; };
  const d = { format: "entwurfstisch-1", modell: M.basis, version: M.version, zeit: new Date().toISOString(), masse: "mm, Z nach oben, vorn = -Y, Lage in der gezeigten Form (werte)", werte: Z.werte, farben: Z.farben, fertig: Object.keys(Z.fertig).filter(k => Z.fertig[k]), text: Z.text, ton: tonDaten(), fotos: fotos.map((f, i) => ({ nr: i + 1, text: f.text, zone: f.zone ?? null, markiert: f.striche.length > 0, ...(f.p ? mm(f.p) : {}) })),
    striche: Z.striche.map(s => ({ nr: s.nr, art: s.art, zone: s.zone, technik: s.technik, blick: s.blick, punkte: s.punkte.map(p => p && { ...mm(p), druck: p.d }) })), notizen: Z.notizen.map(n => ({ nr: n.nr, text: n.text, zone: n.zone, technik: n.technik, blick: n.blick, ...mm(n.p) })) };
  const li = a => a.length ? `<ul>${a.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "<p>Keine</p>";
  const h = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Wünsche: ${esc(M.name)}</title><style>body{font:17px/1.5 system-ui;max-width:900px;margin:24px auto;padding:0 16px;color:#1c2b28}img{width:100%;border-radius:12px}</style><h1>Wünsche: ${esc(M.name)}</h1><p>Version ${esc(M.version)}, ${new Date().toLocaleString("de-DE")}</p>${Z.text ? `<p><b>${esc(Z.text)}</b></p>` : ""}<h2>Geänderte Werte</h2>${li(paket.werte)}<h2>Fertig abgehakt</h2>${li(paket.fertig)}<h2>Markierungen</h2>${paket.bilder.map(b => `<img src="${b.bild}" alt="">${b.ton ? "<p>Geformt: blau ist tiefer, orange ist höher.</p>" : `<ul>${b.n.map(n => `<li><b>${n.nr}</b> ${esc(satz(n))}</li>`).join("")}</ul>`}`).join("") || "<p>Keine</p>"}${paket.fotos.length ? "<h2>Fotos und Ideen</h2>" + paket.fotos.map((x, i) => `<img class="foto" src="${x.bild}" alt=""><p>${esc(fotoSatz(x.f, i))}</p>`).join("") : ""}<h2>Gesamtansicht</h2><img src="${paket.gesamt}" alt=""><script type="application/json" id="daten">${JSON.stringify(d).replace(/</g, "\\u003c")}<\/script></html>`;
  const t = new Date(), z = n => String(n).padStart(2, "0"); return new File([h], `Wuensche_${M.basis}_${M.version}_${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}_${z(t.getHours())}${z(t.getMinutes())}.html`, { type: "text/html" });
}
$("#senden").onclick = async () => { paket = sammle(); paket.fotos = await Promise.all(fotos.map(async f => ({ bild: await fotoFertig(f), f }))); const l = [...paket.werte, ...(paket.fertig.length ? ["Fertig: " + paket.fertig.join(", ")] : [])];
  $("#s_liste").innerHTML = (l.length ? `<ul>${l.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "") + (paket.bilder.map(b => `<figure><img src="${b.bild}" alt="Ansicht mit Markierungen"><figcaption>${b.ton ? "Geformt: blau ist tiefer, orange ist höher." : b.n.map(n => `<b>${n.nr}</b> ${esc(satz(n))}`).join("<br>")}</figcaption></figure>`).join("") || (l.length || paket.fotos.length ? "" : "<p>Du hast noch nichts gemalt oder geändert. Du kannst trotzdem etwas dazuschreiben.</p>"));
  $("#s_liste").insertAdjacentHTML("beforeend", paket.fotos.map((x, i) => `<figure><img src="${x.bild}" alt="Foto"><figcaption>${esc(fotoSatz(x.f, i))}</figcaption></figure>`).join(""));
  $("#s_text").value = Z.text; $("#s_teilen").hidden = !navigator.canShare?.({ files: [new File(["x"], "x.html", { type: "text/html" })] }); $("#s_datei").classList.toggle("haupt", $("#s_teilen").hidden); $("#d_senden").showModal(); };
$("#s_text").oninput = e => { Z.text = e.target.value; sichern(); };
$("#s_teilen").onclick = async () => { try { await navigator.share({ files: [datei()], title: `Wünsche: ${M.name}` }); abgeschickt(); $("#d_senden").close(); toast("Fertig. Deine Wünsche bleiben auch hier gespeichert."); } catch (e) { if (e.name !== "AbortError") toast("Teilen hat nicht geklappt. Nimm „Als Datei sichern“."); } };
$("#s_datei").onclick = () => { const f = datei(), a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); abgeschickt(); toast("Datei gesichert."); };
function abgeschickt() { clearTimeout(uhr); Z.offen = false; Z.geschickt = true; speichere(); }
$("#d_senden").addEventListener("close", zeichne);

// ---------- Schleife ----------
function groesse() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); if (echt) blick.d = hoehe() / pxMm / (2 * halb); if (M) setzeKamera(); }
addEventListener("resize", () => { groesse(); if (M && !echt) { blick.d = passend(); setzeKamera(); } });
function bild() { requestAnimationFrame(bild); if (!neuZeichnen || !M) return; neuZeichnen = false;
  if (tonOffen.size) tonZeichnen();
  if (strich?.offen) { strich.offen = false; band(strich.m, strich.o); }
  const w = innerWidth, h = hoehe(), t = vergleich ? w / 2 : w; kamera.aspect = t / h; kamera.updateProjectionMatrix(); renderer.setScissorTest(vergleich);
  if (vergleich) { renderer.setViewport(0, 0, t, h); renderer.setScissor(0, 0, t, h); vorher.visible = true; jetzt.visible = tinte.visible = false; renderer.render(szene, kamera); vorher.visible = false; jetzt.visible = tinte.visible = true; renderer.setViewport(t, 0, t, h); renderer.setScissor(t, 0, t, h); } else renderer.setViewport(0, 0, w, h);
  renderer.render(szene, kamera); pins(); }

// ---------- Tür: Modelle liegen online nur verschlüsselt. Der Code steht im Link hinter #, dieser Teil geht nie an den Server ----------
const LOKAL = ["localhost", "127.0.0.1"].includes(location.hostname), bytes = t => new TextEncoder().encode(t);
const codeAus = t => { const c = String(t ?? "").split("#").pop().toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1"); return c.length === 25 ? c : ""; };
const huebsch = c => c.match(/.{5}/g).join("-");
class FalscherCode extends Error { }
async function tresor(code) {
  const roh = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes("entwurfstisch-tuer-1"), iterations: 100000 }, await crypto.subtle.importKey("raw", bytes(code), "PBKDF2", false, ["deriveBits"]), 512));
  const aes = await crypto.subtle.importKey("raw", roh.slice(0, 32), "AES-CBC", false, ["decrypt"]), mac = await crypto.subtle.importKey("raw", roh.slice(32), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return async (name, b) => { const n = b.length - 32, kopf = bytes(name + "\0"), p = new Uint8Array(kopf.length + Math.max(n, 0)); if (n < 32) throw new Error("Unvollständig: " + name); p.set(kopf); p.set(b.subarray(0, n), kopf.length);
    if (!await crypto.subtle.verify("HMAC", mac, b.subarray(n), p)) throw new FalscherCode(name);
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-CBC", iv: b.subarray(0, 16) }, aes, b.subarray(16, n))); };
}
const lies = async (pfad, o) => { const r = await fetch(pfad, o); if (!r.ok) throw Object.assign(new Error(pfad), { status: r.status }); return new Uint8Array(await r.arrayBuffer()); };
const alsTyp = (b, art) => art === "json" ? JSON.parse(new TextDecoder().decode(b)) : new (art === "f32" ? Float32Array : Uint32Array)(b.slice().buffer);
async function modul(b) { const u = URL.createObjectURL(new Blob([b], { type: "text/javascript" })); try { return await import(u); } finally { URL.revokeObjectURL(u); } }

// Woher Modelle kommen: online aus verschlüsselten Paketen, beim Entwickeln direkt aus modelle/
const offenLokal = async () => ({ liste: await Promise.all(alsTyp(await lies("modelle/index.json", { cache: "no-store" }), "json").map(async e => { const m = alsTyp(await lies(`modelle/${e.id}/modell.json`, { cache: "no-store" }), "json"); return { ...e, version: m.version, versionName: m.versionName, farben: m.farben.map(f => f.wert) }; })),
  oeffne: async e => n => lies(`modelle/${e.id}/${n}`, { cache: "no-store" }) });
async function ausTresor(auf, index) {
  return { liste: alsTyp(await auf("index.bin", index), "json"), oeffne: async e => {
    const z = await auf(e.datei, await lies("daten/" + e.datei)), p = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    const k = new DataView(p.buffer).getUint32(0, true), v = alsTyp(p.subarray(4, 4 + k), "json"); return async n => { if (!v[n]) throw new Error("Fehlt im Paket: " + n); const [o, l] = v[n]; return p.subarray(4 + k + o, 4 + k + o + l); }; } };
}

let quelle, index;
async function versuche(code) { if (!code) return false; try { quelle = await ausTresor(await tresor(code), index); } catch (e) { if (e instanceof FalscherCode) return false; throw e; }
  localStorage.setItem("tisch_code", code); history.replaceState(null, "", location.pathname + "#" + huebsch(code)); return true; }   // Code bleibt in der Adresse, damit er beim Ablegen auf dem Home-Bildschirm mitkommt
async function starte() {
  $("#laden").hidden = false; $("#tuer").hidden = true;
  try { index = await lies("daten/index.bin", { cache: "no-store" }); } catch (e) { if (!LOKAL || e.status !== 404) throw e; quelle = await offenLokal(); return tisch(); }
  const gemerkt = localStorage.getItem("tisch_code"), link = codeAus(location.hash);
  if (await versuche(link) || (gemerkt !== link && await versuche(codeAus(gemerkt)))) return tisch();
  $("#laden").hidden = true; $("#tuer").hidden = false; $("#t_fehler").textContent = link || gemerkt ? "Dieser Link gilt nicht mehr oder ist unvollständig. Frag nach dem aktuellen Link." : "";
}
$("#tuer").onsubmit = async e => { e.preventDefault(); const c = codeAus($("#t_code").value); if (!c) { $("#t_fehler").textContent = "Der Code hat 25 Zeichen. Prüf bitte, ob alles da ist."; return; }
  try { if (await versuche(c)) { $("#t_code").value = ""; $("#t_code").blur(); $("#tuer").hidden = true; await tisch(); } else $("#t_fehler").textContent = "Der Code passt nicht. Prüf ihn bitte noch einmal."; } catch (f) { panne(f); } };
addEventListener("hashchange", () => { if (!quelle && index) starte().catch(panne); });
$("#abmelden").onclick = async () => { if (!confirm("Auf diesem Gerät abmelden? Danach brauchst du wieder den Link. Deine Entwürfe bleiben hier gespeichert.")) return; speichere(); localStorage.removeItem("tisch_code"); await self.caches?.delete("entwurfstisch"); history.replaceState(null, "", location.pathname); location.reload(); };

// ---------- Tisch: zwischen Modellen springen. Entwurf, Fotos und „Zurück“ gehören zum jeweiligen Modell ----------
// Die vorherige Fassung liegt als eigener Eintrag daneben: von = id des Modells, zu dem sie gehört. Entwürfe heißen et_<Modell>_<Version>.
const stamm = e => e.von ?? e.id, bildName = e => `tisch_bild_${stamm(e)}_${e.version}`, unter = e => (e.von ? "Vorherige Fassung: " : "") + e.versionName;
const geladen = new Map(); let liste = [], gang = 0;
async function tisch() {
  liste = quelle.liste; aufraeumen(); $("#modelle").hidden = liste.length < 2; $("#abmelden").hidden = !index;
  if (!liste.length) { $("#laden").hidden = true; $("#leer").hidden = false; return; }
  const e = liste.length === 1 ? liste[0] : liste.find(m => m.id === localStorage.getItem("tisch_letztes")); if (e) return oeffne(e.id); $("#laden").hidden = true; karten();
}
async function aufraeumen() { try { const c = await caches.open("entwurfstisch"); for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (/\/modelle\//.test(p) || (/\/daten\//.test(p) && !p.endsWith("/index.bin") && !liste.some(m => p.endsWith("/" + m.datei)))) await c.delete(k); } } catch { } }
function stand(m) { const k = `et_${stamm(m)}_`, s = localStorage.getItem(k + m.version); if (!s) return m.von ? "Noch nichts geändert" : Object.keys(localStorage).some(x => x.startsWith(k)) ? "Neue Version" : "Neu"; try { const z = JSON.parse(s); return z.offen ? "Noch nicht abgeschickt" : z.geschickt ? "Abgeschickt" : "Noch nichts geändert"; } catch { return ""; } }
function karten() {
  if (M) { speichere(); vorschau(); }
  $("#t_karten").innerHTML = liste.map(m => { const b = localStorage.getItem(bildName(m)); return `<button data-m="${esc(m.id)}" aria-current="${m.id === M?.id}">${b?.startsWith("data:image/jpeg") ? `<img src="${esc(b)}" alt="">` : `<i>${m.farben.slice(0, 3).map(f => `<b style="background:${esc(f)}"></b>`).join("")}</i>`}<strong>${esc(m.name)}</strong><span>${esc(unter(m))}</span><small>${stand(m)}</small></button>`; }).join("");
  $$("#t_karten button").forEach(b => b.onclick = () => { $("#d_tisch").close(); if (b.dataset.m !== M?.id) oeffne(b.dataset.m).catch(panne); }); if (!$("#d_tisch").open) $("#d_tisch").showModal();
}
$("#modelle").onclick = karten; $("#d_tisch").addEventListener("cancel", e => { if (!M) e.preventDefault(); });
function vorschau() { const b = new Image(), id = M.id, bn = bildName(liste.find(m => m.id === id)); b.src = foto({ az: -.45, el: .5, d: M.radius * 5.4, ziel: M.mitte }, []); const c = document.createElement("canvas"); c.width = 360; c.height = 270;
  b.decode().then(() => { c.getContext("2d").drawImage(b, 0, 0, 360, 270); const u = c.toDataURL("image/jpeg", .8); try { localStorage.setItem(bn, u); } catch { } const i = $(`#t_karten [data-m="${id}"]`)?.firstElementChild; if (i) { const n = new Image(); n.alt = ""; n.src = u; i.replaceWith(n); } }).catch(() => { }); }

function verlasse() { // alles vom bisherigen Modell sichern und wegräumen
  clearTimeout(uhr); speichere(); schluessel = null; const g = geladen.get(M.id); g.rueck = rueck.splice(0); g.wieder = wieder.splice(0);
  for (const id of ["#vergleich", "#schichten", "#technik", "#finger"]) if ($(id).getAttribute("aria-pressed") === "true") $(id).click(); if (echt) echteGroesse(false);
  cancelAnimationFrame(flug); strich = heftet = null; finger.clear(); tonOffen.clear(); fotos = []; $("#pins").replaceChildren(); $("#toast").hidden = true; hinweis();
  for (const m of [...jetzt.children, ...vorher.children, ...tinte.children]) { m.geometry.dispose(); if (m.parent !== tinte) m.material.dispose(); m.removeFromParent(); }
  for (const o of [netze, alte, ton, nachbarn]) for (const k in o) delete o[k];
}
async function oeffne(id) {
  const lauf = ++gang, e = liste.find(m => m.id === id); $("#laden").textContent = "Modell wird geladen …"; $("#laden").hidden = false;
  let g = geladen.get(id);
  if (!g) { const hol = await quelle.oeffne(e), m = alsTyp(await hol("modell.json"), "json"); m.id = id; m.basis = stamm(e); m.alt = !!e.von; const f = await modul(await hol("form.js")); g = { M: m, F: f, roh: await f.lade(async (n, art) => alsTyp(await hol(n), art)), rueck: [], wieder: [] }; }
  if (lauf !== gang) return; if (M) verlasse(); geladen.set(id, g); ({ M, F, roh } = g); rueck.push(...g.rueck); wieder.push(...g.wieder);
  baue(jetzt, netze); baue(vorher, alte); Object.assign(Z, { nr: 1, offen: false, geschickt: false }); grund(); schluessel = `et_${M.basis}_${M.version}`;
  forme(netze); const alt = localStorage.getItem(schluessel); if (alt) try { const z = JSON.parse(alt); z.offen ??= !!(z.striche.length || z.notizen.length || Object.keys(z.ton ?? {}).length || M.regler.some(r => z.werte[r.id] !== r.wert) || M.farben.some(f => z.farben[f.id] !== f.wert)); Object.assign(Z, z); tonLaden(); } catch { }
  const behalten = new Set(liste.flatMap(m => [`et_${stamm(m)}_${m.version}`, bildName(m)]));      // Entwürfe und Bildchen bleiben, solange ihre Fassung auf dem Tisch liegt
  for (const k of Object.keys(localStorage)) if ((k.startsWith(`et_${M.basis}_`) || k.startsWith(`tisch_bild_${M.basis}`)) && !behalten.has(k)) localStorage.removeItem(k);
  forme(alte, true); allesNeu(); blick.az = -.45; blick.el = .5; blick.ziel.set(...M.mitte); groesse(); blick.d = passend(); setzeKamera(); localStorage.setItem("tisch_letztes", id); $("#vergleich").hidden = M.vorherName === null;
  $("#titel b").textContent = $("#i_titel").textContent = M.name; $("#titel small").textContent = $("#i_unter").textContent = unter(e); $("#i_neu").innerHTML = M.neu.map(t => `<li>${esc(t)}</li>`).join("");
  fotoKnopf(); fotosLaden(!alt); if (!laeuft) { laeuft = true; if (innerWidth < 900) $("#klappe").click(); bild(); } $("#laden").hidden = true; if (!alt) { speichere(); $("#d_info").showModal(); }
}
let laeuft = false;
function panne(e) { console.error(e); if (M) { $("#laden").hidden = true; toast("Das Modell konnte nicht geladen werden. Versuch es gleich noch einmal."); return; } $("#laden").hidden = false; $("#laden").textContent = "Das Modell konnte nicht geladen werden. Lade die Seite bitte neu."; }
starte().catch(panne);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });   // nur für offline, die App läuft auch ohne
