# Renders Bloop's film grain tile: "film, quiet whites".
# Usage: python3 scripts/render-grain.py   (needs numpy + Pillow)
# Writes src/assets/grain/film-tame.png and site/img/grain.png: a seamless 384x384 RGBA tile.
# The app and the site draw it one tile pixel per screen pixel, at 32% opacity, re-rolled 12x a second.
import os
import numpy as np
from PIL import Image

N = 384
ROOT = os.path.join(os.path.dirname(__file__), '..')
rng = np.random.default_rng(11)
n = rng.normal(0, 1, (N, N))

# Dark specks carry the texture; white specks are turned well down so colours never go milky.
alpha = np.clip(np.where(n < 0, -n * 72, n * 22), 0, 255).astype(np.uint8)
tone = np.where(n < 0, 25, 255).astype(np.uint8)
img = np.dstack([tone, tone, tone, alpha])

for out in ('src/assets/grain/film-tame.png', 'site/img/grain.png'):
    Image.fromarray(img).save(os.path.join(ROOT, out), optimize=True)
print('ok')
