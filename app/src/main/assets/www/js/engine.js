// Draws the photo, its adjustments and every layer with WebGL 2.
import { EFFECTS } from './effects.js';
import { VERT, CLEAN, BASE, EFFECT, LIGHT, GLOW, BLUR, FILM, SHOW } from './shaders.js';
import { mount, spread, WHOLE, FRAMES } from './frames.js';
import { print, FONTS } from './edge.js';
import { names, words } from './names.js';
import { ZERO, guide, curved, curveTable, filmOn, lutOn, lutKey, cube, hue3, used, MIX, GRADE } from './grade.js';

const BLEND = { screen: 0, multiply: 1, normal: 2, add: 3, overlay: 4, softlight: 5 };
const FX = Object.fromEntries(EFFECTS.map(e => [e.id, e]));

const CLEANS = ['noise', 'cnoise', 'sharpen', 'defringe'];
const SRC = { CLEAN, BASE, EFFECT, LIGHT, GLOW, BLUR, FILM, SHOW };

const NONE = { 5126: 0, 5124: 0, 35667: [0, 0], 35664: [0, 0], 35665: [0, 0, 0], 35666: [0, 0, 0, 0] }; // by WebGL's own numbers: float, int, ivec2, vec2, vec3, vec4

export class Engine {
  constructor(canvas, onReady) {
    this.canvas = canvas; this.onReady = onReady; this.tex = new Map(); this.photo = null; this.tick = 0;
    this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!this.gl) throw new Error('webgl2');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.tex.clear(); this.edges = null; /* they belonged to the graphics that are gone */ this.init(); if (this.source) this.setPhoto(this.source); onReady(); });
    this.init();
  }

  init() {
    const gl = this.gl;
    this.max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); this.long = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.prog = {}; for (const k of ['BASE', 'SHOW']) this.prog[k] = this.program(SRC[k]);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buf = this.past = this.tile = this.glowing = this.counting = null; this.bw = this.bh = 0; this.at = -1; this.shows ||= 0; this.shot = { keep: null }; this.halo = { keep: null }; this.forget(); this.fast = this.hurry = this.fading = false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.info = { gpu: String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), max: gl.getParameter(gl.MAX_TEXTURE_SIZE), photo: '' };
    this.white = this.texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    this.masks = new WeakMap(); this.photo = null; this.mini = this.nextB = null;
    this.deep = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); this.pyramid = null; this.maps = {}; this.curveOf = this.lutOf = null; this.watch = 0;
    this.maps.guide = this.table(1, 1, new Float32Array([0, .5, 0, 0])); this.air = [1, 1, 1];
  }

  // How much a picture has to shrink to be worked on: 4096 on its long side. A long, narrow one may be up to 8192, as it has no more pixels than an ordinary photo.
  room(w, h) { const L = Math.max(w, h); return Math.min(1, Math.max(this.max / L, Math.min(this.long / L, Math.sqrt(4096 * 3072 / (w * h))))); }
  // Drops what earlier drawings left to reuse.
  forget() { for (const s of [this.shot, this.halo]) { s.kept = 0; s.keys = null; } this.glowOf = this.miniOf = this.nextOf = ''; this.late = false; }
  stamp(o) { if (!o) return 0; this.stamps ||= new WeakMap(); let n = this.stamps.get(o); if (!n) this.stamps.set(o, n = this.stampN = (this.stampN || 0) + 1); return n; }
  // Readies the next drawing step nobody has used yet, so the first use doesn't stall. True while there are more.
  warm() { const k = Object.keys(SRC).find(k => !this.prog[k]); if (k && !this.lost) this.prog[k] = this.program(SRC[k]); return !!k; }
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

  // Small tables of numbers with more steps than an ordinary picture.
  table(w, h, data, depth) {
    const gl = this.gl, T = depth ? gl.TEXTURE_3D : gl.TEXTURE_2D, t = gl.createTexture(); gl.bindTexture(T, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (const k of ['WRAP_S', 'WRAP_T', 'WRAP_R']) if (depth || k !== 'WRAP_R') gl.texParameteri(T, gl['TEXTURE_' + k], gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (depth) gl.texImage3D(T, 0, gl.RGBA16F, w, h, depth, 0, gl.RGBA, gl.FLOAT, data); else gl.texImage2D(T, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data); return t;
  }
  // The writing on the edge of the film. A few are kept, since the small pictures and the photo take turns.
  letters() { // whether the lettering is ready. Until it is, the phone's own letters stand in
    if (!this.fontsIn && FONTS.every(n => document.fonts.check(n))) this.fontsIn = this.fontsAsked = 1; // the first screen has usually loaded them already
    if (!this.fontsAsked) { this.fontsAsked = 1; Promise.all(FONTS.map(n => document.fonts.load(n, 'BEAMLY 012'))).catch(() => {}).then(() => { this.fontsIn = 1; this.onReady?.(); }); }
    return (this.fontsIn || '') + (names.on ? 'b' : '');
  }
  edge(f) {
    let d = FRAMES[f.frame]; if (!d?.edge) return null; d = spread(f, this.w / this.h); this.edges ||= new Map(); const k = [f.frame, words(f, d), f.frNum, this.fontsIn, d.outer].join('|'), gl = this.gl; let t = this.edges.get(k);
    if (!t) { t = this.texture(null, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, print(d, f)); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); } else this.edges.delete(k);
    this.edges.set(k, t); if (this.edges.size > 4) { const [q, old] = this.edges.entries().next().value; this.edges.delete(q); gl.deleteTexture(old); } return t;
  }
  keepMap(name, t) { if (this.maps[name]) this.gl.deleteTexture(this.maps[name]); this.maps[name] = t; }
  // The controls, in the form the drawing step wants them.
  tune(a) {
    a = { ...ZERO, ...a }; const o = { ...a, texture_: a.texture, air: this.air, curved: curved(a) ? 1 : 0, mixed: used(a, ZERO, MIX.map(c => c[0])) ? 1 : 0, graded: used(a, ZERO, GRADE.map(c => c[0]).filter(k => /[sl]$/.test(k))) ? 1 : 0 };
    if (o.mixed) o['bands[0]'] = new Float32Array(MIX.map(c => a[c[0]]));
    if (o.graded) { const w = ['s', 'm', 'h', 'a']; o['wheel[0]'] = new Float32Array(w.flatMap(z => ['h', 's', 'l'].map(k => a['w' + z + k]))); o['wheelTint[0]'] = new Float32Array(w.flatMap(z => { const q = hue3(a[`w${z}h`]), y = .299 * q[0] + .587 * q[1] + .114 * q[2]; return q.map(v => (v - y) * a[`w${z}s`]); })); }
    if (o.curved) { const k = JSON.stringify([a.cA, a.cR, a.cG, a.cB]); if (this.curveOf !== k) { this.keepMap('curves', this.table(256, 1, curveTable(a))); this.curveOf = k; } }
    return o;
  }
  // Glow around bright parts, worked out on a small copy of the whole picture, so it is the same on screen and in the saved file.
  glow(doc, get, key) {
    // While a finger moves, the glow is refreshed on every second drawing. It is so soft that nobody can tell.
    if (this.pyramid && (this.glowOf === key || (this.fast && this.glowOf && !this.late))) { this.late = this.glowOf !== key; return this.pyramid.l.map(l => l.b[1].t); } this.glowOf = key; this.late = false;
    const gl = this.gl, k = 512 / Math.max(this.w, this.h), W = Math.max(16, Math.round(this.w * k)), H = Math.max(16, Math.round(this.h * k)), f = doc.film; let out;
    this.aside(W, H, () => {
      if (this.halo.w !== W || this.halo.h !== H) { this.free(this.halo.keep); this.halo = { keep: null, kept: 0, keys: null, w: W, h: H }; }
      const l = this.steps({ ...doc, film: null }, [0, 0, 1, 1], -1, get, 24, true), src = this.buf[this.rerun(this.halo, l, l.map(s => s.key))].t, big = [this.bw, this.bh];
      if (!this.pyramid || this.pyramid.W !== W || this.pyramid.H !== H) { for (const p of this.pyramid?.l || []) p.b.forEach(b => this.free(b)); this.pyramid = { W, H, l: [1, 2, 4, 8].map(d => { const w = Math.max(8, Math.round(W / d)), h = Math.max(8, Math.round(H / d)); return { w, h, b: [this.target(w, h, this.deep), this.target(w, h, this.deep)] }; }) }; }
      let from = src;
      this.pyramid.l.forEach((l, i) => {
        this.bw = l.w; this.bh = l.h; const U = [0, 0, 1, 1];
        if (!i) { this.pass('GLOW', l.b[1], U, -1, f, { under: from }); from = l.b[1].t; this.pass('BLUR', l.b[0], U, -1, { dir: [1 / l.w, 0] }, { under: from }); this.pass('BLUR', l.b[1], U, -1, { dir: [0, 1 / l.h] }, { under: l.b[0].t }); from = l.b[1].t; }
        else for (let n = 0; n < 2; n++) { this.pass('BLUR', l.b[0], U, -1, { dir: [1.15 / l.w, 0] }, { under: from }); this.pass('BLUR', l.b[1], U, -1, { dir: [0, 1.15 / l.h] }, { under: l.b[0].t }); from = l.b[1].t; }
      });
      [this.bw, this.bh] = big; out = this.pyramid.l.map(l => l.b[1].t);
    }, 'glowing'); return out;
  }
  lut(f, quick) {
    if (!lutOn(f)) return 0; const n = quick ? 13 : 25, k = n + lutKey(f); if (this.lutOf !== k && this.lutOf !== 25 + lutKey(f)) { this.keepMap('lut', this.table(n, n, cube(f, n), n)); this.lutOf = k; this.lutN = n; } return 1;
  }
  // How often each brightness appears, for the curve.
  histogram(doc) {
    const gl = this.gl, k = 128 / Math.max(this.w, this.h), w = Math.max(8, Math.round(this.w * k)), h = Math.max(8, Math.round(this.h * k)), px = new Uint8Array(w * h * 4);
    this.aside(w, h, () => { this.pass('BASE', this.buf[0], [0, 0, 1, 1], -1, this.tune({ ...doc.adj, cA: null, cR: null, cG: null, cB: null }), { photo: this.photo, guide: this.maps.guide, curves: this.white }); gl.bindFramebuffer(gl.FRAMEBUFFER, this.buf[0].f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }, 'counting');
    const o = [0, 1, 2, 3].map(() => new Float32Array(64)); for (let i = 0; i < px.length; i += 4) { o[1][px[i] >> 2]++; o[2][px[i + 1] >> 2]++; o[3][px[i + 2] >> 2]++; o[0][(px[i] * .299 + px[i + 1] * .587 + px[i + 2] * .114) >> 2]++; } return o;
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
  target(w, h, deep) {
    const gl = this.gl, t = this.texture(0, true), f = gl.createFramebuffer();
    gl.texStorage2D(gl.TEXTURE_2D, deep ? 1 : levels(w, h), deep ? gl.RGBA16F : gl.RGBA8, w, h); if (deep) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f };
  }
  resize(w, h) {
    if (this.buf && this.bw === w && this.bh === h) return;
    for (const b of this.buf || []) this.free(b);
    this.bw = w; this.bh = h; this.buf = [0, 1].map(() => this.target(w, h));
  }
  // Works in buffers of its own, so saving and little pictures never disturb the one on screen.
  aside(w, h, work, own = 'tile') {
    const big = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = this[own] || [null, 0, 0];
    try { this.resize(w, h); return work(); } finally { this[own] = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = big; }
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
    this.forget(); this.at = -1; const gl = this.gl; if (this.photo) gl.deleteTexture(this.photo);
    this.source = src; this.w = src.width; this.h = src.height; this.study(src); { const g = guide(src); this.keepMap('guide', this.table(g.w, g.h, g.data)); this.air = g.air; }
    // Draw it small, read it back and compare. If the phone got it wrong, try a gentler way.
    const tries = [[this.long, true], [2048, true], [2048, false], [1024, false]]; let ok = false;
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

  // When most of the photo is bright, such as a wide sky, every part of it would send out rays and the picture would drown in white. The rays share the light instead.
  spill(share) { const at = this.level(share); let n = 0; for (const l of this.lumas) { const t = Math.min(1, Math.max(0, (l - at + .05) / .14)); n += t * t * (3 - 2 * t); } n /= this.lumas.length; return n > .06 ? (.06 / n) ** .8 : 1; }

  check(src) {
    const gl = this.gl, N = 16, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, N, N); const want = x.getImageData(0, 0, N, N).data, got = new Uint8Array(N * N * 4);
    const bw = this.bw, bh = this.bh; this.resize(N, N);
    this.pass('BASE', this.buf[0], [0, 0, 1, 1], -1, this.tune({}), { photo: this.photo, guide: this.maps.guide, curves: this.white });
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
    const gl = this.gl, { p, u } = this.prog[name] ||= this.program(SRC[name]);
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, this.bw, this.bh);
    const all = { region, flip, size: [this.w, this.h], ...uni }; let n = 0;
    for (const [k, t] of Object.entries(tex)) if (u[k]) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(k === 'lut' ? gl.TEXTURE_3D : gl.TEXTURE_2D, t || this.white); gl.uniform1i(u[k][0], n++); }
    // A value that isn't given is nothing. The graphics chip would otherwise still use the one from the picture before, such as another frame's.
    for (const k in u) {
      if (k in tex) continue; const [l, type] = u[k], v = all[k] ?? NONE[type]; if (v === undefined) continue;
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
  behind(doc, n, get, key) {
    if (this.mini && this.miniOf === key) return this.miniT; this.miniOf = key;
    const gl = this.gl, big = [this.buf, this.bw, this.bh], k = 720 / Math.max(this.w, this.h);
    [this.buf, this.bw, this.bh] = this.mini || [null, 0, 0]; this.resize(Math.max(8, Math.round(this.w * k)), Math.max(8, Math.round(this.h * k)));
    const { t } = this.buf[this.compose({ ...doc, layers: doc.layers.slice(0, n) }, [0, 0, 1, 1], -1, get, 24, true)];
    gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D);
    this.mini = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = big; return this.miniT = t;
  }

  // The whole picture as it goes into the film stage, for the frames next to it on the strip. Only as fine as it will be seen.
  nextTo(doc, region, get, key, live) {
    const want = Math.max(this.bw / region[2], this.bh / region[3]), N = Math.min(live ? 1024 : 2048, Math.max(256, 2 ** Math.ceil(Math.log2(want)))), k = N / Math.max(this.w, this.h), of = N + key; if (this.nextOf === of) return this.nextT; this.nextOf = of;
    const big = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = this.nextB || [null, 0, 0];
    try { this.resize(Math.max(8, Math.round(this.w * k)), Math.max(8, Math.round(this.h * k))); this.nextT = this.buf[this.compose({ ...doc, film: null }, [0, 0, 1, 1], -1, get, 24)].t; } finally { this.nextB = [this.buf, this.bw, this.bh]; [this.buf, this.bw, this.bh] = big; }
    return this.nextT;
  }

  // The drawing steps, bottom to top, each with a key that changes whenever its result would.
  steps(doc, region, flip, get, steps = 72, small = false, few = 0) {
    const a = this.tune(doc.adj), clean = CLEANS.some(k => a[k]), l = [], add = (key, run) => l.push({ key, run }); let room = 0;
    if (clean) add('c' + few + ['noise', 'nDetail', 'cnoise', 'sharpen', 'sRadius', 'sDetail', 'sMask', 'defringe'].map(k => a[k]), (under, out) => this.pass('CLEAN', out, region, flip, { ...a, few }, { photo: this.photo }));
    add('b' + few + JSON.stringify(doc.adj), (under, out) => this.pass('BASE', out, region, flip, { ...a, few, cleaned: clean ? 1 : 0 }, { photo: this.photo, guide: this.maps.guide, curves: this.maps.curves || this.white, under: clean ? under : this.white }));
    for (const [n, y] of doc.layers.entries()) {
      if (!y.on) continue;
      const key = steps + JSON.stringify({ ...y, mask: this.stamp(y.mask) + '.' + (y.mask?.v ?? 0), before: 0, name: 0 });
      if (y.type === 'light') { // several lights share one dark room: only the darkest setting counts, once
        const was = 1 - .75 * room; room = Math.max(room, y.dim * y.opacity); const dim = (1 - (1 - .75 * room) / was) / .75 / Math.max(y.opacity, .01);
        add(key, (under, out) => this.pass('LIGHT', out, region, flip, { ...y, dim, steps, light: [y.lx, y.ly], aim: [y.ax, y.ay], colour: hex(y.col), level: this.level(y.bright ?? .35), spill: this.spill(y.bright ?? .35), unit: y.unit || 1, hand: y.hand || 1 }, { under, photo: this.photo, mask: this.maskTex(y.mask) }));
      } else {
        const t = get(y); if (!t) continue; const wet = FX[y.fx].cat === 'water_drops', below = l.map(s => s.key).join('|');
        add(key + '#' + this.stamp(t), (under, out) => {
          const scene = !wet ? this.white : small ? this.photo : this.behind(doc, n, get, below);
          this.pass('EFFECT', out, region, flip, {
            wet: wet ? 1 : 0, whole: y.person ? 1 : 0, steps, adapt: y.adapt ?? .7, opacity: y.opacity, scale: this.grown(y), angle: y.angle, hue: y.hue * Math.PI, sat: y.sat, bright: y.bright, blur: y.blur, pos: [y.x, y.y], pivot: FX[y.fx].pivot,
            mirror: [y.fh ? -1 : 1, y.fv ? -1 : 1], blend: BLEND[y.blend], cover: Math.max(1, this.w / this.h / .75) * FX[y.fx].size, edge: FX[y.fx].edge, live: FX[y.fx].cat === 'sun_rays' ? 1 : 0, level: this.level(y.share ?? .35), spill: Math.sqrt(this.spill(y.share ?? .35)), unit: 1,
          }, { under, tex: t, mask: this.maskTex(y.mask), photo: this.photo, scene });
        });
      }
    }
    if (!small && filmOn(doc.film)) { // the film stage comes last, over the photo and everything added to it
      const f = doc.film, below = l.map(s => s.key).join('|') + f.halFrom + '/' + f.bloomFrom;
      add('f' + JSON.stringify(f) + this.fast + (f.frame ? this.letters() : ''), (under, out) => {
        const g = f.hal || f.bloom ? this.glow(doc, get, below) : [], has = this.lut(f, this.fast); if (!this.maps.lut) this.keepMap('lut', this.table(2, 2, new Float32Array(32), 2));
        const M = mount(f, this.w, this.h)?.uni, next = M?.pitch ? this.nextTo(doc, region, get, l.slice(0, l.length - 1).map(s => s.key.replace(/^(c|b)[01]/, '$1')).join('|'), steps > 0) : this.white;
        this.pass('FILM', out, region, flip, { ...f, frame: 0, outer: [1, 1], ...M, sheet: this.sheet(doc), hasLut: has, lutN: this.lutN || 2 }, { under, next, edge: this.edge(f), lut: this.maps.lut, g0: g[0], g1: g[1], g2: g[2], g3: g[3] });
      });
    }
    return l;
  }
  // Runs the steps. Leaves the result in this.buf[returned index].
  run(l, from = 0, under = null, save = 0, slot = null) {
    let i = 0; for (let n = from; n < l.length; n++) {
      l[n].run(under?.t, this.buf[i]); under = this.buf[i];
      if (n + 1 === save) { this.buf[i] = slot.keep || this.target(this.bw, this.bh); slot.keep = under; slot.kept = save; } // handed over, not copied
      i = 1 - i;
    }
    return 1 - i;
  }
  // Takes everything below the first step that changed from last time. A slot remembers one picture, its steps and how far it got.
  rerun(slot, l, keys) {
    let d = 0; const was = slot.keys; while (was && !this.plain && d < keys.length && keys[d] === was[d]) d++;
    const top = Math.min(d, l.length - 1), k = slot.keep && slot.kept <= top ? slot.kept : 0; if (slot.kept > top) slot.kept = 0;
    slot.keys = keys; this.ran = l.length - k; return this.run(l, k, k ? slot.keep : null, top > k ? top : 0, slot);
  }
  compose(doc, region, flip, get, steps, small) { return this.run(this.steps(doc, region, flip, get, steps, small)); }

  // Draws the visible region. Effects that are still loading appear as soon as they arrive.
  // The part of the picture that ends up in the file: the photo, or the photo in its frame.
  sheet(doc) { return mount(doc.film, this.w, this.h)?.sheet || WHOLE; }
  draw(doc, region, w, h, full, steps, soft) {
    if (this.lost || !this.photo) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    if (!this.buf || this.bw !== w || this.bh !== h) { this.resize(w, h); this.free(this.past); this.free(this.shot.keep); this.past = null; this.shot = { keep: null, kept: 0, keys: null }; this.at = -1; }
    const ids = new Set(doc.layers.filter(y => y.fx).map(y => y.fx)), sharp = full && ids.size <= 3;
    const get = y => {
      const want = this.tex.get(y.fx + (sharp ? '@full' : ''));
      if (want?.t) { want.used = ++this.tick; return want.t; }
      if (!want) this.load(y.fx, sharp).then(() => this.onReady(), () => this.onReady(y.fx));
      return this.tex.get(y.fx)?.t || this.tex.get(y.fx + '@full')?.t;
    };
    // A change of effect fades in over the picture that was there. Only the last, cheap step runs again for each frame of the fade.
    this.fast = this.hurry; const l = this.steps(doc, region, 1, get, steps, false, steps < 72 ? 1 : 0), view = region.join(), keys = l.map(s => view + s.key), was = this.shot.keys;
    const still = this.at >= 0 && !this.plain && was?.length === keys.length && keys.every((k, i) => k === was[i]) && !this.late, fading = this.fading;
    if (!(still && fading)) this.shows++;
    const n = this.shows, same = !!(soft && !still && this.at >= 0 && this.seen), old = this.seen, oldSheet = this.framed || WHOLE;
    if (!still) {
      if (same) { this.past ||= this.target(w, h); [this.past, this.buf[this.at]] = [this.buf[this.at], this.past]; }
      this.at = this.rerun(this.shot, l, keys); this.seen = region; this.framed = this.sheet(doc);
    } else this.ran = 0;
    this.fast = false; if (still && fading) return; this.fading = same;
    const t0 = performance.now(), step = () => {
      if (n !== this.shows || this.lost || this.at < 0) return; const t = same ? Math.min(1, (performance.now() - t0) / 260) : 1;
      this.pass('SHOW', null, region, 1, { mixed: t * (2 - t), monitor: this.watch, sheet: this.sheet(doc), old: same ? old : region, oldSheet: same ? oldSheet : this.sheet(doc) }, { under: this.buf[this.at].t, was: (same ? this.past : this.buf[this.at]).t }); if (t < 1) requestAnimationFrame(step); else this.fading = false;
    }; step();
    if (!sharp) for (const k of [...this.tex.keys()]) if (k.endsWith('@full') && this.tex.get(k).t && this.tex.get(k.slice(0, -5))?.t) this.drop(k);
    this.trim(ids);
  }

  // Four true-size pieces of the finished picture, enough to tell how large the saved file will be.
  async sample(doc, W, H) {
    const gl = this.gl, w = Math.min(512, W >> 1), h = Math.min(512, H >> 1), out = document.createElement('canvas'), x = out.getContext('2d', { willReadFrequently: true }), S = this.sheet(doc);
    for (const y of doc.layers) if (y.on && y.fx) await this.load(y.fx, false);
    out.width = w * 2; out.height = h * 2; const px = new Uint8Array(w * h * 4);
    try {
      for (let n = 0; n < 4; n++) {
        const a = n & 1, b = n >> 1, l = (W * (a + .5) - w) / 2 | 0, t = (H * (b + .5) - h) / 2 | 0;
        this.aside(w, h, () => { gl.bindFramebuffer(gl.FRAMEBUFFER, this.buf[this.compose(doc, [S[0] + l / W * S[2], S[1] + t / H * S[3], w / W * S[2], h / H * S[3]], -1, y => this.tex.get(y.fx)?.t)].f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); });
        x.putImageData(new ImageData(new Uint8ClampedArray(px), w, h), a * w, b * h); await new Promise(r => setTimeout(r));
      }
    } finally { gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    return out;
  }

  // Saves in tiles, so a 16-megapixel photo never needs one huge buffer.
  async render(doc, W, H, progress) {
    const gl = this.gl, T = Math.min(1024, Math.max(W, H, 64)), out = document.createElement('canvas'), x = out.getContext('2d', { willReadFrequently: true }), layers = doc.layers.filter(y => y.on && y.fx), ids = [...new Set(layers.map(y => y.fx))], S = this.sheet(doc), source = this.source; // one photo from the first tile to the last
    out.width = W; out.height = H;
    const full = ids.length <= 3 && Math.max(W, H) > 2048;
    for (const id of ids) await this.load(id, full); if (this.source !== source) throw new Error('changed');
    const px = new Uint8Array(T * T * 4), n = Math.ceil(W / T) * Math.ceil(H / T); let k = 0;
    try {
      for (let ty = 0; ty < H; ty += T) for (let tx = 0; tx < W; tx += T) {
        this.aside(T, T, () => {
          const i = this.compose(doc, [S[0] + tx / W * S[2], S[1] + ty / H * S[3], T / W * S[2], T / H * S[3]], -1, y => this.tex.get(y.fx + (full ? '@full' : ''))?.t);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.buf[i].f); gl.readPixels(0, 0, T, T, gl.RGBA, gl.UNSIGNED_BYTE, px);
        });
        if (this.lost || gl.isContextLost()) throw new Error('memory');
        x.putImageData(new ImageData(new Uint8ClampedArray(px), T, T), tx, ty);
        progress(++k / n); await new Promise(r => setTimeout(r)); if (this.source !== source) throw new Error('changed');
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
