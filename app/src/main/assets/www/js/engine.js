// Draws the photo, its adjustments and every layer with WebGL 2.
import { EFFECTS } from './effects.js';
import { VERT, BASE, EFFECT, LIGHT, SHOW } from './shaders.js';

const BLEND = { screen: 0, multiply: 1, normal: 2, add: 3, overlay: 4, softlight: 5 };
const FX = Object.fromEntries(EFFECTS.map(e => [e.id, e]));

export class Engine {
  constructor(canvas, onReady) {
    this.canvas = canvas; this.onReady = onReady; this.tex = new Map(); this.photo = null; this.tick = 0;
    this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!this.gl) throw new Error('webgl2');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.tex.clear(); this.init(); if (this.source) this.setPhoto(this.source); onReady(); });
    this.init();
  }

  init() {
    const gl = this.gl;
    this.max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.prog = {}; for (const [k, src] of Object.entries({ BASE, EFFECT, LIGHT, SHOW })) this.prog[k] = this.program(src);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buf = this.past = this.tile = null; this.bw = this.bh = 0; this.at = -1; this.shows ||= 0;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.info = { gpu: String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), max: gl.getParameter(gl.MAX_TEXTURE_SIZE), photo: '' };
    this.white = this.texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    this.masks = new WeakMap(); this.photo = null; this.mini = null;
  }

  program(frag) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  }

  texture(wrap, mip) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    wrap = wrap || gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return t;
  }

  // Storage is fixed before a texture is attached or filled. Some phone drivers fail otherwise.
  free(b) { if (b) { this.gl.deleteFramebuffer(b.f); this.gl.deleteTexture(b.t); } }
  target(w, h) {
    const gl = this.gl, t = this.texture(0, true), f = gl.createFramebuffer();
    gl.texStorage2D(gl.TEXTURE_2D, levels(w, h), gl.RGBA8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f };
  }
  resize(w, h) {
    if (this.buf && this.bw === w && this.bh === h) return;
    for (const b of this.buf || []) this.free(b);
    this.bw = w; this.bh = h; this.buf = [0, 1].map(() => this.target(w, h));
  }
  // Works in buffers of its own, so saving and little pictures never disturb the one on screen.
  aside(w, h, work) {
    const big = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = this.tile || [null, 0, 0];
    try { this.resize(w, h); return work(); } finally { this.tile = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = big; }
  }

  // Sends plain pixels in strips. Handing a canvas straight to WebGL gives a black picture on some phones.
  upload(src, mip) {
    const gl = this.gl, w = src.width, h = src.height, x = src.getContext('2d'), t = this.texture(0, mip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texStorage2D(gl.TEXTURE_2D, mip ? levels(w, h) : 1, gl.RGBA8, w, h);
    for (let y = 0; y < h; y += 512) { const n = Math.min(512, h - y), d = x.getImageData(0, y, w, n).data; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer, d.byteOffset, d.byteLength)); }
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  setPhoto(src) {
    const gl = this.gl; if (this.photo) gl.deleteTexture(this.photo);
    this.source = src; this.w = src.width; this.h = src.height; this.study(src);
    // Draw it small, read it back and compare. If the phone got it wrong, try a gentler way.
    const tries = [[4096, true], [2048, true], [2048, false], [1024, false]]; let ok = false;
    for (const [m, mip] of tries) {
      const c = shrink(src, m); if (this.photo && ok === false) gl.deleteTexture(this.photo);
      this.photo = this.upload(c, mip); ok = this.check(c);
      this.info.photo = `${src.width}x${src.height}, sent as ${c.width}x${c.height}${mip ? '' : ' plain'}, ${ok ? 'ok' : 'failed'}`;
      if (ok) break;
    }
    return ok;
  }

  // How bright is the photo, and where is its strongest light? Used by the rays.
  study(src) {
    const n = 96, c = document.createElement('canvas'), W = c.width = Math.max(8, Math.round(n * Math.min(1, src.width / src.height))), H = c.height = Math.max(8, Math.round(n * Math.min(1, src.height / src.width)));
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, l = new Float32Array(W * H);
    for (let i = 0; i < l.length; i++) l[i] = (d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114) / 255;
    this.lumas = Float32Array.from(l).sort(); let best = -1, R = 3; this.hot = [.5, .3];
    for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
      let s = 0, k = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const p = u + a, q = v + b; if (p >= 0 && q >= 0 && p < W && q < H) { s += l[q * W + p] ** 3; k++; } }
      s = s / k - v / H * .04; if (s > best) { best = s; this.hot = [(u + .5) / W, (v + .5) / H]; } // when it is a close call, higher up wins
    }
  }
  // Turns "how much of the photo may shine" (0..1) into a brightness level.
  level(share) { const l = this.lumas, k = .004 + share * share * .5; const peak = l[Math.floor(.997 * (l.length - 1))]; return Math.max(.14, peak * (.78 - .6 * share), l[Math.floor((1 - k) * (l.length - 1))] - .03); }

  check(src) {
    const gl = this.gl, N = 16, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, N, N); const want = x.getImageData(0, 0, N, N).data, got = new Uint8Array(N * N * 4);
    const bw = this.bw, bh = this.bh; this.resize(N, N);
    this.pass('BASE', this.buf[0], [0, 0, 1, 1], -1, {}, { photo: this.photo });
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.buf[0].f); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, got); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (bw) this.resize(bw, bh);
    let a = 0, b = 0; for (let i = 0; i < want.length; i += 4) { a += want[i] + want[i + 1] + want[i + 2]; b += got[i] + got[i + 1] + got[i + 2]; }
    return b > a * .4 - 200;
  }

  // Half-size textures while editing; full 3072 x 4096 when zoomed in or saving.
  async load(id, full) {
    const key = id + (full ? '@full' : ''); let e = this.tex.get(key);
    if (!e) { e = { used: ++this.tick }; this.tex.set(key, e); e.wait = this.fetch(id, full).then(t => { e.t = t; }, x => { this.tex.delete(key); throw x; }); }
    e.used = ++this.tick; await e.wait; return e.t;
  }

  async fetch(id, full) {
    const r = await fetch(`fx/${id}.webp`); if (!r.ok) throw new Error('effect ' + id);
    const blob = await r.blob(), o = { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' };
    if (!full || this.max < 4096) Object.assign(o, { resizeWidth: 1536, resizeHeight: 2048, resizeQuality: 'high' });
    const img = await createImageBitmap(blob, o), gl = this.gl;
    const E = FX[id].edge, wrap = k => E[k] === 4 ? gl.REPEAT : gl.CLAMP_TO_EDGE, t = this.texture(0, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap(0)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap(1));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); // same as the bitmap, so nothing is converted twice
    gl.texStorage2D(gl.TEXTURE_2D, levels(img.width, img.height), gl.RGBA8, img.width, img.height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); img.close();
    return t;
  }

  trim(keep, limit = 6) {
    const old = [...this.tex].filter(([k, e]) => e.t && !keep.has(k.replace('@full', ''))).sort((a, b) => a[1].used - b[1].used);
    while (this.tex.size > limit && old.length) this.drop(old.shift()[0]);
  }
  drop(k) { const e = this.tex.get(k); if (e?.t) this.gl.deleteTexture(e.t); this.tex.delete(k); }

  maskTex(m) {
    if (!m) return this.white;
    const gl = this.gl; let e = this.masks.get(m);
    if (!e) { e = { t: this.texture(), v: -1 }; this.masks.set(m, e); }
    if (e.v !== m.v) {
      e.v = m.v; const d = m.c.getContext('2d').getImageData(0, 0, m.c.width, m.c.height).data; gl.bindTexture(gl.TEXTURE_2D, e.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.c.width, m.c.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer, d.byteOffset, d.byteLength));
    }
    return e.t;
  }

  pass(name, out, region, flip, uni, tex) {
    const gl = this.gl, { p, u } = this.prog[name];
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, this.bw, this.bh);
    const all = { region, flip, size: [this.w, this.h], ...uni }; let n = 0;
    if (name === 'BASE') for (const k of ['exposure', 'contrast', 'highlights', 'shadows', 'warmth', 'tint', 'saturation', 'fade', 'vignette', 'grain', 'sharpen']) all[k] ??= 0;
    for (const [k, t] of Object.entries(tex)) if (u[k]) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k][0], n++); }
    for (const [k, v] of Object.entries(all)) {
      if (!u[k] || k in tex) continue; const [l, type] = u[k];
      if (type === gl.FLOAT) gl.uniform1f(l, v); else if (type === gl.INT) gl.uniform1i(l, v);
      else if (type === gl.INT_VEC2) gl.uniform2iv(l, v); else if (type === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (type === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE0);
  }

  // Runs every layer over one region. Leaves the result in this.buf[returned index].
  // Galaxies, star trails and leaf shadows are one single structure. They grow just enough to cover the photo wherever they are moved.
  grown(y) {
    const f = FX[y.fx]; if (f.edge[0] !== 5) return y.scale;
    const a = this.w / this.h, c = Math.max(1, a / .75) * f.size, cs = Math.cos(y.angle), sn = Math.sin(y.angle); let n = 0;
    for (const u of [0, 1]) for (const v of [0, 1]) {
      const x = (u - y.x) * a, z = v - y.y, p = [(x * cs + z * sn) * (y.fh ? -1 : 1) / .75 / c, (-x * sn + z * cs) * (y.fv ? -1 : 1) / c];
      p.forEach((d, i) => n = Math.max(n, d > 0 ? d / (.995 - f.pivot[i]) : -d / (f.pivot[i] - .005)));
    }
    return Math.max(y.scale, n);
  }

  // A small picture of everything below layer n, for the water drops to bend.
  behind(doc, n, get) {
    const gl = this.gl, big = [this.buf, this.bw, this.bh], k = 720 / Math.max(this.w, this.h);
    [this.buf, this.bw, this.bh] = this.mini || [null, 0, 0]; this.resize(Math.max(8, Math.round(this.w * k)), Math.max(8, Math.round(this.h * k)));
    const { t } = this.buf[this.compose({ ...doc, layers: doc.layers.slice(0, n) }, [0, 0, 1, 1], -1, get, 24, true)];
    gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D);
    this.mini = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = big; return t;
  }

  compose(doc, region, flip, get, steps = 72, small = false) {
    this.pass('BASE', this.buf[0], region, flip, doc.adj, { photo: this.photo }); let i = 0;
    for (const [n, y] of doc.layers.entries()) {
      if (!y.on) continue;
      const under = this.buf[i].t, mask = this.maskTex(y.mask);
      if (y.type === 'light') this.pass('LIGHT', this.buf[1 - i], region, flip, { ...y, steps, light: [y.lx, y.ly], aim: [y.ax, y.ay], colour: hex(y.col), level: this.level(y.bright ?? .35) }, { under, photo: this.photo, mask });
      else {
        const t = get(y); if (!t) continue; const wet = FX[y.fx].cat === 'water_drops', scene = !wet ? this.white : small ? this.photo : this.behind(doc, n, get);
        this.pass('EFFECT', this.buf[1 - i], region, flip, {
          wet: wet ? 1 : 0, whole: y.person ? 1 : 0, steps, adapt: y.adapt ?? .7, opacity: y.opacity, scale: this.grown(y), angle: y.angle, hue: y.hue * Math.PI, sat: y.sat, bright: y.bright, blur: y.blur, pos: [y.x, y.y], pivot: FX[y.fx].pivot,
          mirror: [y.fh ? -1 : 1, y.fv ? -1 : 1], blend: BLEND[y.blend], cover: Math.max(1, this.w / this.h / .75) * FX[y.fx].size, edge: FX[y.fx].edge, live: FX[y.fx].cat === 'sun_rays' ? 1 : 0, level: this.level(y.share ?? .35),
        }, { under, tex: t, mask, photo: this.photo, scene });
      }
      i = 1 - i;
    }
    return i;
  }

  // Draws the visible region. Effects that are still loading appear as soon as they arrive.
  draw(doc, region, w, h, full, steps, soft) {
    if (this.lost || !this.photo) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    if (!this.buf || this.bw !== w || this.bh !== h) { this.resize(w, h); this.free(this.past); this.past = null; this.at = -1; }
    const ids = new Set(doc.layers.filter(y => y.fx).map(y => y.fx)), sharp = full && ids.size <= 3;
    const get = y => {
      const want = this.tex.get(y.fx + (sharp ? '@full' : ''));
      if (want?.t) { want.used = ++this.tick; return want.t; }
      if (!want) this.load(y.fx, sharp).then(() => this.onReady(), () => this.onReady(y.fx));
      return this.tex.get(y.fx)?.t || this.tex.get(y.fx + '@full')?.t;
    };
    // A change of effect fades in over the picture that was there. Only the last, cheap step runs again for each frame of the fade.
    const same = soft && this.at >= 0 && this.seen?.every((v, i) => Math.abs(v - region[i]) < 1e-6), n = ++this.shows;
    if (same) { this.past ||= this.target(w, h); [this.past, this.buf[this.at]] = [this.buf[this.at], this.past]; }
    this.at = this.compose(doc, region, 1, get, steps); this.seen = region;
    const t0 = performance.now(), step = () => {
      if (n !== this.shows || this.lost || this.at < 0) return; const t = same ? Math.min(1, (performance.now() - t0) / 240) : 1;
      this.pass('SHOW', null, region, 1, { mixed: t * (2 - t) }, { under: this.buf[this.at].t, was: (same ? this.past : this.buf[this.at]).t }); if (t < 1) requestAnimationFrame(step);
    }; step();
    if (!sharp) for (const k of [...this.tex.keys()]) if (k.endsWith('@full') && this.tex.get(k).t && this.tex.get(k.slice(0, -5))?.t) this.drop(k);
    this.trim(ids);
  }

  // Four true-size pieces of the finished picture, enough to tell how large the saved file will be.
  async sample(doc, W, H) {
    const gl = this.gl, w = Math.min(512, W >> 1), h = Math.min(512, H >> 1), out = document.createElement('canvas'), x = out.getContext('2d', { willReadFrequently: true });
    for (const y of doc.layers) if (y.on && y.fx) await this.load(y.fx, false);
    out.width = w * 2; out.height = h * 2; const px = new Uint8Array(w * h * 4);
    try {
      for (let n = 0; n < 4; n++) {
        const a = n & 1, b = n >> 1, l = (W * (a + .5) - w) / 2 | 0, t = (H * (b + .5) - h) / 2 | 0;
        this.aside(w, h, () => { gl.bindFramebuffer(gl.FRAMEBUFFER, this.buf[this.compose(doc, [l / W, t / H, w / W, h / H], -1, y => this.tex.get(y.fx)?.t)].f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); });
        x.putImageData(new ImageData(new Uint8ClampedArray(px), w, h), a * w, b * h); await new Promise(r => setTimeout(r));
      }
    } finally { gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    return out;
  }

  // Saves in tiles, so a 16-megapixel photo never needs one huge buffer.
  async render(doc, W, H, progress) {
    const gl = this.gl, T = Math.min(1024, Math.max(W, H, 64)), out = document.createElement('canvas'), x = out.getContext('2d', { willReadFrequently: true }), layers = doc.layers.filter(y => y.on && y.fx), ids = [...new Set(layers.map(y => y.fx))];
    out.width = W; out.height = H;
    const full = ids.length <= 3 && Math.max(W, H) > 2048;
    for (const id of ids) await this.load(id, full);
    const px = new Uint8Array(T * T * 4), n = Math.ceil(W / T) * Math.ceil(H / T); let k = 0;
    try {
      for (let ty = 0; ty < H; ty += T) for (let tx = 0; tx < W; tx += T) {
        this.aside(T, T, () => {
          const i = this.compose(doc, [tx / W, ty / H, T / W, T / H], -1, y => this.tex.get(y.fx + (full ? '@full' : ''))?.t);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.buf[i].f); gl.readPixels(0, 0, T, T, gl.RGBA, gl.UNSIGNED_BYTE, px);
        });
        if (this.lost || gl.isContextLost()) throw new Error('memory');
        x.putImageData(new ImageData(new Uint8ClampedArray(px), T, T), tx, ty);
        progress(++k / n); await new Promise(r => setTimeout(r));
      }
    } finally { gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    return out;
  }
}

export const hex = c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16) / 255);
const levels = (w, h) => Math.floor(Math.log2(Math.max(w, h))) + 1;
function shrink(src, max) {
  const k = Math.min(1, max / Math.max(src.width, src.height)); if (k === 1) return src;
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height); return c;
}
