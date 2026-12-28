import * as THREE from "three";
import { MeshBVH, acceleratedRaycast } from "three-mesh-bvh";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const STIFTE = { aendern: ["#d8232f", "Ändern"], neu: ["#1560e8", "Neu hier"], lassen: ["#118a45", "So lassen"] };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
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
const Z = { v: 0, werte: {}, farben: {}, fertig: {}, striche: [], notizen: [], nr: 1, text: "" };
let werkzeug = "aendern", vergleich = false, echt = false, technikAn = false, fingerMalt = false, pxMm = +localStorage.getItem("et_pxmm") || 132 / 25.4;
const zeichne = () => { neuZeichnen = true; };

// ---------- Blick: Finger dreht, zwei Finger zoomen und schieben ----------
const blick = { ziel: new THREE.Vector3(), az: -.45, el: .5, d: 240 };
function setzeKamera(b = blick) {
  const c = Math.cos(b.el); kamera.position.set(b.ziel.x + b.d * c * Math.sin(b.az), b.ziel.y - b.d * c * Math.cos(b.az), b.ziel.z + b.d * Math.sin(b.el)); kamera.lookAt(b.ziel); kamera.updateMatrixWorld(); zeichne();
}
const hoehe = () => leinwand.clientHeight, halb = Math.tan(THREE.MathUtils.degToRad(12));
function passend() { const b = innerWidth, seite = b > 1100 ? 420 : 130, w = Math.max(220, (vergleich ? b / 2 - 60 : b - seite)), h = hoehe() - 230; return M.radius * 2 * hoehe() / (2 * halb) / Math.min(w, h) * 1.02; }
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
  if (stift) { const h = treffer(e); if (h) { finger.clear(); beginne(e, h); return; } }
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
  if (strich.weg) return radiere(e);
  if (Math.hypot(e.clientX - strich.x, e.clientY - strich.y) < 2.5) return;
  const h = treffer(e); if (!h || gesperrt(h.zone)) { if (strich.o.at(-1)) { strich.s.punkte.push(null); strich.o.push(null); } return; }
  punkt(e, h); strich.offen = true; zeichne();
}
function beende(abbruch) {
  stiftBis = performance.now() + 350; const s = strich; strich = null;
  if (s.notiz) return oeffneNotiz(s.notiz);
  if (s.weg) { if (s.weg === "ja") { rueck.push(s.vor); wieder.length = 0; sichern(); } knoepfe(); return; }
  if (abbruch && s.s.punkte.length < 4) { tinte.remove(s.m); s.m.geometry.dispose(); return zeichne(); }
  rueck.push(s.vor); wieder.length = 0; Z.striche.push(s.s); band(s.m, s.o); sichern(); knoepfe(); zeichne();
}
function brichAb() { if (strich?.m) { tinte.remove(strich.m); } strich = null; zeichne(); }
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
const rueck = [], wieder = [], FELDER = ["werte", "farben", "fertig", "striche", "notizen"];
const schnappschuss = () => JSON.stringify(FELDER.map(f => Z[f]));
const merke = () => { rueck.push(schnappschuss()); if (rueck.length > 60) rueck.shift(); wieder.length = 0; };
function lese(t) { JSON.parse(t).forEach((v, i) => { Z[FELDER[i]] = v; }); hinweis(); allesNeu(); sichern(); }
$("#zurueck").onclick = () => { if (rueck.length) { wieder.push(schnappschuss()); lese(rueck.pop()); } };
$("#vor").onclick = () => { if (wieder.length) { rueck.push(schnappschuss()); lese(wieder.pop()); } };
function knoepfe() { $("#zurueck").disabled = !rueck.length; $("#vor").disabled = !wieder.length; $$("[data-werkzeug]").forEach(b => b.setAttribute("aria-pressed", b.dataset.werkzeug === werkzeug)); }
let schluessel, uhr; const sichern = () => { clearTimeout(uhr); uhr = setTimeout(speichere, 250); };
function speichere() { if (!schluessel) return; try { localStorage.setItem(schluessel, JSON.stringify(Z)); } catch { toast("Der Speicher ist voll. Schick deine Wünsche am besten jetzt ab."); } }
addEventListener("pagehide", speichere); addEventListener("visibilitychange", () => document.hidden && speichere());

// ---------- Modell ----------
const hole = pfad => async (n, art) => { const r = await fetch(pfad + n + "?v=" + (M?.version ?? Date.now())); if (!r.ok) throw new Error(n); return art === "json" ? r.json() : art === "f32" ? new Float32Array(await r.arrayBuffer()) : new Uint32Array(await r.arrayBuffer()); };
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
  for (const t of M.teile) { const m = ziel[t.id], q = f[t.id], a = m.geometry.attributes.position; if (q.pos) { a.array.set(q.pos); a.needsUpdate = true; } if (q.skala) { m.scale.set(...q.skala); m.position.set(...q.ort); } m.updateMatrixWorld();
    if (q.pos || !m.userData.da) { m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); if (!alt) { if (m.geometry.boundsTree) m.geometry.boundsTree.refit(); else m.geometry.boundsTree = new MeshBVH(m.geometry); } m.userData.da = 1; m.userData.ruhe ??= a.array.slice(); } } }
function faerbe() { for (const t of M.teile) { if (t.farbe) { netze[t.id].material.color.set(Z.farben[t.farbe]); alte[t.id].material.color.set(M.farben.find(f => f.id === t.farbe).wert); } } zeichne(); }
function zeigeTechnik() { for (const t of M.teile) { if (t.malbar === false) continue; const m = netze[t.id]; if (technikAn && !m.geometry.attributes.color) { const u = m.userData.ruhe, c = new Float32Array(u.length); for (let i = 0; i < u.length; i += 3) c.set(F.technik(t.id, u[i], u[i + 1], u[i + 2]) ? [1.5, .45, .05] : [1, 1, 1], i); m.geometry.setAttribute("color", new THREE.BufferAttribute(c, 3)); } m.material.vertexColors = technikAn; m.material.needsUpdate = true; } zeichne(); }
function allesNeu() { forme(netze); faerbe(); tinteNeu(); regler(); farben(); zonen(); knoepfe(); }

// ---------- Tafel ----------
function regler() { $("#regler").innerHTML = M.regler.map(r => `<div class="regler ${gesperrt(r.zone) ? "zu" : ""}"><label for="r_${r.id}">${esc(r.name)}<output>${zahl(r, Z.werte[r.id])}</output></label><input type="range" id="r_${r.id}" min="${r.min}" max="${r.max}" step="${r.schritt}" value="${Z.werte[r.id]}" ${gesperrt(r.zone) ? "disabled" : ""}><div><span>${esc(r.links)}</span><span>${esc(r.rechts)}</span></div></div>`).join("");
  for (const r of M.regler) { const i = $("#r_" + r.id); let vor = null;
    i.oninput = () => { vor ??= schnappschuss(); const w = +i.value, probe = { ...Z.werte, [r.id]: w }; let gut = w;
      if (!F.geht(probe)) { const s = Math.sign(w - Z.werte[r.id]) * r.schritt; gut = Z.werte[r.id]; if (s) for (let x = gut + s; s > 0 ? x <= w : x >= w; x += s) { if (!F.geht({ ...Z.werte, [r.id]: x })) break; gut = x; } i.value = gut; hinweis(F.grenze(r.id, { ...Z.werte, [r.id]: gut }, w)); } else hinweis();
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
function pins() { const b = $("#pins"); while (b.children.length > Z.notizen.length) b.lastChild.remove(); while (b.children.length < Z.notizen.length) b.append(document.createElement("button"));
  const w = vergleich ? innerWidth / 2 : innerWidth, v = new THREE.Vector3();
  Z.notizen.forEach((n, i) => { const e = b.children[i], q = ort(n.p); v.copy(kamera.position).sub(q.o).normalize(); const vorn = v.dot(q.n) > -.1; v.copy(q.o).project(kamera); e.textContent = n.text || "…"; e.onclick = () => oeffneNotiz(n); e.style.left = (v.x + 1) / 2 * w + (vergleich ? w : 0) + "px"; e.style.top = (1 - v.y) / 2 * hoehe() + "px"; e.style.opacity = vorn ? 1 : .3; }); }

// ---------- Leisten ----------
$$("[data-werkzeug]").forEach(b => b.onclick = () => { werkzeug = b.dataset.werkzeug; knoepfe(); });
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
function grund() { Z.werte = Object.fromEntries(M.regler.map(r => [r.id, r.wert])); Z.farben = Object.fromEntries(M.farben.map(f => [f.id, f.wert])); Z.fertig = {}; Z.striche = []; Z.notizen = []; Z.text = ""; }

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
  const bilder = g.map(q => ({ bild: foto(q.blick, q.n), n: q.n })); const gesamt = foto({ az: -.45, el: .5, d: M.radius * 5.4, ziel: M.mitte }, []);
  const werte = M.regler.filter(r => Z.werte[r.id] !== r.wert).map(r => `${r.name}: ${zahl(r, r.wert)} → ${zahl(r, Z.werte[r.id])}`), farbig = M.farben.filter(f => Z.farben[f.id] !== f.wert).map(f => `Farbe ${f.name}: ${f.wert} → ${Z.farben[f.id]}`);
  return { bilder, gesamt, werte: [...werte, ...farbig], fertig: M.zonen.filter(z => Z.fertig[z.id]).map(z => z.name) };
}
const satz = n => (n.art ? STIFTE[n.art][1] : "Notiz") + ` (${zoneName(n.zone)})` + (n.text ? `: ${n.text}` : "") + (n.technik ? " – berührt eine feste Stelle" : "");
let paket;
function datei() {
  const mm = p => { if (!p) return null; const q = ort(p); return { ort: q.o.toArray().map(v => +v.toFixed(2)), normale: q.n.toArray().map(v => +v.toFixed(2)), teil: p.teil }; };
  const d = { format: "entwurfstisch-1", modell: M.id, version: M.version, zeit: new Date().toISOString(), masse: "mm, Z nach oben, vorn = -Y, Lage in der gezeigten Form (werte)", werte: Z.werte, farben: Z.farben, fertig: Object.keys(Z.fertig).filter(k => Z.fertig[k]), text: Z.text,
    striche: Z.striche.map(s => ({ nr: s.nr, art: s.art, zone: s.zone, technik: s.technik, blick: s.blick, punkte: s.punkte.map(p => p && { ...mm(p), druck: p.d }) })), notizen: Z.notizen.map(n => ({ nr: n.nr, text: n.text, zone: n.zone, technik: n.technik, blick: n.blick, ...mm(n.p) })) };
  const li = a => a.length ? `<ul>${a.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "<p>Keine</p>";
  const h = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Wünsche: ${esc(M.name)}</title><style>body{font:17px/1.5 system-ui;max-width:900px;margin:24px auto;padding:0 16px;color:#1c2b28}img{width:100%;border-radius:12px}</style><h1>Wünsche: ${esc(M.name)}</h1><p>Version ${esc(M.version)}, ${new Date().toLocaleString("de-DE")}</p>${Z.text ? `<p><b>${esc(Z.text)}</b></p>` : ""}<h2>Geänderte Werte</h2>${li(paket.werte)}<h2>Fertig abgehakt</h2>${li(paket.fertig)}<h2>Markierungen</h2>${paket.bilder.map(b => `<img src="${b.bild}" alt="">${`<ul>${b.n.map(n => `<li><b>${n.nr}</b> ${esc(satz(n))}</li>`).join("")}</ul>`}`).join("") || "<p>Keine</p>"}<h2>Gesamtansicht</h2><img src="${paket.gesamt}" alt=""><script type="application/json" id="daten">${JSON.stringify(d).replace(/</g, "\\u003c")}<\/script></html>`;
  const t = new Date(), z = n => String(n).padStart(2, "0"); return new File([h], `Wuensche_${M.id}_${M.version}_${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}_${z(t.getHours())}${z(t.getMinutes())}.html`, { type: "text/html" });
}
$("#senden").onclick = () => { paket = sammle(); const l = [...paket.werte, ...(paket.fertig.length ? ["Fertig: " + paket.fertig.join(", ")] : [])];
  $("#s_liste").innerHTML = (l.length ? `<ul>${l.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "") + (paket.bilder.map(b => `<figure><img src="${b.bild}" alt="Ansicht mit Markierungen"><figcaption>${b.n.map(n => `<b>${n.nr}</b> ${esc(satz(n))}`).join("<br>")}</figcaption></figure>`).join("") || (l.length ? "" : "<p>Du hast noch nichts gemalt oder geändert. Du kannst trotzdem etwas dazuschreiben.</p>"));
  $("#s_text").value = Z.text; $("#s_teilen").hidden = !navigator.canShare?.({ files: [new File(["x"], "x.html", { type: "text/html" })] }); $("#s_datei").classList.toggle("haupt", $("#s_teilen").hidden); $("#d_senden").showModal(); };
$("#s_text").oninput = e => { Z.text = e.target.value; sichern(); };
$("#s_teilen").onclick = async () => { try { await navigator.share({ files: [datei()], title: `Wünsche: ${M.name}` }); $("#d_senden").close(); toast("Fertig. Deine Wünsche bleiben auch hier gespeichert."); } catch (e) { if (e.name !== "AbortError") toast("Teilen hat nicht geklappt. Nimm „Als Datei sichern“."); } };
$("#s_datei").onclick = () => { const f = datei(), a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast("Datei gesichert."); };
$("#d_senden").addEventListener("close", zeichne);

// ---------- Schleife ----------
function groesse() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); if (echt) blick.d = hoehe() / pxMm / (2 * halb); if (M) setzeKamera(); }
addEventListener("resize", () => { groesse(); if (M && !echt) { blick.d = passend(); setzeKamera(); } });
function bild() { requestAnimationFrame(bild); if (!neuZeichnen || !M) return; neuZeichnen = false;
  if (strich?.offen) { strich.offen = false; band(strich.m, strich.o); }
  const w = innerWidth, h = hoehe(), t = vergleich ? w / 2 : w; kamera.aspect = t / h; kamera.updateProjectionMatrix(); renderer.setScissorTest(vergleich);
  if (vergleich) { renderer.setViewport(0, 0, t, h); renderer.setScissor(0, 0, t, h); vorher.visible = true; jetzt.visible = tinte.visible = false; renderer.render(szene, kamera); vorher.visible = false; jetzt.visible = tinte.visible = true; renderer.setViewport(t, 0, t, h); renderer.setScissor(t, 0, t, h); } else renderer.setViewport(0, 0, w, h);
  renderer.render(szene, kamera); pins(); }

async function starte() {
  const liste = await (await fetch("modelle/index.json", { cache: "no-store" })).json().catch(() => []), wahl = new URLSearchParams(location.search).get("m");
  $("#laden").hidden = true; if (!liste.length) { $("#leer").hidden = false; return; }
  const e = liste.find(m => m.id === wahl) ?? (liste.length === 1 ? liste[0] : null);
  if (!e) { $("#auswahl div").innerHTML = liste.map(m => `<button data-m="${esc(m.id)}">${esc(m.name)}</button>`).join(""); $("#auswahl").hidden = false; $$("#auswahl button").forEach(b => b.onclick = () => { location.search = "?m=" + encodeURIComponent(b.dataset.m); }); return; }
  $("#laden").hidden = false; const pfad = `modelle/${e.id}/`, m = await (await fetch(pfad + "modell.json", { cache: "no-store" })).json(); m.id = e.id;
  F = await import(`./${pfad}form.js?v=${m.version}`); M = m; roh = await F.lade(hole(pfad));
  baue(jetzt, netze); baue(vorher, alte); grund(); schluessel = `et_${M.id}_${M.version}`;
  forme(netze); const alt = localStorage.getItem(schluessel); if (alt) try { Object.assign(Z, JSON.parse(alt)); } catch { }
  for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k.startsWith(`et_${M.id}_`) && k !== schluessel) localStorage.removeItem(k); }
  forme(alte, true); allesNeu(); blick.ziel.set(...M.mitte); groesse(); blick.d = passend(); setzeKamera();
  $("#titel b").textContent = $("#i_titel").textContent = M.name; $("#titel small").textContent = $("#i_unter").textContent = M.versionName; $("#i_neu").innerHTML = M.neu.map(t => `<li>${esc(t)}</li>`).join("");
  if (innerWidth < 900) $("#klappe").click(); $("#laden").hidden = true; bild(); if (!alt) $("#d_info").showModal();
}
starte().catch(e => { console.error(e); $("#laden").hidden = false; $("#laden").textContent = "Das Modell konnte nicht geladen werden. Lade die Seite bitte neu."; });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });   // nur für offline, die App läuft auch ohne
