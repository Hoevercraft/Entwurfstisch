#!/usr/bin/env python3
"""Stellt App und aktuelle Modelle online.

  python3 tools/veroeffentlichen.py                 alle Modelle aus modelle/index.json
  python3 tools/veroeffentlichen.py --ohne-modelle  leerer Tisch
  python3 tools/veroeffentlichen.py --probe ORDNER  nur zusammenstellen, nichts hochladen

Der Branch gh-pages besteht immer aus genau einem Commit und wird jedes Mal ersetzt. So bleibt von
entfernten Modellen kein Verlauf im Repo zurück. In main kommen Modelle nie vor (.gitignore).
"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path
R = Path(__file__).resolve().parent.parent
APP = ["index.html", "app.js", "app.css", "sw.js", "manifest.webmanifest", "icon.png", "vendor"]
ERLAUBT = re.compile(r"^(modell\.json|form\.js|grenzen\.json|[a-z0-9_]+(\.(pos|idx|glatt|tief|hoch|nah))\.bin)$")
VERBOTEN = re.compile(r"/Users/|[\w.+-]+@[\w-]+\.\w+|ghp_|github_pat_|BEGIN [A-Z ]*PRIVATE KEY")

def git(*a, cwd): return subprocess.run(["git", *a], cwd=cwd, check=True, text=True, capture_output=True).stdout.strip()

def main():
    arg = sys.argv[1:]; probe = arg[arg.index("--probe") + 1] if "--probe" in arg else None
    index = R / "modelle/index.json"; liste = [] if "--ohne-modelle" in arg or not index.exists() else json.loads(index.read_text())
    ziel = Path(probe) if probe else Path(tempfile.mkdtemp()); ziel.mkdir(parents=True, exist_ok=True)
    if any(ziel.iterdir()): sys.exit(f"{ziel} ist nicht leer")
    for n in APP: (shutil.copytree if (R / n).is_dir() else shutil.copy)(R / n, ziel / n)
    (ziel / ".nojekyll").touch(); (ziel / "robots.txt").write_text("User-agent: *\nDisallow: /\n"); (ziel / "modelle").mkdir()
    (ziel / "modelle/index.json").write_text(json.dumps(liste, ensure_ascii=False))
    for m in liste:
        (ziel / "modelle" / m["id"]).mkdir()
        for f in sorted((R / "modelle" / m["id"]).iterdir()):
            if ERLAUBT.match(f.name): shutil.copy(f, ziel / "modelle" / m["id"] / f.name)
            else: print("  bleibt lokal:", f.name)
    for f in ziel.rglob("*"):
        if f.is_file() and "vendor" not in f.parts and f.suffix in {".html", ".js", ".json", ".css", ".webmanifest", ".txt"} and (t := VERBOTEN.search(f.read_text())):
            sys.exit(f"Abbruch: {f.name} enthält „{t[0]}“")
    print("Modelle:", ", ".join(m["name"] for m in liste) or "keine", "|", round(sum(f.stat().st_size for f in ziel.rglob("*") if f.is_file()) / 1e6, 1), "MB")
    if probe: return
    git("init", "-q", "-b", "gh-pages", cwd=ziel)
    for k in ("user.name", "user.email"): git("config", k, git("config", k, cwd=R), cwd=ziel)
    git("add", "-A", cwd=ziel); git("commit", "-q", "-m", "Webseite: aktueller Stand", cwd=ziel)
    git("push", "-q", "--force", git("remote", "get-url", "origin", cwd=R), "gh-pages", cwd=ziel); shutil.rmtree(ziel); print("Hochgeladen.")
main()
