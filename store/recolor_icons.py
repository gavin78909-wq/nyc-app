"""Recolour the app icons from navy/yellow to Knicks-style blue/orange.

Every pixel is treated as a blend of the old navy and the old yellow, and is
redrawn as the same blend of the new blue and the new orange (alpha kept).
Usage: python3 store/recolor_icons.py   (run from the repo root, once)
"""
import numpy as np
from PIL import Image

OLD_A, OLD_B = np.array([20, 40, 70.0]), np.array([255, 196, 0.0])      # navy, yellow
NEW_A, NEW_B = np.array([0, 107, 182.0]), np.array([245, 132, 38.0])    # Knicks blue, orange
FILES = ["icon", "favicon", "splash-icon", "android-icon-foreground", "android-icon-background"]

for name in FILES:
    path = f"assets/{name}.png"
    im = Image.open(path)
    mode = im.mode
    arr = np.asarray(im.convert("RGBA")).astype(np.float64)
    rgb = arr[..., :3]
    d = OLD_B - OLD_A
    t = np.clip(((rgb - OLD_A) @ d) / (d @ d), 0, 1)[..., None]
    arr[..., :3] = NEW_A + t * (NEW_B - NEW_A)
    out = Image.fromarray(arr.round().astype(np.uint8), "RGBA")
    out.convert(mode).save(path)
    print("recoloured", path, mode)
