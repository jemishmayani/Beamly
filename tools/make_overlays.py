"""Original photo-overlay library, made entirely from code.

    pip install numpy opencv-python-headless numba
    python make_overlays_v2.py [output_folder] [seed] [scale]

scale 2 = 4320 x 5760 (default), 3 = 6480 x 8640. Change the seed for a new set.
Blend modes are listed in manifest.json (screen / multiply / normal).
"""
import json, os, sys, zlib
from multiprocessing import Pool
import cv2
import numpy as np
from numba import njit

W, H = 2160, 2880                      # design units; soft light is computed on this grid
OUT = sys.argv[1] if len(sys.argv) > 1 else "library"
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 7
S = int(sys.argv[3]) if len(sys.argv) > 3 else 2
FW, FH = W * S, H * S                  # fine detail is drawn straight onto this grid
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cv2.setNumThreads(1)

# Light effects are drawn on a frame larger than the photo and fade to nothing before its border.
# They can then be moved, turned or shrunk without a visible edge. The app reads these numbers.
EXTEND = dict(light_volume=1.7, sun_rays=2.3, lens_flares=1.7, lightning=1.7, aurora=1.7, glass_prism=1.7)
E = 1.0

# What an effect does past its own border, so that nothing ever turns the wrong way when it is moved, shrunk or rotated.
# There is no mirroring anywhere. (how much larger than the photo it is drawn, across, down):
#   4 repeats exactly: whatever leaves on one side comes back in on the other, with the same direction
#   3 carries on: drawn on past the photo until it is even, such as solid mist below the ground line
#   5 never runs out: one single structure drawn past the photo. The app keeps it large enough to cover everything
TILE, BAND, SIDE, ROUND, WHOLE = (1.0, 4, 4), (1.6, 4, 3), (1.6, 3, 4), (1.6, 3, 3), (1.7, 5, 5)
GROUND = (1.8, 4, 3, .35)              # the fourth number moves the frame down, for effects that rise from the ground
RULE = {"rain": TILE, "snow": TILE, "bokeh": TILE, "falling": TILE, "film_dust": TILE, "underwater": TILE, "stars": TILE, "fog": TILE, "smoke": TILE, "embers": GROUND,
        "fog/ground_mist": GROUND, "fog/blue_hour": GROUND, "fog/valley": BAND, "fog/low_cloud": BAND, "smoke/ground": GROUND, "smoke/violet": GROUND,
        "fog/side_drift": SIDE, "smoke/side_smoke": SIDE, "fog/fog_frame": ROUND, "smoke/rising": ROUND,
        "stars/milky_way": WHOLE, "stars/purple_galaxy": WHOLE, "stars/warm_galaxy": WHOLE, "stars/star_trails": WHOLE, "stars/long_trails": WHOLE,
        "shadows/palm": WHOLE, "shadows/leaves": WHOLE, "shadows/branch": WHOLE, "shadows/canopy": WHOLE}
JOIN, WX, WY, OY = False, False, False, 0.0     # set for each effect: follows a rule, repeats across, repeats down

# The point an effect turns and grows around, as a fraction of the photo: the lamp, the sun, the ground.
# Effects that place their source by chance report it themselves. Anything else uses the middle.
ANCHOR = {"fog/ground_mist": (.5, .92), "fog/blue_hour": (.5, .92), "fog/valley": (.5, .58), "fog/low_cloud": (.5, .08), "fog/side_drift": (.08, .5),
          "smoke/rising": (.5, .95), "smoke/ground": (.5, .92), "smoke/violet": (.5, .92), "embers": (.5, .95), "aurora": (.5, .5),
          "shadows/window": (.4355, .527), "shadows/soft_window": (.4355, .527)}


def set_frame(e):
    global E, xx, yy
    E = e
    gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
    xx, yy = (gx - W / 2) * e + W / 2, (gy - H / 2) * e + H / 2 + OY * H


def border_fade():
    gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
    q = ((np.abs(gx / W * 2 - 1)) ** 2.8 + (np.abs(gy / H * 2 - 1)) ** 2.8) ** (1 / 2.8)
    t = np.clip((q - .56) / .42, 0, 1)
    return (1 - t * t * (3 - 2 * t)).astype(np.float32)


# ---------- drawing kernels ----------
@njit(fastmath=True, cache=True)
def _caps(buf, P, wx, wy):
    """Additive soft discs, polygons and tapered streaks with exact antialiasing."""
    h, w = buf.shape[:2]
    for k in range(P.shape[0]):
        x0, y0, x1, y1, r, soft, rim, fade, sides, rot, cr, cg, cb = P[k]
        pad = r + soft + 1
        xa, xb = int(np.floor(min(x0, x1) - pad)), int(max(x0, x1) + pad) + 1
        ya, yb = int(np.floor(min(y0, y1) - pad)), int(max(y0, y1) + pad) + 1
        if not wx:
            xa, xb = max(0, xa), min(w, xb)
        if not wy:
            ya, yb = max(0, ya), min(h, yb)
        ex, ey = x1 - x0, y1 - y0
        L = ex * ex + ey * ey
        for y in range(ya, yb):
            for x in range(xa, xb):
                dx, dy, f = x - x0, y - y0, 1.0
                if L > 0:
                    t = min(1.0, max(0.0, (dx * ex + dy * ey) / L))
                    dx, dy = dx - t * ex, dy - t * ey
                    f = 1 - fade * (2 * t - 1) ** 2
                d2 = dx * dx + dy * dy
                if d2 > pad * pad:
                    continue
                d = np.sqrt(d2)
                if sides > 0:
                    seg = 2 * np.pi / sides
                    d *= np.cos((np.arctan2(dy, dx) - rot) % seg - seg / 2) / np.cos(seg / 2)
                q = (r * f + soft - d) / (2 * soft)
                if q <= 0:
                    continue
                q = min(1.0, q)
                v = q * q * (3 - 2 * q) * f
                if rim > 0:
                    v *= 1 - rim + rim * min(1.0, d / r) ** 6
                j, i = y % h, x % w
                buf[j, i, 0] += v * cr; buf[j, i, 1] += v * cg; buf[j, i, 2] += v * cb


@njit(fastmath=True, cache=True)
def _stamps(buf, X, Y, sg, C, wx, wy):
    h, w = buf.shape[:2]
    for k in range(X.shape[0]):
        s = sg[k]; R = 3 * s
        xa, xb, ya, yb = int(np.floor(X[k] - R)), int(X[k] + R) + 2, int(np.floor(Y[k] - R)), int(Y[k] + R) + 2
        if not wx:
            xa, xb = max(0, xa), min(w, xb)
        if not wy:
            ya, yb = max(0, ya), min(h, yb)
        for y in range(ya, yb):
            for x in range(xa, xb):
                v = np.exp(-((x - X[k]) ** 2 + (y - Y[k]) ** 2) / (2 * s * s))
                for c in range(3):
                    buf[y % h, x % w, c] += v * C[k, c]


@njit(fastmath=True, cache=True)
def _drops(buf, P):
    """Water beads: dark centre, bright lower crescent, small highlight."""
    h, w = buf.shape[:2]
    for k in range(P.shape[0]):
        xc, yc, r, e, a2, p2, a3, p3, b = P[k]
        R = r * 1.35 * e + 2
        for y in range(max(0, int(yc - R)), min(h, int(yc + R) + 1)):
            for x in range(max(0, int(xc - R)), min(w, int(xc + R) + 1)):
                u, v = (x - xc) / r, (y - yc) / (r * e)
                th = np.arctan2(v, u)
                q = np.sqrt(u * u + v * v) / (1 + a2 * np.cos(2 * th + p2) + a3 * np.cos(3 * th + p3))
                if q >= 1:
                    continue
                edge = min(1.0, (1 - q) * r / 1.6)
                m = min(1.0, max(0.0, (q - .5) / .45)); m = m * m * (3 - 2 * m)
                low = (.5 + .5 * v / (q + 1e-4)) ** 2
                sp = np.exp(-((u + .33) ** 2 + (v + .42) ** 2) / .016)
                val = edge * b * (.05 + .13 * (v * .5 + .5) + .75 * m * low + .16 * m + sp * 1.1)
                for c in range(3):
                    buf[y, x, c] += val


@njit(fastmath=True, cache=True)
def _lenses(nx, ny, sh, al, P):
    """The same beads as tiny lenses: which way each point bends the view, and its shading.
    Beads that cross a border come back in on the other side, so the picture repeats exactly."""
    h, w = nx.shape
    near = np.full((h, w), 9.0, np.float32)
    for k in range(P.shape[0]):
        xc, yc, r, e, a2, p2, a3, p3, b = P[k]
        R = r * 1.35 * e + 2
        for yi in range(int(yc - R), int(yc + R) + 1):
            for xi in range(int(xc - R), int(xc + R) + 1):
                u, v = (xi - xc) / r, (yi - yc) / (r * e)
                th = np.arctan2(v, u)
                q = np.sqrt(u * u + v * v) / (1 + a2 * np.cos(2 * th + p2) + a3 * np.cos(3 * th + p3))
                y, x = yi % h, xi % w
                if q >= 1 or q >= near[y, x]:
                    continue
                near[y, x] = q
                g = q * (.6 + .4 * q ** 3)
                rim = min(1.0, max(0.0, (q - .72) / .28)); rim = rim * rim
                m = min(1.0, max(0.0, (q - .35) / .5)) * (1 - rim)
                low = (.5 + .5 * v / (q + 1e-4)) ** 2
                sp = np.exp(-((u + .33) ** 2 + (v + .42) ** 2) / .012) + .35 * np.exp(-((u - .36) ** 2 + (v - .5) ** 2) / .02)
                nx[y, x] = np.cos(th) * g
                ny[y, x] = np.sin(th) * g
                sh[y, x] = .5 - (.36 - .22 * low) * rim - .07 * (1 - low) * m + .10 * low * m + .5 * min(1.0, sp) * (.6 + .4 * b)
                al[y, x] = min(1.0, (1 - q) * r / 1.6)


@njit(fastmath=True, cache=True)
def _photons(gx, gy, out):
    """Light bent by a water surface, landing on the frame."""
    h, w = out.shape
    for y in range(h):
        for x in range(w):
            px, py = x + gx[y, x], y + gy[y, x]
            a, b = int(np.floor(px)), int(np.floor(py))
            fx, fy = px - a, py - b
            a, b = a % w, b % h
            c, d = (a + 1) % w, (b + 1) % h
            out[b, a] += (1 - fx) * (1 - fy); out[b, c] += fx * (1 - fy)
            out[d, a] += (1 - fx) * fy; out[d, c] += fx * fy


@njit(fastmath=True, cache=True)
def _to8(img, gain, tone, seed):
    """Tone curve plus fine dither, so gradients never band when zoomed."""
    np.random.seed(seed)
    h, w = img.shape[:2]
    out = np.empty((h, w, 3), np.uint8)
    for y in range(h):
        for x in range(w):
            n = np.random.random() * 1.4 - .2
            for c in range(3):
                v = img[y, x, c]
                v = 1 - np.exp(-v * gain) if tone else v * gain
                v = v * 255
                v = v + n if v > .6 else 0.0
                out[y, x, 2 - c] = int(min(255.0, max(0.0, v)))
    return out


# ---------- helpers ----------
def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def pal(s):
    return np.array([rgb(c) for c in s.split()])


def canvas():
    return np.zeros((FH, FW, 3), np.float32)


def up(a):
    return cv2.resize(a, (FW, FH), interpolation=cv2.INTER_CUBIC)


def caps(buf, x0, y0, x1, y1, r, soft, col, rim=0, fade=0, sides=0, rot=0):
    n = len(x0)
    f = lambda v: np.broadcast_to(np.asarray(v, np.float64), n)
    X, Y = (lambda v: ((f(v) - W / 2) / E + W / 2) * S), (lambda v: ((f(v) - H / 2 - OY * H) / E + H / 2) * S)
    P = np.stack([X(x0), Y(y0), X(x1), Y(y1), f(r) * S / E, np.maximum(f(soft) * S / E, .7),
                  f(rim), f(fade), f(sides), f(rot)], 1)
    _caps(buf, np.concatenate([P, np.broadcast_to(col, (n, 3))], 1).astype(np.float64), WX, WY)


def discs(buf, x, y, r, soft, col, **k):
    caps(buf, x, y, x, y, r, soft, col, **k)


def path(buf, x, y, sigma, col):
    """Smooth line of constant brightness through the given points."""
    x, y, s = ((np.asarray(x) - W / 2) / E + W / 2) * S, ((np.asarray(y) - H / 2 - OY * H) / E + H / 2) * S, max(.6, sigma * S / E)
    L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
    n = int(L[-1] / (s * .5)) + 2
    q = np.linspace(0, L[-1], n)
    C = np.broadcast_to(np.asarray(col, np.float64) * .2, (n, 3))
    _stamps(buf, np.interp(q, L, x), np.interp(q, L, y), np.full(n, s), np.ascontiguousarray(C), WX, WY)


def around(a, p):
    """The picture with a margin of p: the other side where it repeats, its own edge where it doesn't."""
    rest = ((0, 0),) * (a.ndim - 2)
    a = np.pad(a, ((0, 0), (p, p)) + rest, "wrap" if WX else "edge")
    return np.pad(a, ((p, p), (0, 0)) + rest, "wrap" if WY else "edge")


def blur(a, s):
    if JOIN:
        p = int(4 * s / E) + 8
        return soften(around(a, p), s)[p:-p, p:-p]
    return soften(a, s)


def soften(a, s):
    s = s / E
    k = max(1, int(s / 6))
    if k == 1:
        return cv2.GaussianBlur(a, (0, 0), s)
    h, w = a.shape[:2]
    small = cv2.resize(a, (w // k, h // k), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(small, (0, 0), s / k), (w, h), interpolation=cv2.INTER_CUBIC)


def noise(r, cells, octaves=6, stretch=1.0, gain=0.5):
    out, amp = np.zeros((H, W), np.float32), 1.0
    for o in range(octaves):
        n = cells * 2 ** o
        if JOIN:                                # as many cells per photo as ever, closing up on themselves where the effect repeats
            nx, ny = max(2, round(n * E)), max(2, round(n * E * H / W * stretch))
            g = around(r.random((ny, nx)).astype(np.float32), 3) if WX and WY else r.random((ny + 6, nx + 6)).astype(np.float32)
            if WX and not WY:
                g[:, :3], g[:, -3:] = g[:, nx:nx + 3], g[:, 3:6]
            if WY and not WX:
                g[:3], g[-3:] = g[ny:ny + 3], g[3:6]
            mx, my = (np.arange(W) + .5) / W * nx + 2.5, (np.arange(H) + .5) / H * ny + 2.5
            out += np.float32(amp) * cv2.remap(g, *np.meshgrid(mx.astype(np.float32), my.astype(np.float32)), cv2.INTER_CUBIC)
            amp *= gain
            continue
        g = r.random((int(n * H / W * stretch) + 4, n + 4)).astype(np.float32)
        out += np.float32(amp) * cv2.resize(g, (W, H), interpolation=cv2.INTER_CUBIC)
        amp *= gain
    lo, hi = np.percentile(out[::8, ::8], [1, 99])
    return np.clip((out - lo) / (hi - lo), 0, 1).astype(np.float32)


def line_noise(r, n, cells, octaves=3):
    out = sum(cv2.resize(r.random((1, cells * 2 ** o + 3)).astype(np.float32), (n, 1),
                         interpolation=cv2.INTER_CUBIC)[0] * .5 ** o for o in range(octaves))
    return (out - out.min()) / (np.ptp(out) + 1e-6)


def warp(a, r, amount):
    dx, dy = noise(r, 3, 4) - .5, noise(r, 3, 4) - .5
    if JOIN:
        gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
        x, y = gx + dx * np.float32(amount / E), gy + dy * np.float32(amount / E)
        x, y = x % W if WX else np.clip(x, 0, W - 1), y % H if WY else np.clip(y, 0, H - 1)
        return cv2.remap(a, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    return cv2.remap(a, xx + dx * np.float32(amount), yy + dy * np.float32(amount), cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_REFLECT)


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def write(cat, i, name, im8, blend, ext="jpg"):
    file = f"{cat}/{cat}_{i + 1:02d}_{name}.{ext}"
    for d in (cat, f"thumbnails/{cat}"):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    opts = [cv2.IMWRITE_JPEG_QUALITY, 92] if ext == "jpg" else [cv2.IMWRITE_PNG_COMPRESSION, 4]
    cv2.imwrite(os.path.join(OUT, file), im8, opts)
    thumb = f"thumbnails/{file}"
    cv2.imwrite(os.path.join(OUT, thumb), cv2.resize(im8, (450, 600), interpolation=cv2.INTER_AREA),
                [cv2.IMWRITE_JPEG_QUALITY, 88] if ext == "jpg" else [])
    return dict(file=file, thumbnail=thumb, category=cat, name=name, blend=blend,
                default_opacity=.8, width=FW, height=FH)


def rule_edge(name, cat):
    return tuple((RULE.get(f"{cat}/{name}") or RULE.get(cat))[1:3])


def even_out(a, across, down):
    """Where an effect carries on past its border, its last strip melts into a plain glow, so carrying it on never draws lines."""
    for axis, mode in ((0, down), (1, across)):
        if mode != 3:
            continue
        n = a.shape[axis] // 9
        t = np.linspace(0, 1, n, dtype=np.float32)
        t = t * t * (3 - 2 * t)
        b = a if axis == 0 else a.transpose(1, 0, 2)
        for v in (b, b[::-1]):
            row = v[-n // 3:].mean(0, keepdims=True)
            k = row.shape[1]
            row = cv2.GaussianBlur(np.tile(row, (1, 3, 1)) if (WX if axis == 0 else WY) else np.pad(row, ((0, 0), (k, k), (0, 0)), "edge"), (0, 0), sigmaX=k * .04, sigmaY=.01)
            row = row.reshape(1, 3 * k, 3)[:, k:2 * k]
            v[-n:] = v[-n:] * (1 - t[:, None, None]) + row * t[:, None, None]


def finish(cat, i, name, soft=None, sharp=None, gain=1.0, tone=True, blend="screen"):
    if soft is not None:
        full = up(np.ascontiguousarray(soft, np.float32))
        sharp = full if sharp is None else cv2.add(sharp, full, dst=sharp)
    if JOIN and rule_edge(name, cat) != (4, 4):
        even_out(sharp, *rule_edge(name, cat))
    if E > 1 and not JOIN:
        sharp *= up(border_fade())[..., None].clip(0, 1)
    return write(cat, i, name, _to8(sharp, gain, tone, i + 1), blend)


# ---------- effects ----------
def light_leaks(r, i, name, cols):
    """A round, uneven glow that dies away in every direction."""
    img, cols = np.zeros((H, W, 3), np.float32), pal(cols)
    x, y = (xx - W / 2) / (W / 2), (yy - H / 2) / (W / 2)
    wob = noise(r, 2, 3) - .5
    for j, c in enumerate(cols):
        for _ in range(2):
            a, d = r.uniform(0, 6.28), r.uniform(.02, .17)
            q = np.hypot((x - d * np.cos(a)) * r.uniform(.8, 1.2), (y - d * np.sin(a)) * r.uniform(.8, 1.2))
            img += np.exp(-((q + wob * .08) / r.uniform(.24, .48)) ** 2)[..., None] * c * r.uniform(.4, .75)
    core = np.exp(-(np.hypot(x, y) / .17) ** 2) * .55
    img += core[..., None] * (cols[1] * .5 + .5)
    return dict(soft=img * (1 - smooth(np.hypot(x, y) + wob * .05, .12, .95))[..., None], gain=1.2)


def sun_rays(r, i, name, cx, cy, c):
    dx, dy = xx - W / 2, yy - H / 2         # the sun is drawn in the middle, so it shines every way
    dist = np.hypot(dx, dy) / H
    t, prof = np.linspace(-np.pi, np.pi, 8192), np.zeros(8192)
    for _ in range(150):
        q = np.abs(t - r.uniform(-np.pi, np.pi))
        prof += r.random() ** 2 * np.exp(-(np.minimum(q, 2 * np.pi - q) / r.uniform(.006, .06)) ** 2)
    prof /= np.percentile(prof, 97)
    rays = np.interp(np.arctan2(dy, dx).ravel(), t, prof).reshape(H, W).astype(np.float32)
    rays = np.clip(rays, 0, 1.2) * np.exp(-dist * 1.7) * smooth(dist, 0, .25) * (.65 + .35 * noise(r, 3, 4))
    return dict(soft=(blur(rays, 5) * .85 + np.exp(-dist * 4.2) * 1.1 + np.exp(-(dist / .035) ** 2) * 1.6)[..., None] * rgb(c), gain=1.2, anchor=(cx, cy))


def rain(r, i, name, n, deg, length, soft=1):
    buf, mod = canvas(), noise(r, 3, 3)
    # far to near: a fine grey veil, thin threads, clear streaks, then a few long ones out of focus
    for share, ln, rad, br, sf in [(3.2, 30, .42, .20, .6), (1.4, 64, .55, .34, .7), (.42, 160, 1.05, .56, 1.1), (.075, 360, 2.3, .44, 3.6), (.014, 720, 6, .24, 13)]:
        k = int(n * share * .58)
        a = np.radians(deg + r.normal(0, 1.2, k))
        l = ln * length * r.uniform(.6, 1.4, k)
        x, y = r.uniform(0, W, k), r.uniform(0, H, k)
        m = mod[y.astype(int), x.astype(int)]
        b = br * r.uniform(.4, 1.4, k) * (.32 + .95 * m)           # gusts: thicker here, thinner there
        caps(buf, x, y, x + np.sin(a) * l, y + np.cos(a) * l, rad * r.uniform(.7, 1.3, k) * soft ** .5, sf * soft,
             b[:, None] * rgb("e6eef7"), fade=.9)
    mist = noise(r, 2, 4)[..., None] * rgb("d5e0ea") * (.07 if n > 2500 else .015)
    return dict(soft=mist, sharp=buf, gain=1.3)


def snow(r, i, name, n, size, wind=0, tint="f6faff"):
    buf = canvas()
    for share, rad, br, sf in [(3.0, 1.25, .34, .9), (1.1, 2.3, .52, 1.2), (.36, 5.5, .66, 2.4), (.075, 15, .27, 7), (.022, 33, .155, 17), (.005, 66, .085, 34)]:
        k = int(n * share)
        x, y, q = r.uniform(0, W, k), r.uniform(0, H, k), rad * size * r.uniform(.6, 1.4, k)
        b = br * r.uniform(.4, 1.3, k)
        for _ in range(3):                      # three offset lobes make an uneven flake
            ox, oy = (r.normal(0, .45 if rad < 10 else .13, k) * q for _ in range(2))   # out of focus, a flake is a plain soft disc
            a, l = np.radians(28 + r.normal(0, 5, k)), q * wind
            caps(buf, x + ox, y + oy, x + ox + np.cos(a) * l, y + oy + np.sin(a) * l, q * r.uniform(.5, .9, k),
                 sf * min(size, 1.6), (b * .6)[:, None] * rgb(tint), fade=.5 if wind else 0)
    return dict(sharp=buf, gain=1.5)


def fog(r, i, name, c, kind):
    n = blur(warp(noise(r, 2, 6, 2.6, .45), r, 240), 14) * .85 + noise(r, 5, 6, 3) * .15
    x, y = xx / W, yy / H
    a = {"ground": lambda: smooth(y + (n - .5) * .5, .5, 1.05) * .92,
         "rolling": lambda: smooth(n, .15, 1.0) * (.6 - .3 * np.cos((y - .12) * 2 * np.pi)),
         "dense": lambda: .42 + .48 * smooth(n, .1, .9),
         "wisps": lambda: smooth(n, .4, 1.05) * .75,
         "valley": lambda: np.exp(-((y - .58 + (n - .5) * .22) / .15) ** 2) * (.45 + .5 * n),
         "haze": lambda: .18 + .3 * n,
         "top": lambda: smooth(1 - y + (n - .5) * .5, .5, 1.05) * .88,
         "side": lambda: smooth(1 - x + (n - .5) * .6, .4, 1.1) * .85,
         "frame": lambda: smooth(np.hypot((x - .5) * 1.7, (y - .5) * 1.5) + (n - .5) * .5, .5, 1.05) * .85}[kind]()
    return dict(soft=a[..., None] * rgb(c), tone=False)


def bokeh(r, i, name, cols, sides=0, scale=1.0):
    buf, cols = canvas(), pal(cols)
    for n, lo, hi, br, sf in [(34, 110, 230, .15, 7), (60, 45, 110, .27, 3), (80, 14, 45, .5, 1.5)]:
        x, y = r.uniform(0, W, n), r.normal(.55, .3, n) % 1 * H
        c = cols[r.integers(len(cols), size=n)] * (br * r.uniform(.4, 1.2, n))[:, None]
        discs(buf, x, y, r.uniform(lo, hi, n) * scale, sf, c, rim=.35, sides=sides, rot=r.uniform(0, 1))
    return dict(sharp=buf, gain=1.5)


def lens_flares(r, i, name, cx, cy, c, kind="star"):
    anchor = (cx, cy)
    cx, cy, c = cx * W, cy * H, rgb(c)
    dx, dy = xx - cx, yy - cy
    d = np.hypot(dx, dy)
    img = (np.exp(-d / 60) * 1.8 + np.exp(-d / 330) * .55)[..., None] * (c * .6 + .4)
    if kind == "anamorphic":
        img += (np.exp(-np.abs(dy) / 9) * np.exp(-np.abs(dx) / 1100) * 1.1)[..., None] * c
        img += (np.exp(-np.abs(dy) / 55) * np.exp(-np.abs(dx) / 800) * .22)[..., None] * c
    else:
        ang = np.arctan2(dy, dx)
        for k in range(7):
            a = k * np.pi / 7 + r.uniform(-.08, .08)
            img += (np.exp(-np.abs(np.sin(ang - a)) * d / 5) * np.exp(-d / r.uniform(150, 420)) * .55)[..., None] * c
    if kind in ("prism", "halo"):
        rad = 1250 if kind == "prism" else 620
        for ch, off in enumerate((0, 45, 90)):
            img[..., ch] += np.exp(-((d - rad - off) / 38) ** 2) * .26 * smooth(noise(r, 2, 2), .1, .7)
    buf = canvas()
    for t in (.45, .8, 1.25, 1.55, 2.0, 2.3):   # reflections line up through the frame centre
        q, b, sd = r.uniform(40, 210), r.uniform(.05, .16), 6 if i % 2 else 0
        for ch in range(3):
            col = np.zeros(3); col[ch] = b * (c[ch] * .6 + .4) * r.uniform(.6, 1.3)
            discs(buf, [cx + (W / 2 - cx) * t], [cy + (H / 2 - cy) * t], q * (1 + .035 * (ch - 1)), 5, col, rim=.6, sides=sd)
    return dict(soft=img.astype(np.float32), sharp=buf, gain=1.2, anchor=anchor)


def film_dust(r, i, name, dust, fibres=0, scratches=0, stain=0, tint="ffffff"):
    buf, c = canvas(), rgb(tint)
    x, y = r.uniform(0, W, dust), r.uniform(0, H, dust)
    b = r.uniform(.2, 1, dust)[:, None] * c
    discs(buf, x, y, .7 + r.exponential(1.1, dust), .7, b)
    if tint != "ffffff":
        discs(buf, x, y, 3, 14, b * .35)
    for _ in range(fibres):
        n = r.integers(12, 60)
        a = r.uniform(0, 6.28) + np.cumsum(r.normal(0, .16, n))
        path(buf, r.uniform(0, W) + np.cumsum(np.cos(a)) * 6, r.uniform(0, H) + np.cumsum(np.sin(a)) * 6,
             r.uniform(.5, 1.1), c * r.uniform(.3, .9))
    for _ in range(scratches):
        l, x0, y0 = r.uniform(.05, .8) * H, r.uniform(0, W), r.uniform(-.2, .9) * H
        t = np.linspace(0, 1, 40)
        path(buf, x0 + r.normal(0, 18) * t + np.cumsum(r.normal(0, .35, 40)), y0 + l * t, r.uniform(.35, .7), c * r.uniform(.15, .7))
    soft = (stain * smooth(noise(r, 3, 6), .5, 1))[..., None] * c if stain else None
    return dict(soft=soft, sharp=buf, gain=1.4)


def glass_prism(r, i, name, deg, bands, spread, white=.35):
    img, a = np.zeros((H, W, 3), np.float32), np.radians(deg)
    n = noise(r, 2, 3)
    d = ((xx - W / 2) * np.cos(a) + (yy - H / 2) * np.sin(a)) / W
    e = (-(xx - W / 2) * np.sin(a) + (yy - H / 2) * np.cos(a)) / H
    for _ in range(bands):
        p, w, b = r.uniform(-.65, .65), r.uniform(.025, .09), r.uniform(.4, 1)
        bend = d + .12 * r.uniform(-1, 1) * e ** 2 + (n - .5) * .006
        span = np.exp(-((e - r.uniform(-.4, .4)) / r.uniform(.3, .7)) ** 2) * b
        for off, c in zip(np.linspace(-1, 1, 7), pal("ff2020 ff8a10 ffe020 30ff50 20c8ff 3050ff a030ff")):
            img += (np.exp(-((bend - p - off * w * spread) / (w * .45)) ** 2) * span * .3)[..., None] * c
        edge = smooth(bend - p, -w * 2.4, -w * 2.36) * np.exp(-np.clip(bend - p + w * 2.4, 0, None) / .11)
        img += (edge * span * white)[..., None] * rgb("f4f7ff")
    return dict(soft=img, gain=1.1)


def water_drops(r, i, name, n, lo, hi, runs=0, e=1.08):
    buf, cell, grid, P = canvas(), 60, {}, []
    def add(x, y, q, e):
        gx, gy, k = int(x // cell), int(y // cell), int(hi * 2.4 // cell) + 1
        for a in range(gx - k, gx + k + 1):
            for b in range(gy - k, gy + k + 1):
                for (u, v, w) in grid.get((a, b), ()):
                    if (u - x) ** 2 + (v - y) ** 2 < (1.12 * (w + q)) ** 2:
                        return
        grid.setdefault((gx, gy), []).append((x, y, q))
        P.append([x * S, y * S, q * S, e, r.uniform(0, .10), r.uniform(0, 6.3), r.uniform(0, .07), r.uniform(0, 6.3), r.uniform(.55, 1)])
    for _ in range(runs):
        x, y, q = r.uniform(.03, .97) * W, r.uniform(.25, 1) * H, hi * r.uniform(.6, .95)
        add(x, y, q, 1.35)
        wob, yt = r.uniform(0, 6), y - q * 2
        while yt > y - H * r.uniform(.2, .8) and yt > -50:
            q2 = hi * r.uniform(.08, .3)
            add(x + np.sin(yt / 130 + wob) * 14 + r.normal(0, 4), yt, q2, 1.2)
            yt -= q2 * r.uniform(2.4, 5)
    for q in sorted(lo + (hi - lo) * r.random(n) ** 3.2, reverse=True):
        add(r.uniform(0, W), r.uniform(0, H), q, e)
    _drops(buf, np.array(P))
    m = [np.zeros((FH, FW), np.float32) for _ in range(4)]
    _lenses(*m, np.array(P))
    nx, ny, sh, al = m
    lens = (np.dstack([np.where(al > 0, sh, .5), ny * .5 + .5, nx * .5 + .5, al]).clip(0, 1) * 255 + .5).astype(np.uint8)
    return dict(lens=lens, sharp=buf, soft=(noise(r, 2, 4) * .03)[..., None] * rgb("dfe9f2"), gain=1.25)


def smoke(r, i, name, cols, kind="fill"):
    n = warp(noise(r, 2, 7, 1.2, .52), r, 560)
    cols, x, y = pal(cols), xx / W, yy / H
    if kind == "column":
        cx = .5 + (line_noise(r, H, 3) - .5)[:, None] * .5 * np.maximum(0, 1 - y)
        a = np.exp(-((x - cx) / np.maximum(.05, .05 + .30 * (1 - y))) ** 2) * n ** 1.3 * 1.2 * smooth(y, 0, .25)
    elif kind == "ground":
        a = smooth(y + (n - .5) * .8, .4, 1.35) * (.3 + .8 * n)
    elif kind == "sides":
        a = smooth(np.abs(x - .5) * 2 + (n - .5) * .8, .4, 1.4) * (.25 + .85 * n)
    else:
        a = smooth(n, .2, 1.4) * 1.15
    m = smooth(noise(r, 2, 3), .3, .7)[..., None]
    return dict(soft=a[..., None] * (cols[0] * (1 - m) + cols[-1] * m), gain=1.35)


def embers(r, i, name, n, cols, streak=0, glow=1.0):
    buf, cols = canvas(), pal(cols)
    for share, rad, br, sf in [(1, 1.6, 1.3, 1), (.35, 3.4, 1.4, 1.8), (.05, 12, .5, 10)]:
        k = int(n * share * E)
        y = H * (1 - r.random(k) ** 1.5 * 1.05)
        y = np.r_[y, H * r.uniform(1, .5 + OY + E / 2, int(k * (OY + E / 2 - .5) * 1.6 / E))]      # just as thick below the photo
        k = len(y)
        x, heat = W * r.uniform(.5 - E / 2, .5 + E / 2, k), r.random(k)
        c = (cols[0] * heat[:, None] + cols[-1] * (1 - heat[:, None])) * (br * r.uniform(.4, 1.2, k))[:, None]
        a, l = np.radians(-80 + r.normal(0, 26, k)), rad * (3 + streak * r.random(k))
        q = rad * r.uniform(.5, 1.3, k)
        caps(buf, x, y, x + np.cos(a) * l, y + np.sin(a) * l, q, sf, c, fade=.75)
        discs(buf, x, y, q, q * 11, c * .13 * glow)
    base = np.exp(-np.maximum(0, 1 - yy / H) / .16) * (.3 + .5 * noise(r, 2, 4)) * .55 * glow
    return dict(sharp=buf, soft=base[..., None] * cols[-1], gain=1.3)


def stars(r, i, name, n, band=0.0, trails=0.0, tint="8fa8ff c79bff"):
    buf, tint, anchor = canvas(), pal(tint), None
    a = r.uniform(.5, 1.0)
    d = ((xx - W / 2) * np.cos(a) + (yy - H / 2) * np.sin(a)) / W
    nz = noise(r, 3, 7, 1, .58)
    way = np.exp(-(d / .2) ** 2) * (.35 + .65 * nz) * (1 - .75 * np.exp(-((d + (nz - .5) * .2) / .045) ** 2) * noise(r, 4, 5))
    k = int(n * (4 if band else 1) * E * E)
    x, y, p = W * r.uniform(.5 - E / 2, .5 + E / 2, k), H * r.uniform(.5 - E / 2, .5 + E / 2, k), r.random(k)
    if band:
        keep = p < .2 + .8 * way[(((y - H / 2) / E + H / 2).astype(int)).clip(0, H - 1), (((x - W / 2) / E + W / 2).astype(int)).clip(0, W - 1)]
        x, y = x[keep], y[keep]
    k = len(x)
    mag = .10 + .9 * r.random(k) ** 7
    c = np.array([rgb(q) for q in ("ffffff", "cfdcff", "ffe6c8", "ffd0b0")])[r.integers(4, size=k)]
    if trails:
        cx, cy = W * r.uniform(.3, .7), H * r.uniform(.25, .75)
        anchor = (cx / W, cy / H)
        for j in range(k):
            R, a0 = np.hypot(x[j] - cx, y[j] - cy), np.arctan2(y[j] - cy, x[j] - cx)
            t = a0 + np.linspace(0, trails, max(8, int(R * trails / 12)))
            path(buf, cx + R * np.cos(t), cy + R * np.sin(t), .45 + .4 * mag[j], c[j] * (.12 + mag[j] * .7))
    else:
        discs(buf, x, y, .45 + 1.7 * mag, .55 + .6 * mag, c * (.35 + mag[:, None] * 1.4))
        big = mag > .55
        discs(buf, x[big], y[big], 2, 13 * mag[big], c[big] * .3)
    m = noise(r, 2, 3)[..., None]
    return dict(sharp=buf, soft=(way * band)[..., None] * (tint[0] * m + tint[1] * (1 - m)) if band else None, gain=1.5, anchor=anchor)


def aurora(r, i, name, low, high, curtains=3):
    img, lo, hi = np.zeros((H, W, 3), np.float32), rgb(low), rgb(high)
    for k in range(curtains):
        y0 = H * (.38 + .13 * k + .28 * (line_noise(r, W, 2, 2) - .5))[None]
        h = H * (.10 + .22 * line_noise(r, W, 5))[None]
        rays = (.15 + .85 * line_noise(r, W, 34, 4) ** 1.6)[None] * (.2 + .8 * line_noise(r, W, 3, 2))[None]
        u = (y0 - yy) / h
        v = np.exp(-np.clip(u, 0, None)) * smooth(u, -.35, .12) * rays
        m = smooth(u, .3, 2.2)[..., None]
        img += (v[..., None] * (lo * (1 - m) + hi * m * 1.3)).astype(np.float32) * (1.1 - .2 * k)
    img = warp(img, r, 170)
    return dict(soft=img + blur(img, 90) * .5, gain=1.25)


def lightning(r, i, name, bolts, c, branch=.05, rough=.20):
    buf, c, tops = canvas(), rgb(c), []
    def bolt(p, q, sig, br, depth):
        pts = np.array([p, q], float)
        for lv in range(9):
            mid = (pts[1:] + pts[:-1]) / 2
            seg = pts[1:] - pts[:-1]
            mid += np.stack([-seg[:, 1], seg[:, 0]], 1) * r.normal(0, rough, len(mid))[:, None]
            out = np.empty((len(pts) + len(mid), 2)); out[::2], out[1::2] = pts, mid
            pts = out
        path(buf, pts[:, 0], pts[:, 1], sig, (c * .35 + .65) * br)
        if depth == 2:
            tops.append(pts[np.argmin(np.abs(pts[:, 1] - .05 * H)), 0] / W)
        if depth:
            for j in range(20, len(pts) - 20, 8):
                if r.random() < branch:
                    v = np.array(q, float) - np.array(p, float)
                    an = np.arctan2(v[1], v[0]) + r.choice([-1, 1]) * r.uniform(.3, .9)
                    l = np.hypot(*v) * r.uniform(.1, .4) * (1 - j / len(pts) * .6)
                    bolt(pts[j], pts[j] + l * np.array([np.cos(an), np.sin(an)]), sig * .5, br * .5, depth - 1)
    for _ in range(bolts):
        x = r.uniform(.2, .8) * W
        bolt((x, -.32 * H), (x + r.uniform(-.3, .3) * W, H * r.uniform(.6, .95)), r.uniform(1.8, 2.8), 2.4, 2)
    b = cv2.resize(buf, (W, H), interpolation=cv2.INTER_AREA)
    g = blur(b, 12) * .9 + blur(b, 45) * 1.6 + blur(b, 220) * 4.5 * (.4 + noise(r, 2, 5))[..., None]
    return dict(sharp=buf, soft=g * (c * 1.1), gain=1.2, anchor=(tops[0], .05))


def underwater(r, i, name, c, cells, k, rays=0.3):
    out = np.ones((FH, FW), np.float32) * 0
    for _ in range(2):
        h = around(blur(noise(r, cells, 2, 1.25, .35), 10), 4)
        gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0, scale=.125), cv2.Sobel(h, cv2.CV_32F, 0, 1, scale=.125)
        f = k / (np.std(cv2.Sobel(gx, cv2.CV_32F, 1, 0, scale=.125)) + 1e-9)
        gx, gy = gx[4:-4, 4:-4], gy[4:-4, 4:-4]
        den = np.zeros((FH, FW), np.float32)
        _photons(up(-gx * f) * S, up(-gy * f) * S, den)
        out += np.clip(cv2.GaussianBlur(around(den, 16), (0, 0), 1.1 * S)[16:-16, 16:-16] - .55, 0, 5) * .26
    y = yy / H
    img = up((.35 + .65 * noise(r, 2, 3)) * (.8 + .24 * np.cos(y * 2 * np.pi)))
    out *= img
    s = np.interp(xx[0] / W * 36, np.arange(36), np.convolve(np.pad(r.random(36), 1, 'wrap'), [.25, .5, .25], 'valid'), period=36)[None]
    s = (s - s.min()) / np.ptp(s)
    shaft = blur((smooth(s, .45, 1) * (.5 + .5 * np.cos(y * 2 * np.pi)) ** 1.4 * rays).astype(np.float32), 12)
    return dict(sharp=out[..., None] * rgb(c), soft=(shaft + .02)[..., None] * rgb(c), gain=1.3)


def light_volume(r, i, name, beams, cols, dust=500, haze=.6):
    """Beams that fill the air. Each beam: x, y, direction, half-angle (degrees), start width, reach."""
    img, cols = np.zeros((H, W, 3), np.float32), pal(cols)
    air = 1 - haze + haze * 1.5 * warp(noise(r, 3, 6, 1.4), r, 300)
    for k, (x, y, deg, half, w0, reach) in enumerate(beams):
        a = np.radians(deg)
        dx, dy = xx - x * W, yy - y * H
        al, pe = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        w = w0 * W + np.clip(al, 0, None) * np.tan(np.radians(half))
        body = 1 - smooth(np.abs(pe) / w, .55, 1.12)
        core = np.exp(-(pe / (w * .38)) ** 2)
        fall = np.exp(-np.clip(al, 0, None) / (reach * H)) * (.35 + .65 * (w0 * W + 60) / (w + 60)) * smooth(al, -25, 40 + w0 * W * 1.6 * (w0 > .05))
        v = (body * .7 + core * .5) * fall * air * 1.3
        v = v + np.exp(-np.hypot(dx, dy) / (w0 * W * .8 + 45)) * .9
        img += v[..., None].astype(np.float32) * cols[k % len(cols)]
    buf = canvas()
    if dust:
        k = dust * 5
        gx, gy = r.uniform(0, W, k), r.uniform(0, H, k)
        c = img[gy.astype(int), gx.astype(int)]
        x, y = (gx - W / 2) * E + W / 2, (gy - H / 2) * E + H / 2
        z = r.random(k) ** 6
        discs(buf, x, y, .8 + 7 * z, .8 + 9 * z, c * (r.uniform(.2, 1.3, k) * (1 - .6 * z))[:, None])
    return dict(soft=img, sharp=buf, gain=1.25, anchor=tuple(np.mean([b[:2] for b in beams], 0)))


def leaf(l, w, a, x, y, bend=0.0):
    t = np.linspace(0, 1, 24)
    s = np.sin(np.pi * t ** .8) * w
    mid = bend * l * t ** 2
    px, py = np.r_[t, t[::-1]] * l, np.r_[mid + s, (mid - s)[::-1]]
    return np.stack([x + px * np.cos(a) - py * np.sin(a), y + px * np.sin(a) + py * np.cos(a)], 1)


def shadows(r, i, name, kind, soft, strength=.62, warm="fff1dc"):
    m = np.zeros((H, W), np.uint8)          # 255 = in shade
    at = lambda p: (np.asarray(p, float) - [W / 2, H / 2]) / E + [W / 2, H / 2]          # photo units to this larger picture
    fill = lambda p: cv2.fillPoly(m, [np.round(at(p) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    u, v = xx / W + (yy / H) * .35, yy / H - (xx / W) * .2
    if kind == "blinds":
        m = ((smooth(np.abs((v * 15) % 1 - .5), .20, .24)) * 255).astype(np.uint8)
    elif kind == "window":
        lit = np.zeros((H, W), bool)
        for a in range(2):
            for b in range(3):
                lit |= (u > .28 + a * .36) & (u < .60 + a * .36) & (v > .08 + b * .25) & (v < .30 + b * .25)
        m = (~lit).astype(np.uint8) * 255
    elif kind == "slits":
        q = (xx / W + yy / H) % 1             # repeats exactly in both directions
        m = 255 - sum((np.abs(q - p) < w) for p, w in zip((.24, .5, .80), (.07, .02, .045))).astype(np.uint8) * 255
    elif kind == "palm":
        for x0, y0, a in [(-.15, .02, .15), (-.1, .30, .55), (1.12, .10, 2.35), (-.12, .72, -.25), (1.1, .95, 3.6),
                         (.45, -.42, 1.4), (-.45, 1.2, -.5), (1.5, .5, 2.9), (.5, 1.42, -1.3), (-.5, -.1, .4), (1.45, 1.3, 3.9)]:   # these are only seen once it is moved
            x0, y0, a = x0 * W, y0 * H, a + r.normal(0, .08)
            for t in np.linspace(.06, 1, 30):
                L = 1500
                x, y, aa = x0 + np.cos(a + t * .5) * L * t, y0 + np.sin(a + t * .5) * L * t, a + t * .9
                for sgn in (-1, 1):
                    fill(leaf(430 * np.sin(np.pi * (t * .85 + .12)) + 40, 13, aa + sgn * (1.05 - .5 * t), x, y, sgn * .1))
    else:                                   # leaves, branch, canopy
        n = {"leaves": 9, "branch": 5, "canopy": 34}[kind]
        top = 1.1 if kind == "canopy" else .7
        spots = [(r.uniform(-.1, 1.1), r.uniform(-.1, top)) for _ in range(n)]
        while len(spots) < n * 2.6:             # and more of them outside the photo, seen once it is moved
            x, y = r.uniform(-.4, 1.4), r.uniform(-.4, 1.4)
            if not (-.1 < x < 1.1 and -.1 < y < 1.1):
                spots.append((x, y))
        for x, y in spots:
            x, y, a = x * W, y * H, r.uniform(0, 6.28)
            for _ in range(26):
                nx, ny = x + np.cos(a) * 70, y + np.sin(a) * 70
                cv2.line(m, *[tuple(int(v) for v in at(q)) for q in ((x, y), (nx, ny))], 255, 5 if kind == "branch" else 4, cv2.LINE_AA)
                for sgn in (-1, 1):
                    if r.random() < .8:
                        L = r.uniform(110, 230)
                        fill(leaf(L, L * r.uniform(.16, .26), a + sgn * r.uniform(.5, 1.1), nx, ny, .1))
                x, y, a = nx, ny, a + r.normal(0, .14)
    s = m.astype(np.float32) / 255
    s = blur(s, soft) * .75 + blur(s, soft * 3) * .25
    if kind not in ("blinds", "slits"):       # these two repeat exactly, so they stay even
        s *= .85 + .15 * noise(r, 2, 3)
    dark = rgb("2a2f45") * .35 + .65 - strength * .55
    return dict(soft=rgb(warm) * (1 - s[..., None]) + dark * s[..., None], tone=False, blend="multiply")


def falling(r, i, name, kind, cols, n):
    prem, alpha = np.zeros((FH, FW, 3), np.float32), np.zeros((FH, FW), np.float32)
    cols = pal(cols)
    for depth, share, size, bl in [(0, .55, 34, .6), (1, .35, 68, .8), (2, .10, 165, 9)]:
        for _ in range(int(n * share)):
            L, a, tilt = size * S * r.uniform(.7, 1.3), r.uniform(0, 6.28), r.uniform(.25, 1)
            R = int(L * 1.3 + bl * S * 3) + 3
            t = np.linspace(0, 1, 40)
            if kind == "leaf":
                w = np.sin(np.pi * t ** .75) * L * .46 * (1 + .05 * np.sin(t * 60))
                p = np.stack([np.r_[t, t[::-1]] * 2 * L - L, np.r_[w, -w[::-1]]], 1)
            elif kind == "petal":
                th = t * 2 * np.pi
                q = L * (.75 + .22 * np.cos(th) - .16 * np.exp(-(np.minimum(th, 2 * np.pi - th) / .22) ** 2))
                p = np.stack([q * np.cos(th), q * np.sin(th) * .8], 1)
            else:
                hw, hh = L * .55, L * r.choice([.55, .22])
                p = np.array([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]])
            p = p * [1, tilt]
            p[:, 1] += r.uniform(-.25, .25) * p[:, 0] ** 2 / L
            M = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
            fix = lambda z: np.round((z @ M.T + R) * 16).astype(np.int32)
            k = np.zeros((2 * R, 2 * R), np.uint8)
            cv2.fillPoly(k, [fix(p)], 255, cv2.LINE_AA, 4)
            gy, gx = np.mgrid[-R:R, -R:R].astype(np.float32) / L
            g = r.uniform(0, 6.28)
            sh = np.clip(.88 + .22 * (gx * np.cos(g) + gy * np.sin(g)), .45, 1.25)
            if kind == "leaf":
                v = np.zeros_like(k)
                nerve = np.stack([t * 1.9 * L - .95 * L, t * 0], 1)
                cv2.polylines(v, [fix(nerve)], False, 255, max(1, int(L / 40)), cv2.LINE_AA, 4)
                for q in np.linspace(-.6, .6, 7):
                    for sg in (-1, 1):
                        cv2.polylines(v, [fix(np.array([[q * L, 0], [(q + .28) * L, sg * L * .34 * tilt]]))], False, 150, max(1, int(L / 80)), cv2.LINE_AA, 4)
                sh = sh * (1 - .22 * cv2.GaussianBlur(v, (0, 0), .7).astype(np.float32) / 255)
            c = cols[r.integers(len(cols))] * r.uniform(.85, 1.1)
            al = cv2.GaussianBlur(k, (0, 0), bl * S).astype(np.float32) / 255 * (.85 if depth == 2 else 1)
            x, y = int(r.uniform(0, FW)) - R, int(r.uniform(0, FH)) - R
            for X, Y in ((x + a * FW, y + b * FH) for a in (-1, 0, 1) for b in (-1, 0, 1)):     # a leaf leaving on one side comes in on the other
                xa, ya, xb, yb = max(0, X), max(0, Y), min(FW, X + 2 * R), min(FH, Y + 2 * R)
                if xa >= xb or ya >= yb:
                    continue
                o = (slice(ya - Y, yb - Y), slice(xa - X, xb - X)); z = (slice(ya, yb), slice(xa, xb))
                A = al[o]
                prem[z] = prem[z] * (1 - A[..., None]) + np.clip(sh[o][..., None] * c, 0, 1) * A[..., None]
                alpha[z] = alpha[z] * (1 - A) + A
    col = prem / np.maximum(alpha, 1e-3)[..., None]
    return dict(png=(np.dstack([col[..., ::-1], alpha]).clip(0, 1) * 255 + .5).astype(np.uint8))


SETS = {
    light_leaks: dict(amber=("ff7a18 ffb347 ff3d2e",), rose=("ff4f7b ff9a76 c2378f",), gold=("ffc04d fff0c0 ff8a1f",),
                      teal=("1fa8a0 7fe0d0 2a5fd0",), violet=("8a4dff ff5fa8 4a3df0",), crimson=("ff2a1f ff7a2a a0102a",),
                      peach=("ffb199 ffd9b8 ff8570",), ocean=("2060ff 58c8ff 20e0c0",), sunset=("ff5a36 ffb03a d03a8a",), emerald=("30c070 c8f090 108070",)),
    sun_rays: dict(morning=(.1, -.08, "ffe2a8"), noon=(.5, -.12, "fff6e0"), sunset=(.95, -.02, "ffab5e"), canopy=(.3, -.1, "f4ffd0"),
                   cool=(.85, -.1, "cfe6ff"), low_sun=(-.06, .3, "ffc27a"), low_right=(1.06, .35, "ffb870"), pink_dawn=(.7, -.1, "ffc4cc"),
                   church=(-.05, -.05, "fff0cc"), through_fog=(.5, .18, "f3efe6")),
    rain: dict(drizzle=(700, 3, .7), steady=(1500, 8, 1), downpour=(3200, 12, 1.25), windy=(1700, 27, 1.1), storm=(3000, -22, 1.4),
               soft_focus=(1000, 5, 1, 2.6), light_shower=(1000, -6, .9), monsoon=(5200, 4, 1.5), sideways=(2400, 46, 1.3), fine_mist=(4200, 2, .4)),
    snow: dict(flurry=(350, 1), steady=(900, 1), heavy=(2200, 1.1), large_flakes=(350, 1.9), blowing=(1300, 1, 4), dreamy=(260, 2.6),
               blizzard=(3600, 1, 7), powder=(4200, .55), golden_hour=(700, 1.3, 0, "ffe4b8"), blue_night=(1000, 1.2, 0, "bcd6ff")),
    fog: dict(ground_mist=("e8edf0", "ground"), rolling=("e4e8ea", "rolling"), dense=("eceeef", "dense"), wisps=("f0f3f5", "wisps"),
              valley=("dfe7ee", "valley"), warm_haze=("f3e6d3", "haze"), low_cloud=("e9edf2", "top"), side_drift=("e6eaed", "side"),
              fog_frame=("e8ecef", "frame"), blue_hour=("b9cbe4", "ground")),
    bokeh: dict(city_gold=("ffb84d ffd998 ff8a3d",), festive=("ff4d4d 4dd07a ffd24d 4d8dff",), cool=("7ec8ff c2e6ff 5f8bff",),
                rose=("ff8fb0 ffc6d4 ff6f91",), mono=("ffffff e8e8e8",), neon=("ff3fd0 3fe0ff 8a4dff",), hexagon_gold=("ffc766 ffe2b0 ff9a50", 6),
                hexagon_cool=("8fd0ff d6eeff 9f9bff", 6), fairy_lights=("ffd58a fff0cf", 0, .42), emerald=("58d890 b8f0a8 30a890",)),
    lens_flares: dict(golden=(.2, .15, "ffc878"), anamorphic_blue=(.5, .3, "5fa8ff", "anamorphic"), white_star=(.78, .2, "fff4e2"),
                      orange_low=(.15, .6, "ff9340"), anamorphic_gold=(.62, .42, "ffbe5a", "anamorphic"), prism=(.85, .12, "ffe9d0", "prism"),
                      halo=(.4, .3, "fff0d8", "halo"), anamorphic_teal=(.35, .2, "50e0d0", "anamorphic"), corner_sun=(.02, .03, "ffe0a0"),
                      red_dusk=(.7, .55, "ff6a48")),
    film_dust: dict(fine_dust=(700,), heavy_dust=(2600, 22), scratches=(200, 0, 40), fibres=(150, 80), aged=(1300, 18, 14, .22),
                    sparkle_gold=(1100, 0, 0, 0, "ffe0a3"), stained=(500, 8, 0, .4), old_reel=(1600, 10, 70, .15), sparkle_white=(1600, 0, 0, 0, "f4f8ff"),
                    light_wear=(350, 14, 8)),
    glass_prism: dict(rainbow=(20, 3, 1.0), diagonal=(48, 4, .8), vertical=(3, 3, 1.1), crystal=(-35, 6, .7), clear_glass=(15, 5, .25, .8),
                      soft_edge=(-12, 2, 1.4), shards=(65, 8, .5, .5), horizon=(88, 3, .9)),
    water_drops: dict(light_beads=(900, 5, 34), rainy_window=(1700, 5, 46, 9), dense_beads=(3800, 4, 26), large_drops=(420, 8, 90),
                      running_water=(900, 4, 40, 24), condensation=(7500, 3, 13), few_drops=(130, 8, 70), after_rain=(1500, 4, 70, 5)),
    smoke: dict(white=("f2f4f6",), rising=("eef0f3", "column"), ground=("e6e8ea", "ground"), red=("ff3b30 ff7a50",), blue=("3f7dff 6fe0ff",),
                duotone=("ff3fa0 3f6bff",), side_smoke=("eceef0", "sides"), violet=("8a50ff ff70d0", "ground")),
    embers: dict(campfire=(260, "fff0b0 ff5a14", 5), bonfire=(700, "ffe9a0 ff4a10", 8), sparks=(420, "fff6d8 ff9a30", 45), drifting=(140, "ffd890 ff6a20", 3),
                 forge=(1100, "fff0c0 ff6a18", 60), blue_magic=(420, "e8f6ff 3f8dff", 6), fireflies=(80, "f6ffb0 a8e040", 0, 2.2), golden_dust=(1300, "fff4d0 ffb84a", 1, .6)),
    stars: dict(clear_night=(1600,), dense_field=(5000,), milky_way=(3500, .55), purple_galaxy=(3000, .75, 0, "ff6fc8 6a5cff"), star_trails=(420, 0, .7),
                long_trails=(520, 0, 1.8), few_stars=(420,), warm_galaxy=(3000, .6, 0, "ffc58a ff8a9a")),
    aurora: dict(green=("3cff8a", "2f8cff"), green_violet=("48ffa0", "b04cff"), pink=("ff5fb0", "7a50ff"), teal=("2fe8d0", "3060ff"),
                 wide_curtain=("70ff80", "30c0c0", 5), single_band=("50ffb0", "c060ff", 1)),
    lightning: dict(single_strike=(1, "9fb8ff"), forked=(1, "a8c4ff", .16), double=(2, "b4a8ff", .06), violet_storm=(3, "b070ff", .08),
                    thin_branches=(1, "c8dcff", .26, .26), warm_strike=(1, "ffd0a0", .08)),
    underwater: dict(pool=("a8f0ff", 6, .5), deep_blue=("6fb4ff", 4, .5, .7), tropical=("8fffe6", 8, .5), slow_ripple=("d8f6ff", 3, .42),
                     fine_ripple=("e2fbff", 13, .5), sunlit=("fff0c8", 6, .55, .5)),
    light_volume: dict(
        spotlight=([(.5, -.04, 90, 13, .03, .9)], "fff2d8"), stage_beams=([(.08, -.03, 66, 5, .02, .9), (.36, -.03, 82, 5, .02, .9), (.64, -.03, 98, 5, .02, .9), (.92, -.03, 114, 5, .02, .9)], "ff5a9a 6a8cff 50e0d0 ffb050"),
        window_shafts=([(-.05, .02, 38, 1.5, .07, 1.1), (-.05, .20, 38, 1.5, .07, 1.1), (-.05, .38, 38, 1.5, .07, 1.1)], "ffe6b8", 900),
        torch=([(-.02, .72, -14, 11, .02, .7)], "f2f6ff"), street_lamp=([(.7, .12, 90, 24, .02, .5)], "ffc070", 400),
        headlights=([(.34, .62, 118, 17, .018, .35), (.66, .62, 62, 17, .018, .35)], "fff4e0", 400), doorway=([(.5, .28, 90, 17, .13, .8)], "ffeccc", 800),
        moonbeam=([(.86, -.08, 116, 7, .12, 1.0)], "a8c4ff", 600)),
    shadows: dict(window=("window", 9), blinds=("blinds", 7), palm=("palm", 9), leaves=("leaves", 10), branch=("branch", 16), canopy=("canopy", 26),
                  light_slits=("slits", 14), soft_window=("window", 34, .5)),
    falling: dict(autumn_mix=("leaf", "c8501e e08a24 b03018 d8a830 8a5a20", 90), golden_leaves=("leaf", "e8b030 f0c850 c88a20", 70),
                  green_leaves=("leaf", "5a9a3a 7ab848 3f7a30", 70), cherry_blossom=("petal", "ffd0dc ffe4ea ffb8cc", 130),
                  rose_petals=("petal", "c01830 e03048 90102a", 90), confetti_party=("paper", "ff4060 ffc030 30b8f0 50d070 a060f0", 240),
                  confetti_gold=("paper", "f0c050 ffe090 c89030", 240), confetti_pastel=("paper", "ffc0d0 c0e0ff fff0b0 c8f0d0 e0c8ff", 220)),
}


def job(t):
    fn, i, name, args = t
    cat = fn.__name__
    r = np.random.default_rng([SEED, zlib.crc32(cat.encode()), i])
    global JOIN, WX, WY, OY
    rule = RULE.get(f"{cat}/{name}") or RULE.get(cat)
    JOIN, WX, WY = bool(rule), bool(rule and rule[1] == 4), bool(rule and rule[2] == 4)
    OY = rule[3] if rule and len(rule) > 3 else 0.0
    set_frame(rule[0] if rule else EXTEND.get(cat, 1.0))
    k = fn(r, i, name, *args)
    anchor = k.pop("anchor", None) or ANCHOR.get(f"{cat}/{name}") or ANCHOR.get(cat) or (.5, .5)
    lens = k.pop("lens", None)
    out = write(cat, i, name, k["png"], "normal", "png") if "png" in k else finish(cat, i, name, **k)
    if lens is not None:                        # for the app: bends the photo instead of lying on top of it
        os.makedirs(os.path.join(OUT, "lens_maps"), exist_ok=True)
        out["lens"] = f"lens_maps/{name}.png"
        cv2.imwrite(os.path.join(OUT, out["lens"]), lens, [cv2.IMWRITE_PNG_COMPRESSION, 2])
    if rule:
        out["extend"], out["edge"], out["down"] = rule[0], list(rule[1:3]), OY
    out["anchor"] = [round(float(v), 4) for v in anchor]
    print(out["file"], flush=True)
    return out


if __name__ == "__main__":
    only = set(filter(None, os.environ.get("ONLY", "").split(",")))
    jobs = [(f, i, n, a) for f, s in SETS.items() for i, (n, a) in enumerate(s.items())
            if not only or f.__name__ in only or f"{f.__name__}/{n}" in only]
    job(jobs[0])                                # compiles the kernels once
    with Pool(int(os.environ.get("WORKERS", 2)), maxtasksperchild=12) as p:
        done = p.map(job, jobs, chunksize=1)
    mf = os.path.join(OUT, "manifest.json")
    old = {e["file"]: e for e in json.load(open(mf))} if only and os.path.exists(mf) else {}
    old.update({e["file"]: e for e in done})
    json.dump(list(old.values()), open(mf, "w"), indent=1)
    print(len(old), "overlays")
