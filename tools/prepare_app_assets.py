"""Shrinks the 4320 x 5760 library to phone-friendly files for the app.
   python prepare_app_assets.py <library folder> <www folder>      needs: pip install pillow"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
LIB, WWW = sys.argv[1:3]
ORDER = "light_volume light_leaks sun_rays lens_flares bokeh glass_prism rain snow fog lightning water_drops stars aurora underwater falling smoke embers shadows film_dust".split()

# How an effect behaves past its own border, across and down:
#   0 nothing there (it has already faded out), 1 repeats, 2 mirrors, 3 the edge carries on, 4 repeats exactly
EDGE = dict(light_volume=(0, 0), light_leaks=(0, 0), sun_rays=(0, 0), lens_flares=(0, 0), lightning=(0, 0), aurora=(0, 0), glass_prism=(0, 0),
            fog=(2, 2), smoke=(2, 2), embers=(1, 2))
SIZE = dict(light_volume=1.7, sun_rays=2.3, lens_flares=1.7, lightning=1.7, aurora=1.7, glass_prism=1.7, light_leaks=2.3)
SPOTS = [(-.42, -.18), (.42, -.10), (.06, -.44), (-.05, .44), (-.44, .16), (.44, .20), (-.32, -.40), (.36, .40), (.34, -.40), (-.36, .38)]

# Fine effects are shown closer up in the picker, so each one can be told apart.
CLOSE = dict(rain=2.8, snow=2.4, film_dust=2.4, water_drops=2, stars=2.2, falling=1.6, embers=1.9, bokeh=1.3)


def one(e):
    im = Image.open(os.path.join(LIB, e["file"]))
    key = f'{e["category"]}-{e["name"]}'
    big = Image.open(os.path.join(LIB, e["lens"])) if "lens" in e else im
    q = 82 if "lens" in e else 80 if im.mode == "RGB" else 84
    big.resize((3072, 4096), Image.LANCZOS).save(f"{WWW}/fx/{key}.webp", quality=q, alpha_quality=90, method=4)
    size, n = SIZE.get(e["category"], 1), int(e["file"].split("/")[1][len(e["category"]) + 1:][:2])
    ax, ay = e["anchor"]                         # where the source sits in the photo
    pivot = ((ax - .5) / size + .5, (ay - .5) / size + .5) if e["category"] not in ("light_leaks", "sun_rays") else (.5, .5)
    at = (.5 + SPOTS[n - 1][0], .5 + SPOTS[n - 1][1]) if e["category"] == "light_leaks" else (ax, ay)
    px, py = (min(.95, max(.05, v)) for v in at)  # always start with the source in view
    t = im.resize((420, 560), Image.LANCZOS)     # the thumbnail shows the effect as it first lands on a photo
    if size > 1:
        t = t.transform((420, 560), Image.AFFINE, (1 / size, 0, 420 * (pivot[0] - px / size), 0, 1 / size, 560 * (pivot[1] - py / size)), Image.BICUBIC)
    if e["category"] in CLOSE:
        z = CLOSE[e["category"]]
        t = im.resize((round(420 * z), round(560 * z)), Image.LANCZOS).crop((round(210 * z) - 210, round(280 * z) - 280, round(210 * z) + 210, round(280 * z) + 280))
    r = 210
    t.crop((int(210 - r), int(280 - r), int(210 + r), int(280 + r))).resize((216, 216), Image.LANCZOS).save(f"{WWW}/th/{key}.webp", quality=78, method=4)
    edge = (4, 4) if e["name"] in ("blinds", "light_slits") or "lens" in e else (3, 3) if e["name"] in ("window", "soft_window") else EDGE.get(e["category"], (1, 1))
    return dict(id=key, cat=e["category"], name=e["name"].replace("_", " ").capitalize(), blend="normal" if "lens" in e else e["blend"], size=size, at=[round(v, 4) for v in at], pivot=[round(v, 4) for v in pivot], edge=edge)

if __name__ == "__main__":
    m = json.load(open(os.path.join(LIB, "manifest.json")))
    m.sort(key=lambda e: (ORDER.index(e["category"]), e["file"]))
    with ProcessPoolExecutor(2) as p:
        out = list(p.map(one, m, chunksize=4))
    with open(f"{WWW}/js/effects.js", "w") as f:
        f.write("// Made by tools/prepare_app_assets.py\nexport const EFFECTS = " + json.dumps(out, indent=0) + ";\n")
    print(len(out))
