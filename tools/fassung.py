#!/usr/bin/env python3
"""Hebt die jetzige Fassung eines Modells als „vorherige Fassung“ auf. Immer aufrufen, BEVOR eine neue Fassung gebaut wird.

  python3 tools/fassung.py otter-clicker         kopiert modelle/otter-clicker nach modelle/otter-clicker-vorher
  python3 tools/fassung.py otter-clicker --weg   nimmt die vorherige Fassung vom Tisch, der Ordner bleibt

Es gibt je Modell nur eine vorherige Fassung, eine ältere wird ersetzt.
"""
import json, shutil, sys
from pathlib import Path
M = Path(__file__).resolve().parent.parent / "modelle"; i = sys.argv[1]; v = i + "-vorher"; index = M / "index.json"
liste = json.loads(index.read_text()); da = next((m for m in liste if m["id"] == i and "von" not in m), None)
if not da: sys.exit(f"„{i}“ liegt nicht auf dem Tisch")
liste = [m for m in liste if m["id"] != v]
if "--weg" not in sys.argv:
    version = lambda o: json.loads((o / "modell.json").read_text())["version"]
    if (M / v).exists() and version(M / v) == version(M / i): print("Schon aufgehoben:", version(M / i))
    else:
        neu = M / (v + ".neu"); shutil.rmtree(neu, ignore_errors=True); shutil.copytree(M / i, neu, ignore=shutil.ignore_patterns("__pycache__")); shutil.rmtree(M / v, ignore_errors=True); neu.rename(M / v)
        print("Aufgehoben als vorherige Fassung:", version(M / v))
    liste.insert(liste.index(da) + 1, {"id": v, "name": da["name"], "von": i})
index.write_text(json.dumps(liste, ensure_ascii=False))
