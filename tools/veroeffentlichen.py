#!/usr/bin/env python3
"""Stellt App und aktuelle Modelle online, die Modelle nur verschlüsselt.

  python3 tools/veroeffentlichen.py                 alle Modelle aus modelle/index.json
  python3 tools/veroeffentlichen.py --ohne-modelle  leerer Tisch
  python3 tools/veroeffentlichen.py --neuer-code    neuer Link, der alte öffnet nichts mehr
  python3 tools/veroeffentlichen.py --probe ORDNER  nur zusammenstellen, nichts hochladen

Der Link steht nur in zugang.txt (ignoriert, nie committen). Der Branch gh-pages besteht immer aus genau einem Commit
und wird jedes Mal ersetzt. In main kommen Modelle nie vor (.gitignore).
"""
import hashlib, hmac, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
import tresor
R = Path(__file__).resolve().parent.parent
APP = ["index.html", "app.js", "app.css", "sw.js", "icon.png", "vendor"]
ERLAUBT = re.compile(r"^(modell\.json|form\.js|grenzen\.json|[a-z0-9_]+(\.(pos|idx|glatt|tief|hoch|nah))\.bin)$")
VERBOTEN = re.compile(r"/Users/|[\w.+-]+@[\w-]+\.\w+|ghp_|github_pat_|BEGIN [A-Z ]*PRIVATE KEY")
ZUGANG = R / "zugang.txt"

def git(*a, cwd): return subprocess.run(["git", *a], cwd=cwd, check=True, text=True, capture_output=True).stdout.strip()

def code_holen(neu, probe):
    if ZUGANG.exists() and not neu: return tresor.lese_code(ZUGANG)
    if neu and probe: sys.exit("--neuer-code geht nur beim echten Veröffentlichen")
    c = tresor.neuer_code(); nutzer, repo = re.search(r"github\.com[:/]([^/]+)/(.+?)(?:\.git)?$", git("remote", "get-url", "origin", cwd=R)).groups()
    f = os.open(ZUGANG, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(f, "w") as d: d.write(f"Link zum Entwurfstisch. Wer ihn hat, sieht die Modelle. Nur privat weitergeben.\n\nhttps://{nutzer.lower()}.github.io/{repo}/#{c}\n\nCode zum Eintippen: {c}\n")
    print("Neuer Link in zugang.txt"); return c

def main():
    arg = sys.argv[1:]; probe = arg[arg.index("--probe") + 1] if "--probe" in arg else None
    index = R / "modelle/index.json"; liste = [] if "--ohne-modelle" in arg or not index.exists() else json.loads(index.read_text())
    ziel = Path(probe) if probe else Path(tempfile.mkdtemp()); ziel.mkdir(parents=True, exist_ok=True)
    if any(ziel.iterdir()): sys.exit(f"{ziel} ist nicht leer")
    # Erst alles prüfen, dann den Code anfassen
    pakete = []
    for m in liste:
        if not re.fullmatch(r"[a-z0-9-]+", m["id"]): sys.exit(f"Ungültige Modell-id „{m['id']}“: nur a-z, 0-9 und -")
        if m["id"] in [p[0] for p in pakete]: sys.exit(f"Modell-id „{m['id']}“ ist doppelt")
        if "von" in m and (m["von"] not in [x["id"] for x in liste if "von" not in x] or sum(x.get("von") == m["von"] for x in liste) > 1): sys.exit(f"„{m['id']}“: „von“ muss ein Modell auf dem Tisch nennen, je Modell nur eine vorherige Fassung")
        d = {}
        for f in sorted((R / "modelle" / m["id"]).iterdir()):
            if not ERLAUBT.match(f.name): print("  bleibt lokal:", f.name); continue
            d[f.name] = f.read_bytes()
            if f.suffix != ".bin" and (t := VERBOTEN.search(d[f.name].decode())): sys.exit(f"Abbruch: {f.name} enthält „{t[0]}“")
        pakete.append((m["id"], {**json.loads(d["modell.json"]), "von": m.get("von")}, tresor.paket(d)))
    versionen = {i: j["version"] for i, j, _ in pakete}
    for i, j, _ in pakete:
        if j["von"] and versionen[j["von"]] == j["version"]: sys.exit(f"„{j['von']}“ und die vorherige Fassung haben beide Version {j['version']}: erst in modell.json die version erhöhen")
    for n in APP: (shutil.copytree if (R / n).is_dir() else shutil.copy)(R / n, ziel / n)
    (ziel / ".nojekyll").touch(); (ziel / "robots.txt").write_text("User-agent: *\nDisallow: /\n"); (ziel / "daten").mkdir()

    code = code_holen("--neuer-code" in arg, probe); k = tresor.schluessel(code); verzeichnis = []
    for i, j, p in pakete:
        name = hmac.new(k[1], i.encode() + b"\0" + p, "sha256").hexdigest()[:32] + ".bin"   # verrät nichts, ändert sich mit dem Inhalt
        (ziel / "daten" / name).write_bytes(tresor.verschluessele(k, name, p))
        verzeichnis.append({"id": i, "name": j["name"], "version": j["version"], "versionName": j["versionName"], "farben": [f["wert"] for f in j["farben"]], "datei": name, **({"von": j["von"]} if j["von"] else {})})
    (ziel / "daten/index.bin").write_bytes(tresor.verschluessele(k, "index.bin", json.dumps(verzeichnis, ensure_ascii=False).encode()))

    geheim = [code.encode(), code.replace("-", "").encode()] + [t.encode() for i, j, _ in pakete for t in (i, j["name"], j["versionName"])]
    for f in ziel.rglob("*"):
        if not f.is_file(): continue
        b = f.read_bytes()
        if any(g in b for g in geheim): sys.exit(f"Abbruch: {f.name} verrät Code oder Modell")
        if "vendor" not in f.parts and f.suffix in {".html", ".js", ".css", ".txt"} and (t := VERBOTEN.search(b.decode())): sys.exit(f"Abbruch: {f.name} enthält „{t[0]}“")
    print("Modelle:", ", ".join(f"{v['name']} {v['version']}" + (" (vorherige Fassung)" if "von" in v else "") for v in verzeichnis) or "keine", "(verschlüsselt) |", round(sum(f.stat().st_size for f in ziel.rglob("*") if f.is_file()) / 1e6, 1), "MB")
    if probe: return
    git("init", "-q", "-b", "gh-pages", cwd=ziel)
    for n in ("user.name", "user.email"): git("config", n, git("config", n, cwd=R), cwd=ziel)
    git("add", "-A", cwd=ziel); git("commit", "-q", "-m", "Webseite: aktueller Stand", cwd=ziel)
    git("push", "-q", "--force", git("remote", "get-url", "origin", cwd=R), "gh-pages", cwd=ziel); shutil.rmtree(ziel); print("Hochgeladen.")
main()
