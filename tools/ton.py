"""Überträgt Geformtes aus einer Wunschdatei auf ein anderes Netz desselben Teils.

    v_neu = ton.anwenden(v, normalen, daten["ton"]["katze"])     # v in mm, Lage wie in der App (werte aus daten.json)
"""
import numpy as np
from scipy.spatial import cKDTree

def anwenden(v, normalen, ton, radius=1.0, k=6):
    """Verschiebt jeden Punkt entlang der Normalen um den Wert der nächsten geformten Punkte (d in mm, minus = tiefer)."""
    p, n, d = np.reshape(ton["ort"], (-1, 3)), np.reshape(ton["normale"], (-1, 3)), np.asarray(ton["d"], float)
    a, i = cKDTree(p).query(v, k=min(k, len(p)), distance_upper_bound=radius); a, i = a.reshape(len(v), -1), i.reshape(len(v), -1)
    ok = np.isfinite(a); i = np.where(ok, i, 0); ok &= np.einsum("ijk,ik->ij", n[i], normalen) > .2      # nur gleiche Seite, dünne Stellen nicht durchgreifen
    w = np.where(ok, 1 / (np.where(ok, a, 1) + .05) ** 2, 0); s = w.sum(1); rand = np.clip((radius - np.where(ok, a, radius).min(1)) / radius, 0, 1)
    return v + normalen * (np.where(s > 0, (w * d[i]).sum(1) / np.maximum(s, 1e-9), 0) * np.minimum(1, rand * 1.6))[:, None]
