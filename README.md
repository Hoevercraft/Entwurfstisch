# Entwurfstisch

Kleine Web-App, mit der man 3D-Druck-Entwürfe am iPad gestaltet: mit dem Finger drehen, mit dem Stift direkt auf das
Modell malen, es wie Ton formen (Stiftdruck = Tiefe), Fotos als Vorbild anheften, Notizen schreiben und Regler schieben. Die Regler enden dort, wo es technisch nicht mehr funktioniert.
„Abschicken“ erzeugt eine Datei mit Bildern, Texten und genauen Positionen, die über das Teilen-Menü verschickt wird.
Es gibt keinen Server und kein Konto, Wünsche und Fotos bleiben auf dem Gerät. Aufnahmeorte werden aus Fotos entfernt.

- `index.html`, `app.js`, `app.css` – die App, ohne Build-Schritt
- `vendor/` – [three.js](https://threejs.org) und [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (beide MIT)
- `tools/veroeffentlichen.py` – stellt App und aktuelle Modelle auf GitHub Pages
- `tools/wuensche.py` – zerlegt eine abgeschickte Datei in Daten und Bilder
- `tools/ton.py` – überträgt Geformtes aus dieser Datei auf das echte Modell

Lokal starten: `python3 -m http.server 8765`, dann `http://localhost:8765` öffnen.

## Modelle

Modelle liegen nur lokal in `modelle/<id>/` und stehen nicht in diesem Repo. Online sind immer nur die Modelle, an denen
gerade gearbeitet wird. Ein Modell besteht aus `modell.json` (Texte, Regler, Farben, Bereiche), `form.js` (laden,
verformen, Grenzen) und Netzdaten; `modelle/index.json` listet, was auf dem Tisch liegt.
