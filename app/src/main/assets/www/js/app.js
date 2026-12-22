import { Engine } from './engine.js';
import { EFFECTS } from './effects.js';
import { samplePhoto } from './sample.js';
import { ICONS } from './icons.js';
import * as device from './device.js';

const $ = i => document.getElementById(i), el = $('stage');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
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
let view = { z: 1, x: .5, y: .5 }, brush = { size: .12, erase: true }, crop = null, queued = false;
const layer = () => doc.layers.find(y => y.id === sel);

// ---------- messages and dialogs ----------
function note(t, ms = 2600) { $('note').textContent = t; clearTimeout(note.t); if (ms) note.t = setTimeout(() => $('note').textContent = '', ms); }
function dialog(html, done) { const d = $('dlg'); d.innerHTML = html; d.onclick = e => { const b = e.target.closest('button'); if (b) done(b, d); }; d.oncancel = e => { if (d.dataset.busy) e.preventDefault(); }; if (!d.open) d.showModal(); }

// ---------- history: photos and masks are shared, never copied ----------
const snap = () => ({ photo, doc: { adj: { ...doc.adj }, look: doc.look, layers: doc.layers.map(y => ({ ...y })) }, sel });
function push() { undo.push(snap()); if (undo.length > 40) undo.shift(); redo = []; dirty = true; }
function step(from, to) { if (!from.length) return; to.push(snap()); const s = from.pop(), p = photo; ({ doc, sel } = s); photo = s.photo; if (photo !== p) { eng.setPhoto(photo); makeThumb(); fit(); } if (!layer()) sel = null; panel(); draw(); }

// ---------- drawing ----------
// The canvas fills the screen. The photo is fitted into the space the glass leaves free.
function frame() {
  const w = el.clientWidth, h = el.clientHeight, m = tab === 'crop' ? 22 : 0, p = $('panel').getBoundingClientRect(), t = $('close').getBoundingClientRect().bottom + 10, side = p.left > w * .4;
  const L = m, R = side ? w - p.left + 12 + m : m, B = side ? 12 + m : h - p.top + 10 + m, T = t + m, aw = w - L - R, ah = h - T - B, k = Math.min(aw / photo.width, ah / photo.height) * view.z;
  return { w, h, k, rw: w / (photo.width * k), rh: h / (photo.height * k), aw: aw / (photo.width * k), ah: ah / (photo.height * k), cx: (L + aw / 2) / w, cy: (T + ah / 2) / h };
}
const toUv = (cx, cy) => { const f = frame(); return [view.x + (cx / f.w - f.cx) * f.rw, view.y + (cy / f.h - f.cy) * f.rh]; };
const toPx = (u, v) => { const f = frame(); return [((u - view.x) / f.rw + f.cx) * f.w, ((v - view.y) / f.rh + f.cy) * f.h]; };
function fit() { view = { z: 1, x: .5, y: .5 }; }
function hold() { const f = frame(), lim = (v, r) => r >= 1 ? .5 : Math.min(1 - r / 2, Math.max(r / 2, v)); view.x = lim(view.x, f.aw); view.y = lim(view.y, f.ah); }
function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } }
function paint() {
  if (!photo || document.body.dataset.screen !== 'edit') return;
  hold(); const f = frame(); if (!f.w || !f.h) return;
  const q = Math.min(devicePixelRatio || 1, 2.5, 1800 / Math.max(f.w, f.h)), region = [view.x - f.rw * f.cx, view.y - f.rh * f.cy, f.rw, f.rh];
  const glass = [...document.querySelectorAll('#edit .lens')].map(n => { const r = n.getBoundingClientRect(); return [r.left * q, r.top * q, r.width * q, r.height * q]; });
  eng.draw(orig ? { adj: ZERO, layers: [] } : doc, region, Math.round(f.w * q), Math.round(f.h * q), f.k * q * Math.max(photo.width, photo.height) > 2600, glass, q);
  marks();
}
// The turn handle sits below the source, or above it when the source is low in the photo.
const ARM = .2, reach = y => ARM * Math.min(photo.width, photo.height) * y.scale ** .6, low = y => FX[y.fx].at[1] > .7 ? -1 : 1;
function hands(y) {
  if (y.type === 'light') return [[y.lx, y.ly], [y.ax, y.ay]];
  const d = reach(y) * low(y); return [[y.x, y.y], [y.x - Math.sin(y.angle) * d / photo.width, y.y + Math.cos(y.angle) * d / photo.height]];
}
function marks() {
  const y = layer(), on = y?.on && !orig && !masking() && ((tab === 'light' && y.type === 'light') || (tab === 'effects' && y.type === 'fx')), h = on && hands(y);
  ['src', 'aim'].forEach((i, k) => {
    const n = $(i); n.hidden = !on || (k && y.mode === 2); if (!on) return; if (k) n.classList.toggle('turn', y.type === 'fx');
    const [px, py] = toPx(...h[k]), f = frame(), T = f.cy * f.h - f.ah / 2 * photo.height * f.k, B = f.cy * f.h + f.ah / 2 * photo.height * f.k; // never hidden behind the glass
    n.style.left = Math.min(f.w - 16, Math.max(16, px)) + 'px'; n.style.top = Math.min(B - 14, Math.max(T + 14, py)) + 'px';
  });
  $('crop').hidden = tab !== 'crop';
  if (tab === 'crop' && crop) { const [x, t] = toPx(crop.x, crop.y), [r, b] = toPx(crop.x + crop.w, crop.y + crop.h); Object.assign($('crop').style, { left: x + 'px', top: t + 'px', width: r - x + 'px', height: b - t + 'px' }); }
}

// ---------- panels ----------
// Tools with a well-known picture show an icon. Everything else shows its name.
const CLEAR = new Set(['back', 'plus', 'bin', 'done', 'reset', 'erase', 'angle', 'fh', 'fv', 'turn', 'eye', 'hid', 'up', 'edit', 'sun_rays', 'rain', 'snow', 'lightning', 'water_drops', 'stars', 'falling', 'embers', 'effects', 'light']);
const btn = (a, v, icon, label, on, x = '') => `<button class="t ${x} ${CLEAR.has(icon) ? '' : 'named'}" data-a="${a}" data-v="${esc(v)}" aria-label="${esc(label)}" aria-pressed="${!!on}">${CLEAR.has(icon) ? ic(icon) : ''}<span>${esc(label)}</span></button>`;
const slider = (a, v, label, min, max, val, zero, show) => `<label class="sl"><input type="range" aria-label="${label}" data-a="${a}" data-v="${v}" min="${min}" max="${max}" step="any" value="${val}" style="--p:${100 * (val - min) / (max - min)}%;--z:${100 * (zero - min) / (max - min)}%"><output>${show(val)}</output></label>`;
const gap = '<i class="gap"></i>', row = (k, x) => `<div class="row" data-k="${k}">${x}</div>`;
const eraser = () => row('er', btn('tool', '', 'done', 'Done') + gap + btn('brush', 'erase', 'erase', 'Erase', brush.erase) + btn('brush', 'back', 'restore', 'Bring back', !brush.erase) + btn('clear', '', 'reset', 'Reset mask')) + slider('bsize', '', 'Brush size', .02, .4, brush.size, .02, pct);
const PIC = { 'Sun rays': 'rays', Spotlight: 'beam', 'Window beam': 'window', Moonlight: 'moon', 'Neon stage': 'neon', 'Soft glow': 'glow' };
const presets = () => Object.keys(LIGHTS).map(k => btn('light', k, PIC[k], k)).join('');
const RATIOS = [['free', 'Free'], ['orig', 'Original'], ['1:1'], ['4:5'], ['3:4'], ['2:3'], ['9:16'], ['5:4'], ['4:3'], ['3:2'], ['16:9']];

function panel() {
  const y = layer(); let h = '';
  if (tab === 'effects') {
    if (y?.type === 'fx' && tool.fx) {
      const t = tool.fx;
      if (t === 'erase') h = eraser();
      else {
        h = row('fx', btn('tool', '', 'back', 'Back to effects') + gap + FSL.map(s => btn('tool', s[0], s[0], s[1], t === s[0])).join('') + btn('tool', 'blend', 'blend', 'Blend', t === 'blend') + btn('tool', 'erase', 'erase', 'Eraser') + btn('fh', '', 'fh', 'Flip') + btn('fv', '', 'fv', 'Flip upside down') + gap + btn('delete', y.id, 'bin', 'Remove', 0, 'hot'));
        const s = FSL.find(s => s[0] === t); h += s ? slider('fx', t, s[1], s[2], s[3], y[t], s[4], s[5]) : row('bl', BLENDS.map(b => btn('blend', b[0], b[0], b[1], y.blend === b[0])).join(''));
      }
    } else h = row('cats', (y?.type === 'fx' ? btn('another', '', 'plus', 'Add another effect', 0, 'hot') + gap : '') + CATS.map(c => btn('cat', c, c, NICE(c), c === cat)).join('')) +
      row('ths', EFFECTS.filter(e => e.cat === cat).map(e => `<button class="th" data-a="pick" data-v="${e.id}" aria-label="${esc(e.name)}" aria-pressed="${y?.fx === e.id}" style="background-image:url(${thumb})"><img src="th/${e.id}.webp" alt="" style="mix-blend-mode:${e.blend}">${y?.fx === e.id ? '<div class="veil"></div>' + ic('edit') : ''}</button>`).join(''));
  } else if (tab === 'light') {
    if (y?.type !== 'light') h = row('lp0', presets());
    else if (tool.light === 'erase') h = eraser();
    else {
      const t = tool.light || 'volume', s = LSL.find(s => s[0] === t);
      h = row('lt', btn('tool', 'presets', 'presets', 'Presets', t === 'presets') + btn('tool', 'mode', 'mode', 'Type', t === 'mode') + btn('tool', 'col', 'col', 'Colour', t === 'col') + gap + LSL.map(s => btn('tool', s[0], s[0], s[1], t === s[0])).join('') + btn('tool', 'erase', 'erase', 'Eraser') + gap + btn('newlight', '', 'plus', 'Add another light', 0, 'hot') + btn('delete', y.id, 'bin', 'Remove', 0, 'hot'));
      h += s ? slider('light', t, s[1], 0, 1, y[t], 0, pct) : row('l2', t === 'presets' ? presets() : t === 'mode' ? [['rays', 'Rays'], ['beam', 'Beam'], ['glow', 'Glow']].map((m, i) => btn('mode', i, m[0], m[1], y.mode === i)).join('') :
        LCOL.map(c => `<button class="sw" data-a="col" data-v="${c}" style="--c:${c}" aria-label="Light colour" aria-pressed="${y.col === c}"></button>`).join('') + `<input type="color" data-a="col" value="${y.col}" aria-label="Any light colour">`);
    }
  } else if (tab === 'looks') h = row('looks', Object.entries(LOOKS).map(([k, a]) => `<button class="th" data-a="look" data-v="${k}" aria-label="${k}" aria-pressed="${doc.look === k}"><img src="${lookThumb(k, a)}" alt=""></button>`).join(''));
  else if (tab === 'adjust') { const t = tool.adj || 'exposure', a = ADJ.find(a => a[0] === t); h = row('adj', ADJ.map(a => btn('tool', a[0], a[0] === 'shadows' ? 'shadow' : a[0], a[1], a[0] === t, doc.adj[a[0]] ? 'on' : '')).join('') + gap + btn('reset', '', 'reset', 'Reset all adjustments', 0, 'hot')) + slider('adj', t, a[1], a[2], 1, doc.adj[t], 0, pct); }
  else if (tab === 'crop') h = row('ra', RATIOS.map(r => `<button class="t named" data-a="ratio" data-v="${r[0]}" aria-label="${r[1] || r[0]}" aria-pressed="${crop.k === r[0]}"><span>${r[1] || r[0]}</span></button>`).join('')) + row('cr', btn('turn', '', 'turn', 'Rotate 90 degrees') + btn('mirror', '', 'fh', 'Flip') + gap + btn('docrop', '', 'done', 'Apply crop', 0, 'hot'));
  else {
    const i = doc.layers.indexOf(y);
    h = row('lay', doc.layers.map(l => `<button class="th ${l.on ? '' : 'off'}" data-a="choose" data-v="${l.id}" aria-label="${esc(l.type === 'light' ? 'Light' : FX[l.fx].name)}" aria-pressed="${l.id === sel}" style="background-image:url(${thumb})">${l.type === 'light' ? `<div class="veil" style="position:absolute;inset:0;background:${l.col}55"></div>` : `<img src="th/${l.fx}.webp" alt="" style="mix-blend-mode:${FX[l.fx].blend}">`}${ic(l.type === 'light' ? ['rays', 'beam', 'glow'][l.mode] : FX[l.fx].cat)}</button>`).reverse().join('')) +
      (y ? row('la', btn('open', y.id, 'edit', 'Edit') + btn('eye', y.id, y.on ? 'eye' : 'hid', y.on ? 'Hide' : 'Show') + (i < doc.layers.length - 1 ? btn('raise', y.id, 'up', 'Move up') : '') + gap + btn('delete', y.id, 'bin', 'Remove', 0, 'hot')) : '');
    if (!doc.layers.length) h = row('la', btn('goto', 'effects', 'effects', 'Add an effect') + btn('goto', 'light', 'light', 'Add a light'));
  }
  document.body.dataset.tab = tab;
  const p = $('panel'), pos = {}; if (document.activeElement?.type === 'range') document.activeElement.blur();
  p.querySelectorAll('[data-k]').forEach(r => pos[r.dataset.k] = r.scrollLeft);
  const same = p.dataset.t === tab + cat; p.dataset.t = tab + cat; p.innerHTML = h;
  p.querySelectorAll('[data-k]').forEach(r => { if (same || r.dataset.k !== 'ths') r.scrollLeft = pos[r.dataset.k] || 0; });
  // The chosen button grows to show its name, so keep it in view.
  p.querySelectorAll('.t[aria-pressed=true]').forEach(b => { const r = b.parentNode, x = b.offsetLeft - r.offsetLeft; if (x < r.scrollLeft + 14) r.scrollLeft = x - 40; else if (x + b.offsetWidth > r.scrollLeft + r.clientWidth - 14) r.scrollLeft = x + b.offsetWidth - r.clientWidth + 40; });
  $('tabs').innerHTML = TABS.map(t => `<button class="t" data-tab="${t[0]}" aria-label="${t[1]}" aria-selected="${tab === t[0]}">${ic(t[0])}<span>${t[1]}</span></button>`).join('');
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
// Where an effect lands: its source goes to the same spot in any photo shape, and always in view.
function place(id) {
  const f = FX[id], a = photo.width / photo.height, c = Math.max(1, a / .75), v = x => Math.min(.95, Math.max(.05, x));
  return f.cat === 'light_leaks' ? { x: v(f.at[0]), y: v(f.at[1]) } : { x: v(.5 + (f.at[0] - .5) * .75 * c / a), y: v(.5 + (f.at[1] - .5) * c) };
}
const newFx = id => ({ id: uid++, type: 'fx', fx: id, on: true, opacity: .85, ...place(id), scale: 1, angle: 0, fh: false, fv: false, hue: 0, sat: 1, bright: 1, blur: 0, blend: FX[id].blend, mask: null });
const newLight = k => ({ id: uid++, type: 'light', on: true, opacity: 1, mask: null, ...LIGHTS[k] });
function add(l) { if (doc.layers.length >= 8) { undo.pop(); note('You can use up to 8 layers. Remove one to add more.'); return false; } doc.layers.push(l); sel = l.id; return true; }
const ACT = {
  cat: v => { cat = v; },
  pick: v => {
    const y = layer(); note(FX[v].name, 1400);
    if (y?.type === 'fx' && y.fx === v) { tool.fx = 'opacity'; return; }
    push(); if (y?.type === 'fx') Object.assign(y, { fx: v, blend: FX[v].blend }, FX[y.fx].cat === FX[v].cat ? {} : { ...place(v), scale: 1, angle: 0 }) /* same kind: keep it where it was put */; else if (add(newFx(v))) note(FX[v].name + ' added. Drag it, or pull the ring to turn and resize.');
  },
  another: () => { sel = null; note('Tap an effect to add it on top'); },
  tool: v => { tool[tab === 'effects' ? 'fx' : tab === 'light' ? 'light' : 'adj'] = v; if (v === 'erase') note('Brush over the parts you want to clear'); },
  blend: v => { push(); layer().blend = v; }, fh: () => { push(); layer().fh = !layer().fh; }, fv: () => { push(); layer().fv = !layer().fv; },
  light: v => { push(); const y = layer(); if (y?.type === 'light') Object.assign(y, LIGHTS[v]); else if (add(newLight(v))) note('Drag the bright dot to move the light'); },
  newlight: () => { sel = null; },
  mode: v => { push(); layer().mode = +v; }, col: v => { push(); layer().col = v; },
  look: v => { push(); doc.adj = { ...ZERO, ...LOOKS[v] }; doc.look = v; note(v, 1400); }, reset: () => { push(); doc.adj = { ...ZERO }; doc.look = 'Original'; },
  choose: v => { if (sel === +v) return ACT.open(v); sel = +v; }, goto: v => go(v),
  open: v => { sel = +v; tab = layer().type === 'light' ? 'light' : 'effects'; if (tab === 'effects') { cat = FX[layer().fx].cat; tool.fx = 'opacity'; } else tool.light = ''; },
  eye: v => { push(); const y = doc.layers.find(y => y.id === +v); y.on = !y.on; },
  raise: v => { push(); const i = doc.layers.findIndex(y => y.id === +v); [doc.layers[i], doc.layers[i + 1]] = [doc.layers[i + 1], doc.layers[i]]; },
  delete: v => { push(); doc.layers = doc.layers.filter(y => y.id !== +v); if (sel === +v) { sel = null; tool.fx = tool.light = ''; } },
  brush: v => { brush.erase = v === 'erase'; }, clear: () => { push(); layer().mask = null; },
  ratio: v => setRatio(v), turn: () => bake(true, false), mirror: () => bake(false, true),
  docrop: () => { if (crop.w > .999 && crop.h > .999) return note('Drag the corners first'); bake(false, false, crop); },
};
function setRatio(k = 'free') { const a = photo.width / photo.height, n = k.split(':'), r = k === 'free' ? 0 : k === 'orig' ? a : n[0] / n[1]; let w = 1, h = 1; if (r) { if (r > a) h = a / r; else w = r / a; } crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h, r, k }; }

// Crop, rotate and flip make a new source photo. Masks and lights follow it.
function bake(turn, mirror, c = { x: 0, y: 0, w: 1, h: 1 }) {
  push();
  const map = (img, W, H) => { const w = Math.max(1, Math.round(W * c.w)), h = Math.max(1, Math.round(H * c.h)), o = canvas(turn ? h : w, turn ? w : h); const x = o.getContext('2d'); if (turn) { x.translate(h, 0); x.rotate(Math.PI / 2); } if (mirror) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(img, -W * c.x, -H * c.y, W, H); return o; };
  const pt = (u, v) => { u = (u - c.x) / c.w; v = (v - c.y) / c.h; if (mirror) u = 1 - u; return turn ? [1 - v, u] : [u, v]; };
  const was = photo.width / photo.height; photo = map(photo, photo.width, photo.height);
  const cover = r => Math.max(1, r / .75), grow = cover(was) / cover(photo.width / photo.height) / c.h / (turn ? was * c.w / c.h : 1);
  for (const y of doc.layers) {
    if (y.mask) y.mask = { c: map(y.mask.c, y.mask.c.width, y.mask.c.height), v: 0 };
    if (y.type === 'light') { [y.lx, y.ly] = pt(y.lx, y.ly); [y.ax, y.ay] = pt(y.ax, y.ay); }
else { y.scale *= grow; [y.x, y.y] = pt(y.x, y.y); if (mirror) { y.fh = !y.fh; y.angle = -y.angle; } if (turn) { y.angle += Math.PI / 2; if (y.angle > Math.PI) y.angle -= 2 * Math.PI; } }
  }
  eng.setPhoto(photo); makeThumb(); fit(); setRatio();
}

$('panel').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; ACT[b.dataset.a](b.dataset.v); panel(); draw(); });
let sliding = false;
$('panel').addEventListener('input', e => {
  const i = e.target, { a, v } = i.dataset;
  if (a === 'bsize') { brush.size = +i.value; { const f = frame(); ring(f.cx * f.w, f.cy * f.h); }; clearTimeout(ring.t); ring.t = setTimeout(() => $('ring').hidden = true, 700); }
  else {
    if (!sliding) { push(); sliding = true; }
    if (a === 'col') layer().col = i.value; else if (a === 'adj') { doc.adj[v] = Math.abs(i.value) < .02 ? 0 : +i.value; doc.look = '-'; } else layer()[v] = +i.value;
    draw();
  }
  if (i.type === 'range') { const s = a === 'fx' && FSL.find(s => s[0] === v); i.nextElementSibling.textContent = (s ? s[5] : pct)(+i.value); i.style.setProperty('--p', 100 * (i.value - i.min) / (i.max - i.min) + '%'); }
});
$('panel').addEventListener('change', e => { sliding = false; if (e.target.type === 'color') panel(); $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; });
$('tabs').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.tab; if (t) go(t); });
function go(t) {
  tab = t; tool.fx = tool.light = '';
  const want = { effects: 'fx', light: 'light' }[t]; if (want && layer()?.type !== want) sel = doc.layers.filter(y => y.type === want).pop()?.id ?? null;
  if (t === 'crop') { fit(); setRatio(); } panel(); draw();
}

// ---------- touch: one finger moves the effect or paints, two fingers zoom ----------
const pts = new Map(); let g = null;
const masking = () => layer() && ((tab === 'effects' && tool.fx === 'erase') || (tab === 'light' && tool.light === 'erase'));
function ring(x, y) { const f = frame(), b = el.getBoundingClientRect(), d = brush.size * Math.min(f.aw * photo.width, f.ah * photo.height) * f.k; $('ring').hidden = false; Object.assign($('ring').style, { left: x - b.left + 'px', top: y - b.top + 'px', width: d + 'px', height: d + 'px' }); }
function stroke(a, b) {
  const y = layer(), f = frame(), m = y.mask, r = brush.size * Math.min(f.aw * photo.width, f.ah * photo.height) / 2 * m.c.width / photo.width, x = m.c.getContext('2d');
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
    push(); g.pushed = true; const k = Math.min(1, 1400 / Math.max(photo.width, photo.height)), c = canvas(Math.round(photo.width * k), Math.round(photo.height * k));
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
  if (g.kind === 'move') { if (!g.moved) { push(); g.pushed = true; g.last = uv; } moveSource(y, y.x + uv[0] - g.last[0], y.y + uv[1] - g.last[1]); g.last = uv; }
  else { view.x += g.last[0] - uv[0]; view.y += g.last[1] - uv[1]; hold(); g.last = toUv(e.clientX, e.clientY); }
  g.moved = true; draw();
});
let tapAt = 0;
const lift = e => { if (!pts.delete(e.pointerId)) return; $('ring').hidden = true; if (pts.size) return; if (g && !g.moved && g.kind !== 'mask' && g.kind !== 'zoom') { const t = performance.now(); if (t - tapAt < 320) { fit(); draw(); } tapAt = t; } if (g?.pushed) { $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; } g = null; };
el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
el.addEventListener('wheel', e => { e.preventDefault(); const a = toUv(e.clientX, e.clientY); view.z = Math.min(12, Math.max(1, view.z * Math.exp(-e.deltaY * .002))); const b = toUv(e.clientX, e.clientY); view.x += a[0] - b[0]; view.y += a[1] - b[1]; draw(); }, { passive: false });

// Moving the source carries the whole light or effect with it, so its direction and size never change.
const lim = v => Math.min(1.2, Math.max(-.2, v));
function moveSource(y, u, v) {
  if (y.type === 'light') { const a = lim(u), b = lim(v); y.ax += a - y.lx; y.ay += b - y.ly; y.lx = a; y.ly = b; } else { y.x = lim(u); y.y = lim(v); }
}
// The second handle only turns and resizes. The source stays exactly where it is.
function moveAim(y, u, v) {
  if (y.type === 'light') { y.ax = u; y.ay = v; return; }
  const dx = (u - y.x) * photo.width * low(y), dy = (v - y.y) * photo.height * low(y), d = Math.hypot(dx, dy); if (d < 4) return;
  let a = Math.atan2(-dx, dy); const q = Math.PI / 2, n = Math.round(a / q) * q; if (Math.abs(a - n) < .05) a = n; // settles on straight angles
  y.angle = a; y.scale = Math.min(4, Math.max(.3, (d / (ARM * Math.min(photo.width, photo.height))) ** (1 / .6)));
}
[['src', moveSource], ['aim', moveAim]].forEach(([i, move], k) => {
  let from = null; const n = $(i);
  n.addEventListener('pointerdown', e => { n.setPointerCapture(e.pointerId); push(); from = { p: toUv(e.clientX, e.clientY), h: hands(layer())[k] }; });
  n.addEventListener('pointermove', e => { if (!from) return; const [u, v] = toUv(e.clientX, e.clientY); move(layer(), from.h[0] + u - from.p[0], from.h[1] + v - from.p[1]); draw(); });
  for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, () => { if (from) { from = null; panel(); } });
  n.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); push(); const y = layer(), h = hands(y)[k]; move(y, h[0] + d[0] * .02, h[1] + d[1] * .02); draw(); } });
});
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
      crop = { r: crop.r, k: crop.k, w, h: t, x: W ? c0.x + c0.w - w : c0.x, y: N ? c0.y + c0.h - t : c0.y };
    }
    marks();
  });
  for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, () => c0 = null);
}

// ---------- hold a button to see its name ----------
{
  let t = 0, from = null, shown = false; const tip = $('tip'), hide = () => { clearTimeout(t); from = null; tip.hidden = true; };
  document.addEventListener('pointerdown', e => {
    shown = false; const b = e.target.closest('#panel button, #tabs button, header button'); if (!b || b.id === 'cmp') return; from = [e.clientX, e.clientY];
    t = setTimeout(() => {
      if (!b.isConnected) return; shown = true; tip.textContent = b.getAttribute('aria-label'); tip.hidden = false; const r = b.getBoundingClientRect(), w = tip.offsetWidth, top = r.top > 120;
      tip.style.left = Math.min(innerWidth - w - 10, Math.max(10, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (top ? r.top - tip.offsetHeight - 10 : r.bottom + 10) + 'px';
    }, 420);
  }, true);
  document.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) hide(); }, true);
  for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, hide, true);
  document.addEventListener('click', e => { if (shown) { shown = false; e.preventDefault(); e.stopPropagation(); } }, true); // looking is not choosing
  document.addEventListener('contextmenu', e => e.preventDefault());
}

// ---------- top bar ----------
for (const i of ['close', 'undo', 'redo', 'cmp', 'save', 'sample']) $(i).innerHTML = ic(i); $('about').innerHTML = ic('info'); $('aim').innerHTML = ic('angle'); $('open').innerHTML = ic('photo') + 'Choose a photo';
const acts = (...b) => `<div class="acts">${b.map(([v, icon, label, go]) => `<button class="${go ? 'go' : ''}" data-v="${v}" aria-label="${label}">${ic(icon)}${go || ''}</button>`).join('')}</div>`;
const OK = acts(['ok', 'done', 'Close']);
$('undo').onclick = () => step(undo, redo); $('redo').onclick = () => step(redo, undo);
const peek = v => () => { if (orig !== v && doc) { orig = v; note(v ? 'Original' : '', v ? 0 : 1); draw(); } };
$('cmp').addEventListener('pointerdown', peek(true)); for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup']) $('cmp').addEventListener(t, peek(false));
$('cmp').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') peek(true)(); }); $('cmp').addEventListener('contextmenu', e => e.preventDefault());
$('close').onclick = leave;
function home() { document.body.dataset.screen = 'home'; photo = doc = null; undo = []; redo = []; sel = null; dirty = false; }
function leave() { if (!dirty) return home(); dialog('<h2>Close this photo?</h2><p>Edits you haven’t saved will be lost.</p>' + acts(['go', 'bin', 'Close without saving'], ['stay', 'keep', 'Keep editing', 'Keep editing']), (b, d) => { d.close(); if (b.dataset.v === 'go') home(); }); }

$('save').onclick = () => {
  const L = Math.max(photo.width, photo.height), sizes = [[L, 'Full'], [2048, 'Medium'], [1080, 'Small']].filter((s, i) => !i || s[0] < L); let size = L, type = 'jpeg', url;
  const dims = s => `${Math.round(photo.width * s / L)} × ${Math.round(photo.height * s / L)}`;
  const opt = (a, v, label, sub, on) => `<button data-a="${a}" data-v="${v}" aria-pressed="${on}">${label}<i>${sub}</i></button>`;
  const show = () => dialog(`<h2>Save</h2><div class="pick">${sizes.map(s => opt('size', s[0], s[1], dims(s[0]), s[0] === size)).join('')}</div><div class="pick">${opt('type', 'jpeg', 'JPG', 'Smaller file', type === 'jpeg')}${opt('type', 'png', 'PNG', 'Best quality', type === 'png')}</div>` + acts(['no', 'close', 'Cancel'], ['go', 'save', 'Save to gallery', 'Save']), async (b, d) => {
    const { a, v } = b.dataset;
    if (a === 'size') { size = +v; return show(); } if (a === 'type') { type = v; return show(); } if (v === 'no') return d.close();
    if (v !== 'go') return;
    d.dataset.busy = 1; d.innerHTML = '<h2>Saving…</h2><progress max="1" value="0"></progress>'; d.onclick = null;
    try {
      const out = await eng.render(doc, Math.round(photo.width * size / L), Math.round(photo.height * size / L), p => { const g = d.querySelector('progress'); if (g) g.value = p * .9; });
      const blob = await new Promise((r, x) => out.toBlob(b => b ? r(b) : x(new Error('memory')), 'image/' + type, .95));
      const ref = await device.save(blob, `Beamly_${stamp()}.${type === 'png' ? 'png' : 'jpg'}`, blob.type); dirty = false; url = URL.createObjectURL(blob); delete d.dataset.busy;
      dialog(`<h2>Saved</h2><img src="${url}" alt="Your finished photo"><p>${device.native ? 'It’s in your gallery, in the Beamly album.' : 'It’s in your downloads.'}</p>` + acts(...(device.canShare(ref) ? [['share', 'share', 'Share']] : []), ['ok', 'done', 'Done', 'Done']), (b, d) => { if (b.dataset.v === 'share') device.share(ref, blob); else { d.close(); URL.revokeObjectURL(url); } });
    } catch (x) { console.error(x); delete d.dataset.busy; dialog(`<h2>Couldn’t save</h2><p>${x.message === 'storage' ? 'Your phone may be out of storage. Free up some space and try again.' : 'Your phone ran out of memory. Close other apps, or choose a smaller size.'}</p>` + OK, (b, d) => d.close()); }
    draw();
  });
  show();
};
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };

// ---------- opening photos ----------
let decoded = '';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };
function paper(img, w, h) { const k = Math.min(1, eng.max / Math.max(w, h)), c = canvas(Math.round(w * k), Math.round(h * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c; }
function blank(c) { const t = canvas(24, 24), x = t.getContext('2d'); x.drawImage(c, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 12) return false; return true; }
async function viaImage(blob) { const u = URL.createObjectURL(blob), i = new Image(); try { i.src = u; await i.decode(); return paper(i, i.naturalWidth, i.naturalHeight); } finally { URL.revokeObjectURL(u); } }
async function viaBitmap(blob) { const i = await createImageBitmap(blob, { imageOrientation: 'from-image' }); try { return paper(i, i.width, i.height); } finally { i.close(); } }
async function open(file) {
  try {
    const blob = new Blob([await file.arrayBuffer()], { type: file.type }); let c, err; // read it fully first: a picked photo's link can expire
    for (const [n, f] of [['image', viaImage], ['bitmap', viaBitmap]]) { try { const r = await f(blob); if (!c || !blank(r)) { c = r; decoded = `Decoder: ${n}${blank(r) ? ', dark' : ''}.`; } if (!blank(r)) break; } catch (x) { err = x; } }
    if (!c) throw err; start(c);
  } catch (x) { console.error(x); dialog('<h2>Couldn’t open that photo</h2><p>Try a JPG, PNG or WebP picture.</p>' + OK, (b, d) => d.close()); }
}
function start(c) {
  photo = c; doc = { adj: { ...ZERO }, look: 'Original', layers: [] }; undo = []; redo = []; sel = null; dirty = false; tab = 'effects'; tool = {}; fit();
  if (!eng.setPhoto(c)) dialog('<h2>Photo didn’t draw</h2><p>Please send this to the developer:</p><small>' + esc(`${eng.info.gpu}, max ${eng.info.max}, ${eng.info.photo}. ${decoded}`) + '</small>' + OK, (b, d) => d.close());
  makeThumb(); document.body.dataset.screen = 'edit'; panel(); draw();
}
$('open').onclick = () => $('file').click(); $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) open(f); };
$('sample').onclick = () => start(samplePhoto());
$('about').onclick = () => dialog('<h2>About Beamly</h2><p>Beamly works entirely on your phone. It has no internet access, no ads and no accounts, and it never collects or uploads your photos.</p><p>It opens only the photos you choose. Saved copies go to the Beamly album in your gallery, without location details.</p><p>Every effect in Beamly was made for this app. The fonts are Unbounded and Figtree, used under the SIL Open Font License. Icons are by Lucide.</p><small>' + esc(`Graphics: ${eng?.info.gpu || 'none'}. Last photo: ${eng?.info.photo || 'none'}. ${decoded}`) + '</small>' + OK, (b, d) => d.close());

// Android calls these.
window.beamlyBack = () => {
  const d = $('dlg'); if (d.open) { if (!d.dataset.busy) d.close(); return true; }
  if (document.body.dataset.screen !== 'edit') return false;
  if (tool.fx || tool.light) { tool.fx = tool.light = ''; panel(); draw(); return true; } leave(); return true;
};
window.beamlyInsets = (t, r, b, l) => { for (const [k, v] of Object.entries({ t, r, b, l })) document.documentElement.style.setProperty('--' + k, v + 'px'); draw(); };
window.beamlyIncoming = async () => { if (photo && dirty) return note('Save or close this photo first, then share again', 4000); const b = await device.incoming(); if (b) { if ($('dlg').open) $('dlg').close(); open(b); } };

new ResizeObserver(draw).observe(el);
device.insets()?.split(',').length === 4 && window.beamlyInsets(...device.insets().split(',').map(Number));
try { eng = new Engine($('gl'), bad => { if (bad) note('That effect couldn’t be loaded'); draw(); }); window.beamlyIncoming(); }
catch (x) { console.error(x); $('open').disabled = $('sample').disabled = true; dialog('<h2>Beamly can’t start</h2><p>Update “Android System WebView” and Chrome in the Play Store, then open Beamly again.</p>' + OK, (b, d) => d.close()); }
