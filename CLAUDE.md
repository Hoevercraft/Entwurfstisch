# Entwurfstisch – Hinweise für Claude

Öffentliches Repo. Sprache: Deutsch.

- **Nichts Privates:** keine Namen, E-Mail-Adressen, Pfade, Zeichnungen oder Notizen, keine Druckdateien und kein Modell-Quellcode.
  Commits laufen mit der GitHub-noreply-Adresse (lokal eingestellt).
- **Modelle nie nach `main`.** Sie liegen lokal in `modelle/` (ignoriert) und gehen nur über `tools/veroeffentlichen.py` online.
  Der Branch `gh-pages` ist dabei immer ein einziger, ersetzter Commit. Das ist der einzige erlaubte Force-Push.
- **Final heißt raus:** Eintrag aus `modelle/index.json` nehmen und neu veröffentlichen. Den lokalen Ordner nur nach Rückfrage löschen.
- **Runde:** Wunschdatei mit `tools/wuensche.py` nach `wuensche/` zerlegen, Modell im Quell-Repo ändern und dort prüfen,
  `export.py` des Modells laufen lassen, in `modell.json` `version`, `versionName` und `neu` anpassen, veröffentlichen.
  Eine neue `version` verwirft die Striche der alten auf dem iPad.
- Die Grenzen in der App sind eine Vorprüfung. Entscheidend ist die Prüfung im Quell-Repo.
- Vor dem Veröffentlichen im Browser testen (Stift über PointerEvents mit `pointerType: "pen"`).
