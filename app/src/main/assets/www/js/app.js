import { Engine } from './engine.js';
import { EFFECTS } from './effects.js';
import { samplePhoto } from './sample.js';
import * as device from './device.js';

const $ = i => document.getElementById(i), el = $('stage');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ICON = {
  close: 'M6 6l12 12M18 6L6 18', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', cmp: 'M12 3v18M5 6h4M5 18h4M3 8v8M15 6h4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-4',
  effects: 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18M9 21l.6-1.4M14 21l.6-1.4', light: 'M9 3h6l5 18H4zM12 8v2M12 14v3', looks: 'M12 3a9 9 0 1 0 0 18M12 3v18M12 8h7.500M12 13h9M12 18h6', adjust: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', crop: 'M7 2v15h15M2 7h15v15', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', hid: 'M4 4l16 16M9.500 5.300A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.700M6 7.500A17 17 0 0 0 2 12s4 7 10 7a10 10 0 0 0 4-.9', up: 'M6 15l6-6 6 6', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
};
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const CATS = [...new Set(EFFECTS.map(e => e.cat))], NICE = c => ({ light_volume: 'Beams', film_dust: 'Film' })[c] || (c[0].toUpperCase() + c.slice(1).replace('_', ' '));
const FX = Object.fromEntries(EFFECTS.map(e => [e.id, e]));
const ADJ = [['exposure', 'Exposure', -1], ['contrast', 'Contrast', -1], ['highlights', 'Highlights', -1], ['shadows', 'Shadows', -1], ['warmth', 'Warmth', -1], ['tint', 'Tint', -1], ['saturation', 'Colour', -1], ['sharpen', 'Sharpen', 0], ['fade', 'Fade', 0], ['vignette', 'Vignette', 0], ['grain', 'Grain', 0]];
const ZERO = Object.fromEntries(ADJ.map(a => [a[0], 0]));
const LOOKS = { Original: {}, Golden: { warmth: .5, highlights: -.2, saturation: .1, fade: .15 }, Dusk: { warmth: -.3, tint: .3, contrast: .1, exposure: -.15, fade: .2 }, Monsoon: { warmth: -.45, saturation: -.3, contrast: .12, exposure: -.12, vignette: .3 }, Cinema: { contrast: .3, shadows: .15, warmth: .15, saturation: -.15, vignette: .35 }, Film: { fade: .5, grain: .4, warmth: .2, contrast: .1, saturation: -.1 }, Bright: { exposure: .25, shadows: .3, highlights: -.2, saturation: .12 }, Night: { exposure: -.4, warmth: -.5, contrast: .2, saturation: -.2, vignette: .45 }, Vivid: { saturation: .4, contrast: .2 }, Mono: { saturation: -1, contrast: .2 }, 'Soft mono': { saturation: -1, fade: .45, grain: .3 } };
const LIGHTS = {
  'Sun rays': { mode: 0, lx: .72, ly: .06, ax: .36, ay: .86, volume: .8, reach: .66, spread: .75, soft: .35, haze: .35, dust: .35, behind: .7, dim: .15, col: '#ffe3a6' },
  Spotlight: { mode: 1, lx: .5, ly: -.04, ax: .5, ay: .8, volume: .75, reach: .75, spread: .24, soft: .4, haze: .5, dust: .5, behind: 0, dim: .6, col: '#fff3dc' },
  'Window beam': { mode: 1, lx: -.05, ly: .08, ax: .7, ay: .8, volume: .7, reach: .85, spread: .14, soft: .3, haze: .45, dust: .7, behind: .15, dim: .35, col: '#ffd99a' },
  Moonlight: { mode: 0, lx: .82, ly: -.03, ax: .4, ay: .9, volume: .7, reach: .6, spread: .6, soft: .5, haze: .4, dust: .1, behind: .5, dim: .7, col: '#a9c6ff' },
  'Neon stage': { mode: 1, lx: .12, ly: -.03, ax: .62, ay: .85, volume: .9, reach: .8, spread: .18, soft: .35, haze: .6, dust: .3, behind: 0, dim: .7, col: '#ff5fa8' },
  'Soft glow': { mode: 2, lx: .6, ly: .3, ax: .5, ay: .7, volume: .6, reach: .45, spread: .7, soft: .7, haze: .2, dust: 0, behind: .35, dim: 0, col: '#ffc58a' },
};
const LSL = [['volume', 'Volume'], ['reach', 'Reach'], ['spread', 'Spread'], ['soft', 'Softness'], ['haze', 'Haze'], ['dust', 'Dust'], ['behind', 'Behind subject'], ['dim', 'Darken photo'], ['opacity', 'Strength']];
const LCOL = ['#ffffff', '#ffe3a6', '#ffae5c', '#ff5fa8', '#a9c6ff', '#5fe6d2'];
// key, label, min, max, neutral, how the number is shown
const pct = v => Math.round(v * 100), FSL = [['opacity', 'Strength', 0, 1, 0, pct], ['scale', 'Size', .3, 4, 1, pct], ['angle', 'Rotate', -Math.PI, Math.PI, 0, v => Math.round(v * 57.2958) + '°'], ['bright', 'Brightness', 0, 2, 1, pct], ['hue', 'Hue', -1, 1, 0, v => Math.round(v * 180) + '°'], ['sat', 'Colour', 0, 2, 1, pct], ['blur', 'Blur', 0, 1, 0, pct]];
const BLENDS = [['screen', 'Screen'], ['add', 'Add'], ['softlight', 'Soft light'], ['overlay', 'Overlay'], ['multiply', 'Multiply'], ['normal', 'Normal']];
const TABS = [['effects', 'Effects'], ['light', 'Light'], ['looks', 'Looks'], ['adjust', 'Adjust'], ['crop', 'Crop'], ['layers', 'Layers']];

let eng, doc, photo, thumb, name = 'photo', undo = [], redo = [], sel = null, tab = 'effects', cat = CATS[0], tool = {}, orig = false, uid = 1, dirty = false;
let view = { z: 1, x: .5, y: .5 }, brush = { size: .12, erase: true }, crop = null, queued = false, editing = false;
const layer = () => doc.layers.find(y => y.id === sel);

// ---------- messages and dialogs ----------
function note(t, ms = 2600) { $('note').textContent = t; clearTimeout(note.t); if (ms) note.t = setTimeout(() => $('note').textContent = '', ms); }
function dialog(html, done) { const d = $('dlg'); d.innerHTML = html; d.onclick = e => { const b = e.target.closest('button'); if (b) done(b, d); }; d.oncancel = e => { if (d.dataset.busy) e.preventDefault(); }; if (!d.open) d.showModal(); }

// ---------- history: photos and masks are shared, never copied ----------
const snap = () => ({ photo, doc: { adj: { ...doc.adj }, look: doc.look, layers: doc.layers.map(y => ({ ...y })) }, sel });
function push() { undo.push(snap()); if (undo.length > 40) undo.shift(); redo = []; dirty = true; }
function step(from, to) { if (!from.length) return; to.push(snap()); const s = from.pop(), p = photo; ({ doc, sel } = s); photo = s.photo; if (photo !== p) { eng.setPhoto(photo); makeThumb(); fit(); } if (!layer()) sel = null; panel(); draw(); }

// ---------- drawing ----------
const frame = () => { const w = el.clientWidth, h = el.clientHeight, m = editing || tab === 'crop' ? 28 : 0, k = Math.min((w - m) / photo.width, (h - m) / photo.height) * view.z; return { w, h, k, rw: w / (photo.width * k), rh: h / (photo.height * k) }; };
const toUv = (cx, cy) => { const f = frame(), b = el.getBoundingClientRect(); return [view.x + ((cx - b.left) / f.w - .5) * f.rw, view.y + ((cy - b.top) / f.h - .5) * f.rh]; };
const toPx = (u, v) => { const f = frame(); return [((u - view.x) / f.rw + .5) * f.w, ((v - view.y) / f.rh + .5) * f.h]; };
function fit() { view = { z: 1, x: .5, y: .5 }; }
function hold() { const f = frame(), lim = (v, r) => r >= 1 ? .5 : Math.min(1 - r / 2, Math.max(r / 2, v)); view.x = lim(view.x, f.rw); view.y = lim(view.y, f.rh); }
function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } }
function paint() {
  if (!photo || document.body.dataset.screen !== 'edit') return;
  hold(); const f = frame(); if (!f.w || !f.h) return;
  const q = Math.min(devicePixelRatio || 1, 2.5, 1800 / Math.max(f.w, f.h)), region = [view.x - f.rw / 2, view.y - f.rh / 2, f.rw, f.rh];
  eng.draw(orig ? { adj: ZERO, layers: [] } : doc, region, Math.round(f.w * q), Math.round(f.h * q), f.k * q * Math.max(photo.width, photo.height) > 2600, [.09, .063, .047]);
  marks();
}
function marks() {
  const y = layer(), on = tab === 'light' && y?.type === 'light' && !orig && tool.light !== 'erase';
  for (const [i, a, b] of [['src', 'lx', 'ly'], ['aim', 'ax', 'ay']]) {
    $(i).hidden = !on || (i === 'aim' && y.mode === 2); if (!on) continue;
    const [px, py] = toPx(y[a], y[b]); $(i).style.left = Math.min(el.clientWidth - 14, Math.max(14, px)) + 'px'; $(i).style.top = Math.min(el.clientHeight - 14, Math.max(14, py)) + 'px';
  }
  $('crop').hidden = tab !== 'crop';
  if (tab === 'crop' && crop) { const [x, t] = toPx(crop.x, crop.y), [r, b] = toPx(crop.x + crop.w, crop.y + crop.h); Object.assign($('crop').style, { left: x + 'px', top: t + 'px', width: r - x + 'px', height: b - t + 'px' }); }
}

// ---------- panels ----------
const chip = (a, v, label, on) => `<button class="chip" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${label}</button>`;
const slider = (a, v, label, min, max, val, zero, show) => `<label class="sl"><span>${label}</span><output>${show(val)}</output><input type="range" data-a="${a}" data-v="${v}" min="${min}" max="${max}" step="any" value="${val}" style="--p:${100 * (val - min) / (max - min)}%;--z:${100 * (zero - min) / (max - min)}%"></label>`;
const eraser = () => `<div class="row">${chip('brush', 'erase', 'Erase', brush.erase)}${chip('brush', 'back', 'Bring back', !brush.erase)}${chip('clear', '', 'Reset mask')}${chip('tool', '', 'Done')}</div>` + slider('bsize', '', 'Brush size', .02, .4, brush.size, .02, pct);

function panel() {
  const y = layer(); let h = '';
  const row = (c, x) => `<div class="row ${c}" data-k="${c}">${x}</div>`;
  if (tab === 'effects') {
    if (y?.type === 'fx' && tool.fx) {
      const t = tool.fx;
      h = t === 'erase' ? eraser() : row('tools', FSL.map(s => chip('tool', s[0], s[1], t === s[0])).join('') + chip('tool', 'blend', 'Blend', t === 'blend') + chip('fh', '', 'Flip') + chip('fv', '', 'Upside down') + chip('tool', 'erase', 'Eraser'));
      if (t === 'blend') h += row('bl', BLENDS.map(b => chip('blend', b[0], b[1], y.blend === b[0])).join(''));
      else if (t !== 'erase') { const s = FSL.find(s => s[0] === t); h += slider('fx', t, s[1], s[2], s[3], y[t], s[4], s[5]); }
      if (t !== 'erase') h += row('', chip('tool', '', 'Back to effects') + chip('delete', y.id, 'Remove'));
    } else h = row('cats', CATS.map(c => chip('cat', c, NICE(c), c === cat)).join('')) +
      row('ths', EFFECTS.filter(e => e.cat === cat).map(e => `<button class="th" data-a="pick" data-v="${e.id}" aria-pressed="${y?.fx === e.id}"><div style="background-image:url(${thumb})"><img src="th/${e.id}.webp" alt="" style="mix-blend-mode:${e.blend}"></div><span>${esc(e.name)}</span></button>`).join('')) +
      (y?.type === 'fx' ? row('', chip('tool', 'opacity', 'Adjust ' + esc(FX[y.fx].name.toLowerCase())) + chip('another', '', 'Add another')) : `<div class="mt">Tap an effect to add it</div>`);
  } else if (tab === 'light') {
    if (y?.type !== 'light') h = `<div class="mt">Place a light inside your photo</div>` + row('', Object.keys(LIGHTS).map(k => chip('light', k, k)).join(''));
    else if (tool.light === 'erase') h = eraser();
    else {
      const t = tool.light || 'volume', s = LSL.find(s => s[0] === t);
      h = row('tools', ['Rays', 'Beam', 'Glow'].map((m, i) => chip('mode', i, m, y.mode === i)).join('') + LCOL.map(c => `<button class="sw" data-a="col" data-v="${c}" style="--c:${c}" aria-label="Light colour" aria-pressed="${y.col === c}"></button>`).join('') + `<input type="color" data-a="col" value="${y.col}" aria-label="Any light colour">`) +
        row('ls', LSL.map(s => chip('tool', s[0], s[1], t === s[0])).join('')) + slider('light', t, s[1], 0, 1, y[t], 0, pct) +
        row('lp', Object.keys(LIGHTS).map(k => chip('light', k, k)).join('') + chip('newlight', '', 'Add another light') + chip('tool', 'erase', 'Eraser') + chip('delete', y.id, 'Remove'));
    }
  } else if (tab === 'looks') h = row('ths', Object.entries(LOOKS).map(([k, a]) => `<button class="th" data-a="look" data-v="${k}" aria-pressed="${(doc.look || 'Original') === k}"><div><img src="${lookThumb(k, a)}" alt=""></div><span>${k}</span></button>`).join(''));
  else if (tab === 'adjust') { const t = tool.adj || 'exposure', a = ADJ.find(a => a[0] === t); h = row('tools', ADJ.map(a => chip('tool', a[0], a[1] + (doc.adj[a[0]] ? ' •' : ''), a[0] === t)).join('')) + slider('adj', t, a[1], a[2], 1, doc.adj[t], 0, pct) + row('', chip('reset', '', 'Reset all adjustments')); }
  else if (tab === 'crop') h = row('', [['0', 'Free'], ['1', '1:1'], ['0.8', '4:5'], ['0.75', '3:4'], ['0.5625', '9:16'], ['1.7778', '16:9'], ['1.5', '3:2']].map(r => chip('ratio', r[0], r[1], crop.r == r[0])).join('')) + row('', chip('turn', '', 'Rotate 90°') + chip('mirror', '', 'Flip')) + row('', chip('docrop', '', 'Apply crop'));
  else h = doc.layers.length ? `<div class="lay">${doc.layers.map((l, i) => `<div class="${l.on ? '' : 'off'}"><button class="nm" data-a="open" data-v="${l.id}">${esc(l.type === 'light' ? 'Light: ' + ['rays', 'beam', 'glow'][l.mode] : NICE(FX[l.fx].cat) + ': ' + FX[l.fx].name.toLowerCase())}</button><button class="i" data-a="raise" data-v="${l.id}" aria-label="Move up" ${i === doc.layers.length - 1 ? 'disabled' : ''}>${ic('up')}</button><button class="i" data-a="eye" data-v="${l.id}" aria-label="${l.on ? 'Hide' : 'Show'}">${ic(l.on ? 'eye' : 'hid')}</button><button class="i" data-a="delete" data-v="${l.id}" aria-label="Remove">${ic('bin')}</button></div>`).reverse().join('')}</div>` : `<div class="mt">Effects and lights you add will be listed here</div>`;
  const p = $('panel'), pos = {}; if (p.contains(document.activeElement) && document.activeElement.type === "range") document.activeElement.blur(); p.querySelectorAll('[data-k]').forEach(r => pos[r.dataset.k] = r.scrollLeft);
  const same = p.dataset.t === tab + cat + (tool.fx || ''); p.dataset.t = tab + cat + (tool.fx || ''); p.innerHTML = h;
  p.querySelectorAll('[data-k]').forEach(r => { if (same || r.dataset.k !== 'ths') r.scrollLeft = pos[r.dataset.k] || 0; });
  $('tabs').innerHTML = TABS.map(t => `<button data-tab="${t[0]}" aria-selected="${tab === t[0]}">${ic(t[0])}${t[1]}</button>`).join('');
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length;
}

let looks = new Map();
function lookThumb(k, a) { // a light 2D stand-in for the look, for the little picture only
  if (looks.has(k)) return looks.get(k);
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 120; const g = n => a[n] || 0;
  x.filter = `brightness(${1 + g('exposure') * .9 + g('shadows') * .2}) contrast(${1 + g('contrast') * .7 - g('fade') * .3}) saturate(${1 + g('saturation')})`; x.drawImage(tiny, 0, 0, 120, 120); x.filter = 'none';
  if (g('warmth')) { x.globalCompositeOperation = 'soft-light'; x.globalAlpha = Math.abs(g('warmth')) * .8; x.fillStyle = g('warmth') > 0 ? '#ff9a30' : '#2f7bff'; x.fillRect(0, 0, 120, 120); }
  const u = c.toDataURL('image/jpeg', .8); looks.set(k, u); return u;
}
let tiny;
function makeThumb() { const s = Math.min(photo.width, photo.height); tiny = document.createElement('canvas'); tiny.width = tiny.height = 160; tiny.getContext('2d').drawImage(photo, (photo.width - s) / 2, (photo.height - s) / 2, s, s, 0, 0, 160, 160); thumb = tiny.toDataURL('image/jpeg', .8); looks.clear(); }

// ---------- actions ----------
const newFx = id => ({ id: uid++, type: 'fx', fx: id, on: true, opacity: .85, x: 0, y: 0, scale: 1, angle: 0, fh: false, fv: false, hue: 0, sat: 1, bright: 1, blur: 0, blend: FX[id].blend, mask: null });
const newLight = k => ({ id: uid++, type: 'light', on: true, opacity: 1, mask: null, ...LIGHTS[k] });
function add(l) { if (doc.layers.length >= 8) { undo.pop(); note('You can use up to 8 layers. Remove one to add more.'); return false; } doc.layers.push(l); sel = l.id; return true; }
const ACT = {
  cat: v => { cat = v; },
  pick: v => {
    const y = layer();
    if (y?.type === 'fx' && y.fx === v) { tool.fx = 'opacity'; return; }
    push(); if (y?.type === 'fx') Object.assign(y, { fx: v, blend: FX[v].blend }); else if (add(newFx(v))) note('Drag the photo to move the effect. Pinch to zoom.');
  },
  another: () => { sel = null; note('Tap an effect to add it on top'); },
  tool: v => { tool[tab === 'effects' ? 'fx' : tab === 'light' ? 'light' : 'adj'] = v; if (v === 'erase') note('Brush over the parts you want to clear'); },
  blend: v => { push(); layer().blend = v; }, fh: () => { push(); layer().fh = !layer().fh; }, fv: () => { push(); layer().fv = !layer().fv; },
  light: v => { push(); const y = layer(); if (y?.type === 'light') Object.assign(y, LIGHTS[v]); else if (add(newLight(v))) note('Drag the orange dot to move the light'); },
  newlight: () => { sel = null; },
  mode: v => { push(); layer().mode = +v; }, col: v => { push(); layer().col = v; },
  look: v => { push(); doc.adj = { ...ZERO, ...LOOKS[v] }; doc.look = v; }, reset: () => { push(); doc.adj = { ...ZERO }; doc.look = 'Original'; },
  open: v => { sel = +v; tab = layer().type === 'light' ? 'light' : 'effects'; if (tab === 'effects') { cat = FX[layer().fx].cat; tool.fx = 'opacity'; } },
  eye: v => { push(); const y = doc.layers.find(y => y.id === +v); y.on = !y.on; },
  raise: v => { push(); const i = doc.layers.findIndex(y => y.id === +v); [doc.layers[i], doc.layers[i + 1]] = [doc.layers[i + 1], doc.layers[i]]; },
  delete: v => { push(); doc.layers = doc.layers.filter(y => y.id !== +v); if (sel === +v) { sel = null; tool.fx = tool.light = ''; } },
  brush: v => { brush.erase = v === 'erase'; }, clear: () => { push(); layer().mask = null; },
  ratio: v => setRatio(+v), turn: () => bake(true, false), mirror: () => bake(false, true),
  docrop: () => { if (crop.w > .999 && crop.h > .999) return note('Drag the corners first'); bake(false, false, crop); },
};
function setRatio(r) { const a = photo.width / photo.height; let w = 1, h = 1; if (r) { if (r > a) h = a / r; else w = r / a; } crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h, r }; }

// Crop, rotate and flip make a new source photo. Masks and lights follow it.
function bake(turn, mirror, c = { x: 0, y: 0, w: 1, h: 1 }) {
  push();
  const map = (img, W, H) => { const o = document.createElement('canvas'), w = Math.max(1, Math.round(W * c.w)), h = Math.max(1, Math.round(H * c.h)); o.width = turn ? h : w; o.height = turn ? w : h; const x = o.getContext('2d'); if (turn) { x.translate(h, 0); x.rotate(Math.PI / 2); } if (mirror) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(img, -W * c.x, -H * c.y, W, H); return o; };
  const pt = (u, v) => { u = (u - c.x) / c.w; v = (v - c.y) / c.h; if (mirror) u = 1 - u; return turn ? [1 - v, u] : [u, v]; };
  const was = photo.width / photo.height; photo = map(photo, photo.width, photo.height);
  const cover = r => Math.max(1, r / .75), grow = cover(was) / cover(photo.width / photo.height) / c.h / (turn ? was * c.w / c.h : 1);
  for (const y of doc.layers) {
    if (y.mask) y.mask = { c: map(y.mask.c, y.mask.c.width, y.mask.c.height), v: 0 };
    if (y.type === 'light') { [y.lx, y.ly] = pt(y.lx, y.ly); [y.ax, y.ay] = pt(y.ax, y.ay); }
    else { y.scale *= grow; y.x = (.5 + y.x - c.x) / c.w - .5; y.y = (.5 + y.y - c.y) / c.h - .5; if (mirror) { y.fh = !y.fh; y.x = -y.x; y.angle = -y.angle; } if (turn) { [y.x, y.y] = [-y.y, y.x]; y.angle += Math.PI / 2; if (y.angle > Math.PI) y.angle -= 2 * Math.PI; } }
  }
  eng.setPhoto(photo); makeThumb(); fit(); setRatio(0);
}

$('panel').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; ACT[b.dataset.a](b.dataset.v); panel(); draw(); });
let sliding = false;
$('panel').addEventListener('input', e => {
  const i = e.target, { a, v } = i.dataset;
  if (a === 'bsize') { brush.size = +i.value; ring(el.getBoundingClientRect().left + el.clientWidth / 2, el.getBoundingClientRect().top + el.clientHeight / 2); clearTimeout(ring.t); ring.t = setTimeout(() => $('ring').hidden = true, 700); }
  else {
    if (!sliding) { push(); sliding = true; }
    if (a === 'col') layer().col = i.value; else if (a === 'adj') { doc.adj[v] = Math.abs(i.value) < .02 ? 0 : +i.value; doc.look = '-'; } else layer()[v] = +i.value;
    draw();
  }
  if (i.type === 'range') { const s = a === 'fx' && FSL.find(s => s[0] === v); i.previousElementSibling.textContent = (s ? s[5] : pct)(+i.value); i.style.setProperty('--p', 100 * (i.value - i.min) / (i.max - i.min) + '%'); }
});
$('panel').addEventListener('change', e => { sliding = false; if (e.target.type === 'color') panel(); $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; });
$('tabs').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.tab; if (t) go(t); });
function go(t) {
  tab = t; tool.fx = tool.light = '';
  const want = { effects: 'fx', light: 'light' }[t]; if (want && layer()?.type !== want) sel = doc.layers.filter(y => y.type === want).pop()?.id ?? null;
  if (t === 'crop') { fit(); setRatio(0); } panel(); draw();
}

// ---------- touch: one finger moves the effect or paints, two fingers zoom ----------
const pts = new Map(); let g = null;
const masking = () => layer() && ((tab === 'effects' && tool.fx === 'erase') || (tab === 'light' && tool.light === 'erase'));
function ring(x, y) { const b = el.getBoundingClientRect(), d = brush.size * Math.min(el.clientWidth, el.clientHeight); $('ring').hidden = false; Object.assign($('ring').style, { left: x - b.left + 'px', top: y - b.top + 'px', width: d + 'px', height: d + 'px' }); }
function stroke(a, b) {
  const y = layer(), f = frame(), m = y.mask, r = brush.size * Math.min(f.w, f.h) / 2 / f.k * m.c.width / photo.width, x = m.c.getContext('2d');
  const p = [a[0] * m.c.width, a[1] * m.c.height], q = [b[0] * m.c.width, b[1] * m.c.height], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (r * .22)));
  const c = brush.erase ? '0,0,0' : '255,255,255';
  for (let i = 1; i <= n; i++) { const u = p[0] + (q[0] - p[0]) * i / n, v = p[1] + (q[1] - p[1]) * i / n, s = x.createRadialGradient(u, v, r * .15, u, v, r); s.addColorStop(0, `rgba(${c},.34)`); s.addColorStop(1, `rgba(${c},0)`); x.fillStyle = s; x.fillRect(u - r, v - r, r * 2, r * 2); }
  m.v++;
}
el.addEventListener('pointerdown', e => {
  if (e.target.closest('.dot,#crop')) return; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); const uv = toUv(e.clientX, e.clientY), y = layer();
  if (pts.size === 2) { if (g?.pushed) { const s = undo.pop(); doc = s.doc; sel = s.sel; } g = { kind: 'zoom' }; $('ring').hidden = true; panelSoon(); return; }
  if (pts.size > 2) return;
  g = { last: uv, start: [e.clientX, e.clientY], kind: masking() ? 'mask' : tab === 'effects' && y?.type === 'fx' ? 'move' : 'pan' };
  if (g.kind === 'mask') {
    push(); g.pushed = true; const k = Math.min(1, 1400 / Math.max(photo.width, photo.height)), c = document.createElement('canvas'); c.width = Math.round(photo.width * k); c.height = Math.round(photo.height * k);
    const x = c.getContext('2d'); if (y.mask) x.drawImage(y.mask.c, 0, 0, c.width, c.height); else { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    y.mask = { c, v: 0 }; ring(e.clientX, e.clientY); stroke(uv, uv); draw();
  }
});
const panelSoon = () => requestAnimationFrame(() => { panel(); draw(); });
el.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId) || !g) return; const before = [...pts.values()].map(p => [...p]); pts.set(e.pointerId, [e.clientX, e.clientY]); const now = [...pts.values()], y = layer();
  if (g.kind === 'zoom') {
    if (now.length < 2) return; const mid = p => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], len = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, a = toUv(...mid(before));
    view.z = Math.min(12, Math.max(1, view.z * len(now) / len(before))); const b = toUv(...mid(now)); view.x += a[0] - b[0]; view.y += a[1] - b[1]; draw(); return;
  }
  if (now.length > 1) return; const uv = toUv(e.clientX, e.clientY);
  if (g.kind === 'mask') { ring(e.clientX, e.clientY); stroke(g.last, uv); g.last = uv; draw(); return; }
  if (!g.moved && Math.hypot(e.clientX - g.start[0], e.clientY - g.start[1]) < 6) return;
  if (g.kind === 'move') { if (!g.moved) { push(); g.pushed = true; g.last = uv; } y.x += uv[0] - g.last[0]; y.y += uv[1] - g.last[1]; g.last = uv; }
  else { view.x += g.last[0] - uv[0]; view.y += g.last[1] - uv[1]; hold(); g.last = toUv(e.clientX, e.clientY); }
  g.moved = true; draw();
});
let tapAt = 0;
const lift = e => { if (!pts.delete(e.pointerId)) return; $('ring').hidden = true; if (pts.size) return; if (g && !g.moved && g.kind !== 'mask' && g.kind !== 'zoom') { const t = performance.now(); if (t - tapAt < 320) { fit(); draw(); } tapAt = t; } if (g?.pushed) { $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; } g = null; };
el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
el.addEventListener('wheel', e => { e.preventDefault(); const a = toUv(e.clientX, e.clientY); view.z = Math.min(12, Math.max(1, view.z * Math.exp(-e.deltaY * .002))); const b = toUv(e.clientX, e.clientY); view.x += a[0] - b[0]; view.y += a[1] - b[1]; draw(); }, { passive: false });

for (const [i, a, b] of [['src', 'lx', 'ly'], ['aim', 'ax', 'ay']]) {
  let off = null; const n = $(i), lim = v => Math.min(1.25, Math.max(-.25, v));
  n.addEventListener('pointerdown', e => { n.setPointerCapture(e.pointerId); push(); const r = n.getBoundingClientRect(); off = [e.clientX - r.left - 26, e.clientY - r.top - 26]; });
  n.addEventListener('pointermove', e => { if (!off) return; const [u, v] = toUv(e.clientX - off[0], e.clientY - off[1]), y = layer(); y[a] = lim(u); y[b] = lim(v); draw(); });
  for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, () => { off = null; $('undo').disabled = !undo.length; });
  n.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); push(); const y = layer(); y[a] = lim(y[a] + d[0] * .02); y[b] = lim(y[b] + d[1] * .02); draw(); } });
}
{
  let c0 = null, h, p0; const n = $('crop');
  n.addEventListener('pointerdown', e => { n.setPointerCapture(e.pointerId); h = e.target.dataset.h || 'move'; c0 = { ...crop }; p0 = toUv(e.clientX, e.clientY); });
  n.addEventListener('pointermove', e => {
    if (!c0) return; const p = toUv(e.clientX, e.clientY), dx = p[0] - p0[0], dy = p[1] - p0[1], cl = (v, a, b) => Math.min(b, Math.max(a, v));
    if (h === 'move') { crop.x = cl(c0.x + dx, 0, 1 - c0.w); crop.y = cl(c0.y + dy, 0, 1 - c0.h); }
    else {
      const W = h[1] === 'w', N = h[0] === 'n', maxW = W ? c0.x + c0.w : 1 - c0.x, maxH = N ? c0.y + c0.h : 1 - c0.y, a = photo.width / photo.height;
      let w = cl(c0.w + (W ? -dx : dx), .08, maxW), t = cl(c0.h + (N ? -dy : dy), .08, maxH);
      if (crop.r) { t = w * a / crop.r; if (t > maxH) { t = maxH; w = t * crop.r / a; } }
      crop = { r: crop.r, w, h: t, x: W ? c0.x + c0.w - w : c0.x, y: N ? c0.y + c0.h - t : c0.y };
    }
    marks();
  });
  for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, () => c0 = null);
}

// ---------- top bar ----------
for (const i of ['close', 'undo', 'redo', 'cmp']) $(i).innerHTML = ic(i);
$('undo').onclick = () => step(undo, redo); $('redo').onclick = () => step(redo, undo);
const peek = v => () => { if (orig !== v && doc) { orig = v; note(v ? 'Original' : '', v ? 0 : 1); draw(); } };
$('cmp').addEventListener('pointerdown', peek(true)); for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup']) $('cmp').addEventListener(t, peek(false));
$('cmp').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') peek(true)(); }); $('cmp').addEventListener('contextmenu', e => e.preventDefault());
$('close').onclick = leave;
function home() { document.body.dataset.screen = 'home'; photo = doc = null; undo = []; redo = []; sel = null; dirty = false; }
function leave() { if (!dirty) return home(); dialog('<h2>Close this photo?</h2><p>Edits you haven’t saved will be lost.</p><button class="big" data-v="stay">Keep editing</button><button class="big ghost" data-v="go">Close without saving</button>', (b, d) => { d.close(); if (b.dataset.v === 'go') home(); }); }

$('save').onclick = () => {
  const L = Math.max(photo.width, photo.height), sizes = [[L, 'Full size'], [2048, 'Medium'], [1080, 'Small']].filter((s, i) => !i || s[0] < L); let size = L, type = 'jpeg', url;
  const dims = s => `${Math.round(photo.width * s / L)} × ${Math.round(photo.height * s / L)}`;
  const show = () => dialog(`<h2>Save photo</h2><fieldset><legend>Size</legend>${sizes.map(s => chip('size', s[0], `${s[1]}, ${dims(s[0])}`, s[0] === size)).join('')}</fieldset><fieldset><legend>Format</legend>${chip('type', 'jpeg', 'JPG', type === 'jpeg')}${chip('type', 'png', 'PNG, larger file', type === 'png')}</fieldset><button class="big" data-a="go">Save to gallery</button><button class="big ghost" data-a="no">Cancel</button>`, async (b, d) => {
    const { a, v } = b.dataset;
    if (a === 'size') { size = +v; return show(); } if (a === 'type') { type = v; return show(); } if (a === 'no') return d.close();
    if (a !== 'go') return;
    d.dataset.busy = 1; d.innerHTML = '<h2>Saving…</h2><progress max="1" value="0"></progress>'; d.onclick = null;
    try {
      const out = await eng.render(doc, Math.round(photo.width * size / L), Math.round(photo.height * size / L), p => { const g = d.querySelector('progress'); if (g) g.value = p * .9; });
      const blob = await new Promise((r, x) => out.toBlob(b => b ? r(b) : x(new Error('memory')), 'image/' + type, .95));
      const ref = await device.save(blob, `Beamly_${stamp()}.${type === 'png' ? 'png' : 'jpg'}`, blob.type); dirty = false; url = URL.createObjectURL(blob); delete d.dataset.busy;
      dialog(`<h2>Saved</h2><img src="${url}" alt="Your finished photo"><p>${device.native ? 'It’s in your gallery, in the Beamly album.' : 'It’s in your downloads.'}</p>${device.canShare(ref) ? '<button class="big" data-v="share">Share</button>' : ''}<button class="big ghost" data-v="ok">Done</button>`, (b, d) => { if (b.dataset.v === 'share') device.share(ref, blob); else { d.close(); URL.revokeObjectURL(url); } });
    } catch (x) { console.error(x); delete d.dataset.busy; dialog(`<h2>Couldn’t save</h2><p>${x.message === 'storage' ? 'Your phone may be out of storage. Free up some space and try again.' : 'Your phone ran out of memory. Close other apps, or choose a smaller size.'}</p><button class="big" data-v="ok">OK</button>`, (b, d) => d.close()); }
    draw();
  });
  show();
};
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };

// ---------- opening photos ----------
async function open(blob) {
  try {
    const img = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, eng.max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); img.close(); start(c);
  } catch (x) { console.error(x); dialog('<h2>Couldn’t open that photo</h2><p>Try a JPG, PNG or WebP picture.</p><button class="big" data-v="ok">OK</button>', (b, d) => d.close()); }
}
function start(c) {
  photo = c; doc = { adj: { ...ZERO }, look: 'Original', layers: [] }; undo = []; redo = []; sel = null; dirty = false; tab = 'effects'; tool = {}; fit();
  eng.setPhoto(c); makeThumb(); document.body.dataset.screen = 'edit'; panel(); draw();
}
$('open').onclick = () => $('file').click(); $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) open(f); };
$('sample').onclick = () => start(samplePhoto());
$('about').onclick = () => dialog('<h2>About Beamly</h2><p>Beamly works entirely on your phone. It has no internet access, no ads and no accounts, and it never collects or uploads your photos.</p><p>It opens only the photos you choose. Saved copies go to the Beamly album in your gallery, without location details.</p><p>Every effect in Beamly was made for this app. The fonts are Unbounded and Figtree, used under the SIL Open Font License.</p><button class="big" data-v="ok">Close</button>', (b, d) => d.close());

// Android calls these.
window.beamlyBack = () => {
  const d = $('dlg'); if (d.open) { if (!d.dataset.busy) d.close(); return true; }
  if (document.body.dataset.screen !== 'edit') return false;
  if (tool.fx || tool.light === 'erase') { tool.fx = tool.light = ''; panel(); draw(); return true; } leave(); return true;
};
window.beamlyIncoming = async () => { if (photo && dirty) return note('Save or close this photo first, then share again', 4000); const b = await device.incoming(); if (b) { if ($('dlg').open) $('dlg').close(); open(b); } };

new ResizeObserver(draw).observe(el);
try { eng = new Engine($('gl'), bad => { if (bad) note('That effect couldn’t be loaded'); draw(); }); window.beamlyIncoming(); }
catch (x) { console.error(x); $('open').disabled = $('sample').disabled = true; dialog('<h2>Beamly can’t start</h2><p>Update “Android System WebView” and Chrome in the Play Store, then open Beamly again.</p><button class="big" data-v="ok">OK</button>', (b, d) => d.close()); }
