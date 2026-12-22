"""Shrinks the 4320 x 5760 library to phone-friendly files for the app.
   python prepare_app_assets.py <library folder> <www folder>      needs: pip install pillow"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
LIB, WWW = sys.argv[1:3]
ORDER = "light_volume light_leaks sun_rays lens_flares bokeh glass_prism rain snow fog lightning water_drops stars aurora underwater falling smoke embers shadows film_dust".split()

def one(e):
    im = Image.open(os.path.join(LIB, e["file"]))
    key = f'{e["category"]}-{e["name"]}'
    q = 80 if im.mode == "RGB" else 84
    im.resize((3072, 4096), Image.LANCZOS).save(f"{WWW}/fx/{key}.webp", quality=q, alpha_quality=90, method=4)
    im.resize((210, 280), Image.LANCZOS).save(f"{WWW}/th/{key}.webp", quality=78, method=4)
    return dict(id=key, cat=e["category"], name=e["name"].replace("_", " ").capitalize(), blend=e["blend"])

if __name__ == "__main__":
    m = json.load(open(os.path.join(LIB, "manifest.json")))
    m.sort(key=lambda e: (ORDER.index(e["category"]), e["file"]))
    with ProcessPoolExecutor(2) as p:
        out = list(p.map(one, m, chunksize=4))
    with open(f"{WWW}/js/effects.js", "w") as f:
        f.write("// Made by tools/prepare_app_assets.py\nexport const EFFECTS = " + json.dumps(out, indent=0) + ";\n")
    print(len(out))
