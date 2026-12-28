#!/usr/bin/env python3
"""Zerlegt eine Wunschdatei: python3 tools/wuensche.py Wuensche_….html ZIELORDNER  →  daten.json, bild_1.jpg …"""
import base64, html, json, re, sys
from pathlib import Path
t = Path(sys.argv[1]).read_text(); z = Path(sys.argv[2]); z.mkdir(parents=True, exist_ok=True)
d = json.loads(re.search(r'<script type="application/json" id="daten">(.*?)</script>', t, re.S)[1]); assert d["format"] == "entwurfstisch-1"
(z / "daten.json").write_text(json.dumps(d, ensure_ascii=False, indent=1))
z_ = {"bild": 0, "foto": 0}
for k, b in re.findall(r'<img (class="foto" )?src="data:image/jpeg;base64,([^"]+)"', t): a = "foto" if k else "bild"; z_[a] += 1; (z / f"{a}_{z_[a]}.jpg").write_bytes(base64.b64decode(b))
print(d["modell"], d["version"], d["werte"], d["farben"], "fertig:", d["fertig"]); print("Text:", d["text"] or "-")
for k, v in d.get("ton", {}).items(): print("geformt:", k, len(v["d"]), "Punkte von", min(v["d"]), "bis", max(v["d"]), "mm (übertragen mit tools/ton.py)")
for f in d.get("fotos", []): print("Foto", f["nr"], f["zone"] or "", "mit Markierung" if f["markiert"] else "", f["text"], f.get("ort", ""))
for n in sorted(d["striche"] + d["notizen"], key=lambda n: n["nr"]):
    p = [q["ort"] for q in n.get("punkte", []) if q] or [n["ort"]]
    print(n["nr"], n.get("art", "notiz"), n["zone"], "TECHNIK" if n["technik"] else "", n.get("text", ""), "von", p[0], "bis", p[-1], f"({len(p)} Punkte)")
