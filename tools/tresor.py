"""Verschlüsselt, was online geht. Gegenstück in app.js („Tür“).

Code: 25 zufällige Zeichen (125 Bit). Schlüssel: PBKDF2-SHA256 → 32 Byte AES + 32 Byte HMAC.
Datei: IV (16) + AES-256-CBC + HMAC-SHA256 (32) über Dateiname, IV und Inhalt. AES kommt aus macOS (CommonCrypto).
"""
import ctypes, gzip, hashlib, hmac, json, os, re, secrets, struct
from pathlib import Path
ZEICHEN = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"   # ohne I, L, O, U: nicht zu verwechseln
RUNDEN = 100_000

def neuer_code(): return "-".join("".join(secrets.choice(ZEICHEN) for _ in range(5)) for _ in range(5))
def lese_code(datei):
    m = re.search(r"#([0-9A-Z]{5}(?:-[0-9A-Z]{5}){4})\b", Path(datei).read_text())
    if not m: raise SystemExit(f"In {datei} steht kein gültiger Link.")
    return m[1]
def schluessel(code): k = hashlib.pbkdf2_hmac("sha256", code.replace("-", "").encode(), b"entwurfstisch-tuer-1", RUNDEN, 64); return k[:32], k[32:]

def verschluessele(k, name, daten):
    iv = os.urandom(16); aus = ctypes.create_string_buffer(len(daten) + 16); n = ctypes.c_size_t()
    f = ctypes.CDLL("/usr/lib/libSystem.B.dylib").CCCrypt
    f.argtypes = [ctypes.c_uint32] * 3 + [ctypes.c_char_p, ctypes.c_size_t, ctypes.c_char_p, ctypes.c_char_p, ctypes.c_size_t, ctypes.c_void_p, ctypes.c_size_t, ctypes.POINTER(ctypes.c_size_t)]
    if f(0, 0, 1, k[0], 32, iv, daten, len(daten), aus, len(aus), ctypes.byref(n)): raise SystemExit("Verschlüsseln fehlgeschlagen")
    c = iv + aus.raw[:n.value]; return c + hmac.new(k[1], name.encode() + b"\0" + c, "sha256").digest()

def paket(dateien):
    """{Name: Bytes} → ein komprimiertes Paket: Länge des Verzeichnisses, Verzeichnis, Inhalte."""
    v, o = {}, 0
    for n, b in dateien.items(): v[n] = [o, len(b)]; o += len(b)
    kopf = json.dumps(v).encode(); return gzip.compress(struct.pack("<I", len(kopf)) + kopf + b"".join(dateien.values()), 9, mtime=0)
