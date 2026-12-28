# Entwurfstisch – Hinweise für Claude

Öffentliches Repo. Sprache: Deutsch.

- **Nichts Privates:** keine Namen, E-Mail-Adressen, Pfade, Zeichnungen oder Notizen, keine Druckdateien und kein Modell-Quellcode.
  Commits laufen mit der GitHub-noreply-Adresse (lokal eingestellt).
- **Modelle nie nach `main`.** Sie liegen lokal in `modelle/` (ignoriert) und gehen nur über `tools/veroeffentlichen.py` online.
  Der Branch `gh-pages` ist dabei immer ein einziger, ersetzter Commit. Das ist der einzige erlaubte Force-Push.
- **Zugang:** `zugang.txt` (ignoriert) enthält den geheimen Link. Nie committen, nicht ausgeben, nicht in Tests online verwenden.
  Modelle gehen nur verschlüsselt online (`tools/tresor.py`, Gegenstück „Tür“ in `app.js`: beide immer zusammen ändern).
  `--neuer-code` nur, wenn der Nutzer es will: Danach braucht jedes Gerät den neuen Link.
- **Mehrere Modelle:** je ein Ordner und Eintrag in `modelle/index.json`, id nur aus `a-z0-9-`. `form.js` ohne Importe.
  Erste Fassung ohne Vorgänger: `"vorherName": null` blendet den Vergleich aus (`forme(…, true)` muss trotzdem etwas liefern).
- **Final heißt raus:** Eintrag (auch den mit `-vorher`) aus `modelle/index.json` nehmen und neu veröffentlichen. Den lokalen Ordner nur nach Rückfrage löschen.
- **Runde:** Wunschdatei mit `tools/wuensche.py` nach `wuensche/` zerlegen, Modell im Quell-Repo ändern und dort prüfen,
  `export.py` des Modells laufen lassen, in `modell.json` `version`, `versionName` und `neu` anpassen, veröffentlichen.
  Vorher `python3 tools/fassung.py <id>` aufrufen: Die jetzige Fassung bleibt dann als „Vorherige Fassung“ mit Entwurf und Fotos auf dem Tisch
  (Ordner `<id>-vorher`, in `index.json` mit `von`). Es gibt je Modell nur eine; Entwürfe noch älterer Fassungen räumt die App weg.
- **Geformtes** (`ton` in `daten.json`) mit `tools/ton.py` aufs Quellmodell übertragen, danach dort prüfen. **Fotos** (`foto_1.jpg` …) sind
  Vorbilder zum Ansehen: Stil übernehmen, nicht kopieren. `*.tief.bin` und `*.hoch.bin` begrenzen das Formen je Netzpunkt.
- Ändert sich ein Netz, muss `version` hoch, sonst passen gespeicherte Striche und Formen nicht mehr.
- Die Grenzen in der App sind eine Vorprüfung. Entscheidend ist die Prüfung im Quell-Repo.
- Vor dem Veröffentlichen im Browser testen (Stift über PointerEvents mit `pointerType: "pen"`).
