# Makes the photos the phone test uses: python3 tests/photos.py folder (needs pillow, numpy and pillow-heif)
import sys, os, numpy as np, pillow_heif
from PIL import Image, ImageDraw
out = sys.argv[1]; os.makedirs(out, exist_ok=True); r = np.random.default_rng(5)
def scene(w, h, sky, ground):
    y = np.linspace(0, 1, h)[:, None, None]; a = np.repeat((np.array(sky[0]) * (1 - y) + np.array(sky[1]) * y), w, 1); a[int(h * .6):] = ground; a += r.normal(0, 5, (h, w, 1)); i = Image.fromarray(np.uint8(np.clip(a, 0, 255))); d = ImageDraw.Draw(i)
    d.ellipse([w * .62, h * .22, w * .62 + h * .08, h * .3], fill=(252, 246, 224)); s = min(w, h) // 10
    for k in range(60): x, t = r.integers(0, w), r.integers(int(h * .6), h); d.rectangle([x, t, x + r.integers(9, 200), t + r.integers(9, 120)], fill=tuple(int(v) for v in r.integers(30, 220, 3)))
    for box, c in (((0, 0), (230, 30, 30)), ((w - s, 0), (30, 200, 30)), ((0, h - s), (30, 60, 230)), ((w - s, h - s), (240, 220, 30))): d.rectangle([*box, box[0] + s, box[1] + s], fill=c) # which corner is which
    return i
def when(day, turn=0):
    e = Image.Exif(); e[0x132] = f'2026:12:{day} 10:00:00'; e.get_ifd(0x8769)[0x9003] = e[0x132]
    if turn: e[0x112] = turn
    return e # the picker names each photo by the day it was taken
day = scene(4000, 3000, ((196, 146, 78), (242, 222, 160)), (150, 78, 34)); day.save(out + '/day.jpg', quality=95, exif=when(21))
scene(3000, 4000, ((40, 60, 120), (220, 150, 110)), (40, 40, 60)).rotate(90, expand=True).save(out + '/turned.jpg', quality=95, exif=when(22, 6)) # upright, stored sideways
night = scene(4000, 3000, ((8, 10, 24), (20, 24, 50)), (16, 14, 20)); night.save(out + '/night.jpg', quality=95, exif=when(23))
pillow_heif.register_heif_opener(); day.resize((3000, 2250)).save(out + '/apple.heic', quality=90, exif=when(24).tobytes())
