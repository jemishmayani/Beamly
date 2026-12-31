import { Engine } from './engine.js';
import { EFFECTS } from './effects.js';
import { ICONS } from './icons.js';
import * as device from './device.js';
import * as drafts from './drafts.js';
import { findPerson } from './person.js';
import * as update from './update.js';
import { ADJ, ZERO, FILM0, used, filmOn } from './grade.js';
import { speed } from './speed.js';
import { studio } from './studio.js';
import { mount, WHOLE, OLD } from './frames.js';
import { FONTS } from './edge.js';
import { names, words } from './names.js';
import { chosen, away, rows, play, morph, glide, spin, resheet } from './motion.js';

const $ = i => document.getElementById(i), el = $('stage');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
const CATS = [...new Set(EFFECTS.map(e => e.cat))], NICE = c => ({ light_volume: 'Beams', film_dust: 'Dust' })[c] || (c[0].toUpperCase() + c.slice(1).replace('_', ' '));
const FX = Object.fromEntries(EFFECTS.map(e => [e.id, e]));
const LOOKS = { Original: {}, Golden: { warmth: .5, highlights: -.2, saturation: .1, fade: .15 }, Dusk: { warmth: -.3, tint: .3, contrast: .1, exposure: -.15, fade: .2 }, Monsoon: { warmth: -.45, saturation: -.3, contrast: .12, exposure: -.12, vignette: .3 }, Cinema: { contrast: .3, shadows: .15, warmth: .15, saturation: -.15, vignette: .35 }, Faded: { fade: .5, grain: .4, warmth: .2, contrast: .1, saturation: -.1 }, Bright: { exposure: .25, shadows: .3, highlights: -.2, saturation: .12 }, Night: { exposure: -.4, warmth: -.5, contrast: .2, saturation: -.2, vignette: .45 }, Vivid: { saturation: .4, contrast: .2 }, Mono: { saturation: -1, contrast: .2 }, 'Soft mono': { saturation: -1, fade: .45, grain: .3 } };
const LIGHTS = {
  'Sun rays': { mode: 0, lx: .72, ly: .06, ax: .36, ay: .86, volume: .8, reach: .66, spread: 1, soft: .3, haze: .25, dust: .3, behind: 0, dim: .1, col: '#ffe3a6' },
  Spotlight: { mode: 1, lx: .5, ly: -.04, ax: .5, ay: .8, volume: .75, reach: .75, spread: .24, soft: .4, haze: .5, dust: .5, behind: 0, dim: .5, col: '#fff0d2' },
  'Window beam': { mode: 1, lx: -.05, ly: .08, ax: .7, ay: .8, volume: .7, reach: .85, spread: .14, soft: .3, haze: .45, dust: .7, behind: .15, dim: .35, col: '#ffd99a' },
  Moonlight: { mode: 0, lx: .82, ly: -.03, ax: .4, ay: .9, volume: .7, reach: .6, spread: 1, soft: .5, haze: .3, dust: .1, behind: 0, dim: .55, col: '#a9c6ff' },
  'Neon stage': { mode: 1, lx: .12, ly: -.03, ax: .62, ay: .85, volume: .9, reach: .8, spread: .18, soft: .35, haze: .6, dust: .3, behind: 0, dim: .7, col: '#ff5fa8' },
  'Soft glow': { mode: 2, lx: .6, ly: .3, ax: .5, ay: .7, volume: .6, reach: .45, spread: .7, soft: .7, haze: .2, dust: 0, behind: .35, dim: 0, col: '#ffc58a' },
};
const LSL = [['volume', 'Volume'], ['bright', 'Bright areas'], ['reach', 'Reach'], ['spread', 'Spread'], ['soft', 'Softness'], ['haze', 'Haze'], ['dust', 'Dust'], ['behind', 'Object shadows'], ['dim', 'Darken photo'], ['opacity', 'Strength']];
const LCOL = ['#ffffff', '#ffe3a6', '#ffae5c', '#ff5fa8', '#a9c6ff', '#5fe6d2'];
// key, label, min, max, neutral, how the number is shown
const pct = v => Math.round(v * 100), FSL = [['opacity', 'Strength', 0, 1, 0, pct], ['scale', 'Size', .3, 4, 1, pct], ['angle', 'Rotate', -Math.PI, Math.PI, 0, v => Math.round(v * 57.2958) + '°'], ['bright', 'Brightness', 0, 2, 1, pct], ['hue', 'Hue', -1, 1, 0, v => Math.round(v * 180) + '°'], ['sat', 'Colour', 0, 2, 1, pct], ['blur', 'Blur', 0, 1, 0, pct]];
FSL.push(['share', 'Bright areas', 0, 1, 0, pct], ['adapt', 'Visibility', 0, 1, 0, pct]);
// The tools for each kind of layer, most used first. Sliders, plus: person, erase, blend, col, mode.
const FXT = ['opacity', 'person', 'erase', 'adapt', 'blur', 'scale', 'angle', 'bright', 'hue', 'sat', 'share', 'blend'];
const LTT = ['volume', 'reach', 'col', 'person', 'erase', 'spread', 'soft', 'haze', 'dust', 'bright', 'behind', 'dim', 'opacity', 'mode'];
const NAMES = { person: 'Behind person', erase: 'Erase', blend: 'Blend', col: 'Colour', mode: 'Light type' };
const BLENDS = [['screen', 'Screen'], ['add', 'Add'], ['softlight', 'Soft light'], ['overlay', 'Overlay'], ['multiply', 'Multiply'], ['normal', 'Normal']];
const TABS = [['effects', 'Effects'], ['light', 'Light'], ['looks', 'Looks'], ['film', 'Film'], ['adjust', 'Adjust'], ['layers', 'Layers']];

let from = '', finding = false, matte = {}, guess = null, eng, doc, photo, shot, thumb, name = 'photo', undo = [], redo = [], sel = null, tab = 'effects', cat = '', tool = '', orig = false, uid = 1, dirty = false, draft = '', preset = '';
let view = { z: 1, x: .5, y: .5 }, brush = { size: .12, erase: true }, crop = null, queued = false, handling = false, pace = 1, last = 0, slow = 0, sharp = false;
const layer = () => doc.layers.find(y => y.id === sel);

// Small things worth remembering between visits. The app works without them.
const keep = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('beamly.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('beamly.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
let fav = keep.get('favourites', []).filter(i => FX[i]), mine = keep.get('presets', []), films = keep.get('films', []);
// A look and the adjustments are kept apart, so a look can be made weaker without losing your own changes.
const tone = d => { const l = LOOKS[d.look] || {}, m = d.amount ?? 1, a = d.adj; return { ...Object.fromEntries(ADJ.map(([k, , lo, hi, z]) => [k, Math.min(hi, Math.max(lo, (a[k] ?? z) + (l[k] || 0) * m))])), cA: a.cA, cR: a.cR, cG: a.cG, cB: a.cB }; };
// Edits kept by earlier versions gain the newer controls at their neutral values.
const whole = d => ({ ...d, look: d.look === 'Film' ? 'Faded' : d.look, adj: { ...ZERO, ...d.adj }, film: { ...FILM0, ...d.film, frame: OLD[d.film?.frame] ?? d.film?.frame ?? '' } });
const edited = () => doc.layers.length || doc.look !== 'Original' || used(doc.adj, ZERO) || filmOn(doc.film);
// Water drops used to be laid on top of the photo. Older edits and presets now get the real thing.
const renew = l => l.type === 'fx' && FX[l.fx].cat === 'water_drops' && l.blend === 'screen' && !l.lens ? { ...l, blend: 'normal' } : l;
const shown = d => ({ ...d, adj: tone(d), film: tab === 'crop' ? null : d.film }); // cropping is done on the bare photo
// What ends up in the file, in photo units: the photo, or the frame around it. And its size in pixels, never above the limit.
const sheet = () => tab !== 'crop' && mount(doc?.film, photo.width, photo.height)?.sheet || WHOLE;
const extent = () => { const S = sheet(), w = S[2] * photo.width, h = S[3] * photo.height, k = Math.max(1, Math.max(photo.width, photo.height) / Math.max(w, h)), q = k * eng.room(w * k, h * k); return [Math.round(w * q), Math.round(h * q)]; }; // a frame never makes the file smaller than the photo
const framing = () => tab === 'film' && tool === 'frame' && !!doc.film.frame, frameOnly = f => ({ ...FILM0, ...Object.fromEntries(Object.entries(f).filter(([k]) => /^fr/.test(k))) });

// ---------- messages and dialogs ----------
function note(t, ms = 2600) { const n = $('note'); clearTimeout(note.t); if (t) n.textContent = t; n.classList.toggle('on', !!t); if (t && ms) note.t = setTimeout(() => n.classList.remove('on'), ms); }
const hint = (k, t, ms) => { const n = keep.get('hint.' + k, 0); if (n < 2) { keep.set('hint.' + k, n + 1); note(t, ms); } }; // each tip shows twice, then stays quiet
// Android's own touch feedback: 0 a light tick, 1 a long press, 2 something finished.
const touch = k => window.BeamlyAndroid?.touch?.(k);
function dialog(html, done, look = '') { const d = $('dlg'), was = d.open && d.offsetHeight; d.className = look; d.innerHTML = (look === 'sheet' ? '<span class="grab"></span>' : '') + html; d.oninput = d.onchange = d.onkeydown = null; d.onclick = e => { if (look === 'sheet' && e.target === d) return d.close(); const b = e.target.closest('button'); if (b) done(b, d); }; d.oncancel = e => { if (d.dataset.busy) e.preventDefault(); }; if (!was) d.showModal(); else { resheet(d, was); for (const c of d.children) play(c, [{ opacity: 0 }, { opacity: 1 }], 220); } }

// ---------- history: photos and masks are shared, never copied ----------
const snap = () => ({ shot, doc: { adj: { ...doc.adj }, film: { ...doc.film }, look: doc.look, amount: doc.amount, layers: doc.layers.map(y => ({ ...y })) }, sel });
function push() { undo.push(snap()); if (undo.length > 40) undo.shift(); redo = []; dirty = true; later(); }
function step(from, to) { if (!from.length) return; to.push(snap()); const s = from.pop(); back(s); preset = ''; dirty = true; later(); soft = true; panel(); draw(); }
function back(s) { const p = shot; ({ doc, sel, shot } = s); if (shot !== p) { photo = print(shot); eng.setPhoto(photo); makeThumb(); fit(); if (tab === 'crop') setRatio(); } if (!layer()) sel = null; }
// Turning, flipping and cropping never copy the photo for Undo. Each is a way of looking at the first one: which part (x, y, w, h), flipped or not (f), and quarter turns (t).
const origin = base => ({ base, x: 0, y: 0, w: base.width, h: base.height, f: 0, t: 0 });
function print({ base, x, y, w, h, f, t }) {
  if (!f && !t && w === base.width && h === base.height) return base; const c = canvas(t % 2 ? h : w, t % 2 ? w : h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.translate(c.width / 2, c.height / 2); g.rotate(t * Math.PI / 2); if (f) g.scale(-1, 1); g.drawImage(base, x, y, w, h, -w / 2, -h / 2, w, h); return c;
}
// The same photo after one more turn, flip or cut (r: x, y, width and height as it is seen now, in whole pixels).
function seen(s, turn, mirror, r) {
  if (turn) return { ...s, t: (s.t + 1) % 4 }; if (mirror) return { ...s, f: s.f ? 0 : 1, t: ((mirror === 'h' ? 4 : 6) - s.t) % 4 };
  let [x, y, w, h] = r, W = s.t % 2 ? s.h : s.w; const H = s.t % 2 ? s.w : s.h; let o = [W, H]; for (let i = 0; i < s.t; i++) { [x, y, w, h] = [y, o[0] - x - w, h, w]; o = [o[1], o[0]]; }
  if (s.f) x = s.w - x - w; return { ...s, x: s.x + x, y: s.y + y, w, h };
}

// ---------- drawing ----------
// The canvas fills the screen. The photo is fitted into the space the bar leaves free.
function frame() {
  const w = el.clientWidth, h = el.clientHeight, m = tab === 'crop' ? 22 : 0, b = $('bar'), p = { left: b.offsetLeft, top: b.offsetTop }, c = $('close'), t = c.offsetTop + c.offsetHeight + 4, side = p.left > w * .4;
  const L = m, R = side ? w - p.left + 12 + m : m, B = side ? 12 + m : h - p.top + 10 + m, T = t + m, aw = w - L - R, ah = h - T - B, S = sheet(), k = Math.min(aw / (photo.width * S[2]), ah / (photo.height * S[3])) * view.z;
  return { w, h, k, S, ux: S[0] + view.x * S[2], uy: S[1] + view.y * S[3], rw: w / (photo.width * k), rh: h / (photo.height * k), aw: aw / (photo.width * k), ah: ah / (photo.height * k), cx: (L + aw / 2) / w, cy: (T + ah / 2) / h };
}
const toUv = (cx, cy) => { const f = frame(); return [f.ux + (cx / f.w - f.cx) * f.rw, f.uy + (cy / f.h - f.cy) * f.rh]; };
const toPx = (u, v) => { const f = frame(); return [((u - f.ux) / f.rw + f.cx) * f.w, ((v - f.uy) / f.rh + f.cy) * f.h]; };
function fit() { view = { z: 1, x: .5, y: .5 }; }
function hold() { const f = frame(), lim = (v, r) => r >= 1 ? .5 : Math.min(1 - r / 2, Math.max(r / 2, v)); view.x = lim(view.x, f.aw / f.S[2]); view.y = lim(view.y, f.ah / f.S[3]); }
function slide(du, dv) { const S = sheet(); view.x += du / S[2]; view.y += dv / S[3]; }
function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } }
// What the next drawing does: fade to it, follow the finger with no movement of its own, or turn from the photo that was there.
let soft = false, follow = false, turned = null, coasting = false;
function paint() {
  if (!photo || document.body.dataset.screen !== 'edit') return;
  hold(); const f = frame(); if (!f.w || !f.h) return;
  // While a finger is moving, draw a little coarser if this phone needs it. The still picture is always full quality.
  const busy = !!g || sliding || handling || coasting, now = performance.now();
  if (busy && last) { const ms = now - last; slow = ms > 26 ? slow + 1 : 0; if (slow > 1) pace = Math.max(.5, pace - (ms > 90 ? .25 : .125)); } else slow = 0; // two slow frames in a row, so a resting finger doesn't count
  if (busy && !paint.was) pace = Math.min(1, pace + .125); // one slow moment shouldn't leave every later drag coarse
  paint.was = busy; eng.hurry = busy && !sharp; last = busy ? now : 0; clearTimeout(paint.t);
  if (busy && pace < 1) paint.t = setTimeout(() => { sharp = true; draw(); }, 220); // the finger is resting: show it at full quality
  const q = Math.min(devicePixelRatio || 1, 2.5, 1800 / Math.max(f.w, f.h)) * (busy && !sharp ? pace : 1), region = [f.ux - f.rw * f.cx, f.uy - f.rh * f.cy, f.rw, f.rh];
  eng.draw(orig ? { adj: ZERO, layers: [], film: frameOnly(doc.film) } : shown(doc), region, Math.round(f.w * q), Math.round(f.h * q), f.k * q * Math.max(photo.width, photo.height) > 2600, busy && !sharp && pace < 1 ? 36 : 72, soft && !busy && !orig); if (!busy) soft = false; if (sharp) { sharp = false; last = 0; }
  const a = paint.box, W = photo.width, c = [f.cx * f.w, f.cy * f.h], b = paint.box = { photo, w: f.w, h: f.h, k: f.k, x: c[0] - f.ux * W * f.k, y: c[1] - f.uy * photo.height * f.k }, r = a && a.k / b.k;
  if (a && a.w === b.w && a.h === b.h) {
    if (turned) spin(el, turned.at, c, turned.turn ? -90 : 0, r * (turned.mirror === 'h' ? -1 : 1), r * (turned.mirror === 'v' ? -1 : 1));
    else if (a.photo !== photo) spin(el, c, c, 0, .97, .97, 300, 0);
    else if (!busy && !follow && (Math.abs(r - 1) > .002 || Math.hypot(a.x - b.x, a.y - b.y) > 1)) glide(el, r, a.x - b.x * r, a.y - b.y * r);
  }
  turned = null; follow = false; marks();
}
// After a quick swipe the photo keeps going and slows down.
function coast(vx, vy) {
  let t0 = performance.now(); coasting = true;
  const step = t => {
    if (!coasting) return; if (!photo) { coasting = false; return; } const d = Math.min(40, Math.max(1, t - t0)), f = frame(); t0 = t; slide(-vx * d / (photo.width * f.k), -vy * d / (photo.height * f.k));
    const s = Math.exp(-d / 260); vx *= s; vy *= s; if (Math.hypot(vx, vy) < .03) { coasting = false; follow = true; } draw(); if (coasting) requestAnimationFrame(step);
  }; requestAnimationFrame(step);
}
// The turn handle sits below the source, or above it when the source is low in the photo.
const ARM = .2, reach = y => ARM * Math.min(photo.width, photo.height) * y.scale ** .6, low = y => FX[y.fx].at[1] > .7 ? -1 : 1;
function hands(y) {
  if (y.type === 'light') return [[y.lx, y.ly], [y.ax, y.ay]];
  const d = reach(y) * low(y); return [[y.x, y.y], [y.x - Math.sin(y.angle) * d / photo.width, y.y + Math.cos(y.angle) * d / photo.height]];
}
function marks() {
  const y = layer(), my = l => tab === 'layers' || (tab === 'light' && l.type === 'light') || (tab === 'effects' && l.type === 'fx'), show = !orig && !masking(), on = y?.on && show && my(y), h = on && hands(y), f = frame(), T = $('close').offsetTop + $('close').offsetHeight + 18, side = $('bar').offsetLeft > f.w * .4, B = side ? f.h - 18 : $('bar').offsetTop - 18, R = side ? $('bar').offsetLeft - 18 : f.w - 18;
  const spot = ([u, v]) => { const [x, y] = toPx(u, v); return [Math.min(R, Math.max(18, x)), Math.min(B, Math.max(T, y))]; }; // always within reach of a finger
  ['src', 'aim'].forEach((i, k) => {
    const n = $(i); n.hidden = !on || (k && y.mode === 2); if (!on) return; if (k) n.classList.toggle('turn', y.type === 'fx');
    const [px, py] = spot(h[k]); n.style.left = px + 'px'; n.style.top = py + 'px';
  });
  // The others that can be picked up again, as small rings.
  const rest = show && !desk.s.pick && tab !== 'crop' ? doc.layers.filter(l => l.on && l !== y && my(l)) : [], key = rest.map(l => l.id).join(); if (marks.key !== key) { marks.key = key; $('others').innerHTML = rest.map(l => `<button class="dot ghost" data-id="${l.id}" aria-label="Pick up ${esc(label(l))}"></button>`).join(''); }
  rest.forEach((l, i) => { const [px, py] = spot(hands(l)[0]), n = $('others').children[i]; n.style.left = px + 'px'; n.style.top = py + 'px'; });
  // A thin line joins a lamp to where it points, while either is outside the photo.
  const out = on && y.type === 'light' && y.mode !== 2 && h.some(p => p[0] < 0 || p[1] < 0 || p[0] > 1 || p[1] > 1); $('ray').style.display = out ? '' : 'none'; if (out) { const [a, b] = toPx(...h[0]), [c, d] = toPx(...h[1]), l = $('ray').firstElementChild; for (const [k, v] of Object.entries({ x1: a, y1: b, x2: c, y2: d })) l.setAttribute(k, v); }
  const z = Math.round(view.z * 100); $('zoom').hidden = tab === 'crop' || !(z !== 100 || on); $('zoomed').textContent = z + '%';
  if (!$('found').hidden) { const [x, t] = toPx(0, 0), [r, b] = toPx(1, 1); Object.assign($('found').style, { left: x + 'px', top: t + 'px', width: r - x + 'px', height: b - t + 'px' }); }
  $('crop').hidden = tab !== 'crop';
  if (tab === 'crop' && crop) { const [x, t] = toPx(crop.x, crop.y), [r, b] = toPx(crop.x + crop.w, crop.y + crop.h); Object.assign($('crop').style, { left: x + 'px', top: t + 'px', width: r - x + 'px', height: b - t + 'px' }); }
}

// ---------- panels ----------
// Words open things. Icons do things: back, edit, flip, duplicate, delete. Each is a button of its own.
const btn = (a, v, label, on, x = '') => `<button class="t ${x}" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(label)}</button>`;
const ico = (a, v, icon, label, on, x = '') => `<button class="o ${x}" data-a="${a}" data-v="${esc(v)}" aria-label="${label}" aria-pressed="${!!on}">${ic(icon)}</button>`;
const top = (title, x = '', b = ico('back', '', 'left', 'Back')) => b + `<span>${esc(title)}</span>` + x;
// `usual` is where a double tap puts it back to.
const range = (a, v, name, min, max, val, zero, usual = zero) => `<input type="range" aria-label="${name}" data-a="${a}" data-v="${v}" data-z="${usual}" min="${min}" max="${max}" step="any" value="${val}" style="--p:${100 * (val - min) / (max - min)}%;--z:${100 * (zero - min) / (max - min)}%">`;
const slider = (a, v, label, min, max, val, zero, show, usual) => `<label class="sl"><span>${label}</span><output>${show(val)}</output>${range(a, v, label, min, max, val, zero, usual)}</label>`;
const row = (k, x) => `<div class="row" data-k="${k}">${x}</div>`;
const card = (a, v, name, on, inner, bg = '', veil = 'edit') => `<button class="card" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}"><div${bg ? ` style="background-image:url(${bg})"` : ''}>${inner}${on && veil ? `<b class="veil">${ic(veil)}</b>` : ''}</div><span>${esc(name)}</span></button>`;
const over = e => e.cat === 'water_drops' ? 'screen' : e.blend; // how its little picture sits on the photo
const fxCard = (a, v, name, e, on, veil) => card(a, v, name, on, `<img src="th/${e.id}.webp" alt="" style="mix-blend-mode:${over(e)}">`, over(e) === 'screen' ? thumbDim : thumb, veil);
const none = on => card('none', '', 'None', on, `<img src="${thumb}" alt="">`, '', '');
const inside = () => cat === 'fav' ? fav.map(i => FX[i]) : EFFECTS.filter(e => e.cat === cat);
const kind = y => Object.keys(LIGHTS).find(k => k === y.kind) || Object.keys(LIGHTS).find(k => LIGHTS[k].mode === y.mode);
const fxs = (y, k) => { const s = FSL.find(s => s[0] === k); return slider('fx', k, s[1], s[2], s[3], y[k] ?? .7, s[4], s[5], { opacity: .85, share: .35, adapt: .7 }[k]); };
const flips = a => ico(a, 'h', 'flip', 'Flip left to right') + ico(a, 'v', 'flipv', 'Flip upside down');
const tick = ico('done', '', 'done', 'Finish this one', 0, 'go');
const acting = y => flips('flip') + ico('copy', y.id, 'copy', 'Duplicate') + ico('delete', y.id, 'bin', 'Delete') + tick;
const label = y => y.type === 'light' ? kind(y) : FX[y.fx].name;
const RATIOS = [['free', 'Free'], ['orig', 'Original'], ['1:1'], ['4:5'], ['3:4'], ['2:3'], ['9:16'], ['5:4'], ['4:3'], ['3:2'], ['16:9']];

function panel() {
  let y = layer(), h = '', bar = '', head = '', sect = 0, both = false; const own = { effects: 'fx', light: 'light' }[tab];
  if (own && y?.type !== own) { y = undefined; tool = ''; } if (tab === 'looks' && !LOOKS[doc.look]) tool = '';
  if (guess && !(own && tool === 'person' && y.id === guess.id)) { guess = null; spot(); }
  if (own && tool) {
    const fx = own === 'fx', S = fx ? FSL : LSL, off = fx ? [...(FX[y.fx].cat === 'sun_rays' ? [] : ['share']), ...(['screen', 'add'].includes(y.blend) ? [] : ['adapt'])] : [y.mode ? 'bright' : 'behind'];
    if (off.includes(tool)) tool = fx ? 'opacity' : 'volume';
    head = top(label(y), acting(y));
    if (tool === 'erase') h = row('er', btn('brush', 'erase', 'Erase', brush.erase) + btn('brush', 'back', 'Bring back', !brush.erase) + btn('clear', '', 'Reset')) + slider('bsize', '', 'Brush size', .02, .4, brush.size, .02, pct, .12);
    else if (tool === 'person') h = finding ? '<p class="wait"><i></i>Finding the person…</p>'
      : guess ? '<p class="ask">This doesn’t look like a person. Use it anyway?</p>' + row('pe', btn('guess', '', 'No') + btn('guess', '1', 'Yes, use it'))
      : row('pe', btn('person', '', 'In front', !y.person) + btn('person', '1', 'Behind person', y.person) + (y.person && y.mask ? ico('spot', '', 'eye', 'Show what is protected') : ''));
    else if (tool === 'blend') h = row('bl', BLENDS.map(b => btn('blend', b[0], b[1], y.blend === b[0])).join(''));
    else if (tool === 'mode') h = row('mo', ['Rays', 'Beam', 'Glow'].map((m, i) => btn('mode', i, m, y.mode === i)).join(''));
    else if (tool === 'col') h = row('sw', LCOL.map(c => `<button class="sw" data-a="col" data-v="${c}" style="--c:${c}" aria-label="Light colour" aria-pressed="${y.col === c}"></button>`).join('') + `<input type="color" data-a="col" value="${y.col}" aria-label="Any light colour">`);
    else h = fx ? fxs(y, tool) : slider('light', tool, LSL.find(s => s[0] === tool)[1], 0, 1, y[tool], 0, pct, LIGHTS[kind(y)][tool] ?? { bright: .35, opacity: 1 }[tool]);
    bar = row('tools', (fx ? FXT : LTT).filter(k => !off.includes(k)).map(k => btn('tool', k, NAMES[k] || S.find(s => s[0] === k)[1], k === tool)).join(''));
  } else if (tab === 'effects') {
    if (cat === 'fav' && !fav.length) cat = '';
    if (!cat) h = row('cats', (fav.length ? fxCard('cat', 'fav', 'Favourites', FX[fav[0]]) : '') + CATS.map(c => fxCard('cat', c, NICE(c), EFFECTS.find(e => e.cat === c))).join(''));
    else { head = top(cat === 'fav' ? 'Favourites' : NICE(cat), y ? ico('fav', y.fx, 'heart', fav.includes(y.fx) ? 'Remove from favourites' : 'Add to favourites', fav.includes(y.fx)) + ico('copy', y.id, 'copy', 'Duplicate') + ico('delete', y.id, 'bin', 'Delete') + tick : ''); h = row('ths', none(!y) + inside().map(e => fxCard('pick', e.id, e.name, e, y?.fx === e.id)).join('')); }
  } else if (tab === 'light') { both = true; if (y) head = `<span>${esc(label(y))}</span>` + ico('light', kind(y), 'edit', 'Edit') + ico('copy', y.id, 'copy', 'Duplicate') + ico('delete', y.id, 'bin', 'Delete') + tick; h = row('lt', none(!y) + Object.keys(LIGHTS).map(k => card('light', k, k, y && kind(y) === k, `<img data-l="${k}" src="${lit.get(k) || thumbDim}" alt="">`)).join('')); }
  else if (tab === 'looks') {
    if (tool) { head = top(doc.look); h = slider('amount', '', 'Strength', 0, 1, doc.amount ?? 1, 0, pct, 1); }
    else {
      const [o, ...rest] = Object.entries(LOOKS).map(([k, a]) => card('look', k, k, !preset && doc.look === k, `<img src="${lookThumb(k, a)}" alt="">`, '', k === 'Original' ? '' : 'edit'));
      h = row('looks', o + mine.map(m => card('mine', m.id, m.name, m.id === preset, `<img src="${m.thumb}" alt="">`, '', 'bin')).join('') + rest.join(''));
    }
  } else if (tab === 'adjust' || tab === 'film') {
    ({ tool, head, h, bar, order: sect } = desk.html(tab, tool));
  } else if (tab === 'crop') { head = top('Crop', ico('turn', '', 'angle', 'Rotate') + flips('mirror') + ico('docrop', '', 'done', 'Apply', 0, 'go'), ico('cancel', '', 'close', 'Cancel')); h = row('ra', RATIOS.map(r => btn('ratio', r[0], r[1] || r[0], crop.k === r[0])).join('')); }
  else h = doc.layers.length ? `<div class="stack" data-k="stack">${doc.layers.map(l => { // front layer first
    const n = esc(label(l)), pic = l.type === 'light' ? `<img data-l="${kind(l)}" src="${lit.get(kind(l)) || thumbDim}" alt="">` : `<img src="th/${l.fx}.webp" alt="" style="mix-blend-mode:${over(FX[l.fx])}">`;
    return `<div class="lay ${l.on ? '' : 'off'}" data-id="${l.id}" aria-current="${l.id === sel}"><button class="grip" data-grip="${l.id}" aria-label="Drag to move ${n}">${ic('grip')}</button><button class="pic" data-a="eye" data-v="${l.id}" aria-label="${l.on ? 'Hide' : 'Show'} ${n}" style="background-image:url(${thumbDim})">${pic}<b>${ic(l.on ? 'eye' : 'hid')}</b></button><div class="mid"><button data-a="choose" data-v="${l.id}">${n}</button><output>${pct(l.opacity)}</output>${range('lop', l.id, 'Opacity of ' + n, 0, 1, l.opacity, 0, l.type === 'light' ? 1 : .85)}</div>${ico('open', l.id, 'edit', 'Edit ' + n)}${ico('delete', l.id, 'bin', 'Delete ' + n)}</div>`; }).reverse().join('')}</div>`
    : '<p class="empty">Nothing added yet. Effects and lights you add will be listed here.</p>';
  if (tab === 'light' || tab === 'layers') { clearTimeout(lights.t); lights.t = setTimeout(() => { if (photo) lights(); }, 320); } // once the panel has settled
  const p = $('bar'), T = $('tabs'); if (document.activeElement?.type === 'range') document.activeElement.blur();
  const dock = !head || both, place = [tab, cat, !!tool, sect].join(), bars = bar ? 'tools ' + tab : dock ? 'dock' : '', deep = tool || tab === 'crop' ? 2 : cat ? 1 : 0, was = panel.was || {}, same = was.place === place, order = TABS.findIndex(t => t[0] === tab) * 100 + sect;
  const mark = () => { const b = T.querySelector('[aria-selected=true],[aria-pressed=true]'); return b && [b, b.offsetLeft + b.offsetWidth / 2]; }, m0 = mark(), at = new Map([...p.querySelectorAll('.lay')].map(r => [r.dataset.id, r.getBoundingClientRect().top]));
  const cats = p.querySelector('[data-k=cats]'); if (cats) panel.cats = cats.scrollLeft;
  const tabs = bar || (dock ? TABS.map(t => `<button class="t" data-tab="${t[0]}" aria-selected="${tab === t[0]}">${t[1]}</button>`).join('') : '');
  // Only what is different changes. The rest of the panel doesn't move or blink.
  const P = $('panel'), H = $('head'), gone = $('was'), fresh = was.place && (!same || was.tool !== tool), seg = fresh && was.tool === tool && was.tab === tab && h.startsWith('<div class="seg ') && P.querySelector(':scope>.seg'), tall = p.offsetHeight;
  const slide = chosen(P), moved = same && !fresh && rows(P), named = s => (s.match(/<span[^]*?<\/span>/) || [''])[0]; gone.dataset.for = was.tab || tab;
  if (fresh && was.head && named(was.head) !== named(head)) away(gone, H, null); if (fresh) { if (seg) { if (seg.nextElementSibling) away(gone, P, seg.nextElementSibling); } else away(gone, P); } if (was.bars && was.bars !== bars) away(gone, T);
  $('head').hidden = !head; T.hidden = !bars; T.className = bar ? '' : 'dock'; T.dataset.for = document.body.dataset.tab = tab;
  if (H.firstChild) morph(H, head); else { H.innerHTML = head; if (fresh && !was.head) play(H, [{ opacity: 0 }, { opacity: 1 }], 220); }
  if (seg) { const t = document.createElement('template'); t.innerHTML = h; const n = t.content.firstElementChild, k = n.outerHTML; n.remove(); const b = [...seg.children]; b.forEach((q, i) => q.setAttribute('aria-pressed', new RegExp('data-v="' + q.dataset.v + '" aria-pressed="true"').test(k))); P.append(t.content); } else if (fresh || !was.place) P.innerHTML = h; else morph(P, h);
  if (was.bars === bars) morph(T, tabs); else T.innerHTML = tabs;
  for (const r of document.querySelectorAll('body>.ripple')) { const g = r.of.closest('#was>*'); if (g) g.append(r); else if (!r.of.isConnected) r.remove(); } // a press mark leaves with its button
  slide(); if (moved) moved();
  if (was.place && p.offsetHeight > tall + 2) play(p, [{ clipPath: `inset(${p.offsetHeight - tall}px 0 0 0)` }, { clipPath: 'inset(0 0 0 0)' }], 320);
  if (!same) { const r = p.querySelector('[data-k=cats]'); if (r) r.scrollLeft = panel.cats || 0; }
  // The chosen one is always in view.
  p.querySelectorAll('.row [aria-pressed=true]').forEach(b => { const r = b.parentNode, x = b.offsetLeft - r.offsetLeft, to = x < r.scrollLeft + 14 ? x - 60 : x + b.offsetWidth > r.scrollLeft + r.clientWidth - 14 ? x + b.offsetWidth - r.clientWidth + 60 : null; if (to !== null) r.scrollTo({ left: to, behavior: r.closest('#tabs') ? (was.bars === bars ? 'smooth' : 'auto') : same ? 'smooth' : 'auto' }); });
  // Going in slides a little one way, coming back the other. The slat under the tools slides to the new one.
  if (was.place && deep !== was.deep) play(P, [{ transform: `translateX(${Math.sign(deep - was.deep) * 16}px)` }, { transform: 'translateX(0)' }], 280);
  const m1 = mark(); if (m0 && m1 && was.bars === bars && Math.abs(m0[1] - m1[1]) > 1) play(m1[0], [{ transform: `translateX(${m0[1] - m1[1]}px) skewX(-32deg)` }, { transform: 'translateX(0) skewX(-32deg)' }], 300, { pseudoElement: '::before' });
  if (same) for (const r of p.querySelectorAll('.lay')) { // layers slide to their new places
    r.getAnimations().forEach(a => a.cancel()); const y = at.get(r.dataset.id), d = y - r.getBoundingClientRect().top;
    if (y === undefined) play(r, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 240); else if (Math.abs(d) > 1) play(r, [{ transform: `translateY(${d}px)` }, { transform: 'translateY(0)' }], 280);
  }
  panel.was = { place, bars, deep, tool, tab, head };
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('cmp').disabled = !edited();
}

// Little pictures of each light on this photo, made once per photo.
let lit = new Map();
async function lights() {
  if (lights.on || lit.size || $('dlg').dataset.busy) return; lights.on = true; const p = photo, k = 220 / Math.min(p.width, p.height), made = new Map();
  try {
    for (const n of Object.keys(LIGHTS)) { const id = uid, l = newLight(n); uid = id; const c = await eng.render({ adj: ZERO, layers: [l] }, Math.round(p.width * k), Math.round(p.height * k), () => {}); if (photo !== p) return; made.set(n, c.toDataURL('image/jpeg', .85)); }
    lit = made; $('panel').querySelectorAll('[data-l]').forEach(i => i.src = lit.get(i.dataset.l)); draw();
  } catch (x) { if (x.message !== 'changed') console.error(x); } finally { lights.on = false; }
}

let looks = new Map();
function lookThumb(k, a) { // a light 2D stand-in for the look, for the little picture only
  if (looks.has(k)) return looks.get(k);
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 120; const g = n => a[n] || 0;
  x.filter = `brightness(${1 + g('exposure') * .9 + g('shadows') * .2}) contrast(${1 + g('contrast') * .7 - g('fade') * .3}) saturate(${1 + g('saturation')})`; x.drawImage(tiny, 0, 0, 120, 120); x.filter = 'none';
  if (g('warmth')) { x.globalCompositeOperation = 'soft-light'; x.globalAlpha = Math.abs(g('warmth')) * .8; x.fillStyle = g('warmth') > 0 ? '#ff9a30' : '#2f7bff'; x.fillRect(0, 0, 120, 120); }
  const u = c.toDataURL('image/jpeg', .8); looks.set(k, u); return u;
}
let tiny, thumbDim;
function makeThumb() { const s = Math.min(photo.width, photo.height); tiny = document.createElement('canvas'); tiny.width = tiny.height = 160; tiny.getContext('2d').drawImage(photo, (photo.width - s) / 2, (photo.height - s) / 2, s, s, 0, 0, 160, 160); thumb = tiny.toDataURL('image/jpeg', .8); looks.clear(); lit = new Map(); const d = document.createElement('canvas'), x = d.getContext('2d'); d.width = d.height = 160; x.drawImage(tiny, 0, 0); x.fillStyle = '#1c242c70'; x.fillRect(0, 0, 160, 160); thumbDim = d.toDataURL('image/jpeg', .8); }

// ---------- actions ----------
// Where an effect lands: its source goes to the same spot in any photo shape, and always in view.
function place(id) {
  if (['sun_rays', 'lens_flares'].includes(FX[id].cat)) return { x: eng.hot[0], y: eng.hot[1] }; // start on the photo's own light
  const f = FX[id], a = photo.width / photo.height, c = Math.max(1, a / .75), v = x => Math.min(.95, Math.max(.05, x));
  return f.cat === 'light_leaks' ? { x: v(f.at[0]), y: v(f.at[1]) } : { x: v(.5 + (f.at[0] - .5) * .75 * c / a), y: v(.5 + (f.at[1] - .5) * c) };
}
const newFx = (id, at) => ({ id: uid++, type: 'fx', lens: 1, fx: id, on: true, opacity: .85, ...(at || place(id)), scale: 1, angle: 0, fh: false, fv: false, hue: 0, sat: 1, bright: 1, blur: 0, share: .35, adapt: .7, blend: FX[id].blend, mask: null });
const newLight = k => { const l = { id: uid++, type: 'light', on: true, opacity: 1, bright: .35, mask: null, kind: k, ...LIGHTS[k] }; if (l.mode === 0) moveSource(l, ...eng.hot); else if (l.mode === 1 && k !== 'Neon stage' && eng.hot[1] < .3) [l.lx, l.ly] = eng.hot; /* a window or lamp near the top: shine from there */ return l; };
const MAX = 12;
function add(l) { if (doc.layers.length >= MAX) { undo.pop(); note('You can use up to 12 layers. Remove one to add more.'); return false; } // never exactly on top of one that is already there
  for (let i = 0; i < MAX && doc.layers.some(o => o.type === l.type && Math.hypot((o.lx ?? o.x) - (l.lx ?? l.x), (o.ly ?? o.y) - (l.ly ?? l.y)) < .04); i++) { const u = l.lx ?? l.x, v = l.ly ?? l.y; moveSource(l, u > .8 ? u - .6 : u + .16, v); }
  doc.layers.push(l); sel = l.id; return true; }
const ACT = {
  cat: v => { cat = v; const l = inside(); sel = doc.layers.filter(y => !y.done && l.some(e => e.id === y.fx)).pop()?.id ?? null; },
  back: () => { // one step out, wherever you are
    if (tab === 'crop') return ACT.cancel();
    if (from) { tab = from; from = tool = cat = ''; } else if (tab === 'adjust' || tab === 'film') { if (desk.s.page && tool !== 'frame') desk.s.page = ''; else go(go.was || 'effects'); } else if (tool) tool = ''; else { cat = ''; sel = null; }
  },
  none: () => { if (layer()) ACT.delete(sel); },
  pick: v => {
    const y = layer();
    if (y?.type === 'fx' && y.fx === v) { tool = 'opacity'; return; }
    push(); if (y?.type === 'fx') Object.assign(y, { fx: v, lens: 1, blend: FX[v].blend }, FX[y.fx].cat === FX[v].cat ? {} : { ...place(v), scale: 1, angle: 0 }) /* same kind: keep it where it was put */; else if (add(newFx(v))) hint('fx', 'Drag the dot to place it. Pull the ring to turn and resize.');
  },
  fav: v => { fav = fav.includes(v) ? fav.filter(i => i !== v) : [v, ...fav]; keep.set('favourites', fav); note(fav.includes(v) ? 'Added to favourites' : 'Removed from favourites', 1600); },
  done: v => { const y = layer(); if (!y) return; y.done = true; sel = null; tool = ''; dirty = true; later(); if (from) { tab = from; from = cat = ''; } hint('done', 'Finished. Choose any effect or light to add another.', 3200); },
  grab: v => { const y = doc.layers.find(y => y.id === +v); if (!y) return; y.done = false; sel = y.id; if (tab === 'effects') { cat = FX[y.fx].cat; } if (!tool || tab === 'layers') return; tool = y.type === 'light' ? 'volume' : 'opacity'; },
  copy: v => { push(); const y = doc.layers.find(y => y.id === +v); if (doc.layers.length >= MAX) { undo.pop(); return note('You can use up to 12 layers. Remove one to add more.'); } const n = { ...y, id: uid++ }; doc.layers.splice(doc.layers.indexOf(y) + 1, 0, n); if (n.type === 'light') moveSource(n, n.lx + .06, n.ly + .04); else moveSource(n, n.x + .06, n.y + .04); sel = n.id; note('Duplicated', 1400); },
  mine: v => {
    const m = mine.find(m => m.id === v);
    if (preset === v) return dialog(`<h2>Remove ${esc(m.name)}?</h2><p>This photo keeps its edit.</p>` + acts(['no', 'close', 'Cancel'], ['go', 'bin', 'Remove', 'Remove']), (b, d) => { d.close(); if (b.dataset.v === 'go') { mine = mine.filter(m => m.id !== v); preset = ''; keep.set('presets', mine); panel(); } });
    push(); preset = v; doc = { ...whole({ adj: m.adj, film: m.film, look: m.look, amount: m.amount }), layers: m.layers.filter(l => l.type === 'light' || FX[l.fx]).map(l => ({ ...renew(l), id: uid++, mask: null, before: null, person: false })) }; sel = null; m.layers.forEach((l, i) => { if (l.person && doc.layers[i]) hidePerson(doc.layers[i].id, true); }); },
  tool: v => { tool = v; desk.s.pick = ''; if (v === 'erase') hint('erase', 'Brush over the parts you want to clear'); },
  blend: v => { push(); layer().blend = v; }, flip: v => { push(); flip(layer(), v === 'v'); },
  light: v => { let y = layer(); if (y?.type === 'light' && kind(y) === v) { tool = 'volume'; return; } push(); y = layer(); if (y?.type === 'light') { const n = newLight(v), was = [y.lx, y.ly, y.ax, y.ay]; uid--; Object.assign(y, LIGHTS[v], { kind: v }); [y.lx, y.ly, y.ax, y.ay] = y.set ? was : [n.lx, n.ly, n.ax, n.ay]; /* moved by hand? Then both handles stay put */ } else if (add(newLight(v))) LIGHTS[v].mode ? hint('light', 'Drag the bright dot to move the light') : hint('rays', 'Rays come from the bright parts. Drag the dot to change their direction.', 3600); },
  mode: v => { push(); layer().mode = +v; }, col: v => { push(); layer().col = v; },
  look: v => { if (!preset && doc.look === v) { if (v !== 'Original') tool = 'amount'; return; } push(); preset = ''; doc.look = v; doc.amount = 1; },
  choose: v => { sel = sel === +v ? null : +v; },
  open: v => { sel = +v; from = 'layers'; layer().done = false; if (layer().type === 'light') { tab = 'light'; tool = 'volume'; } else { tab = 'effects'; cat = FX[layer().fx].cat; tool = 'opacity'; } },
  guess: v => { const g = guess, y = layer(); guess = null; spot(); if (v && y && g) protect(y, g.c); },
  spot: () => spot(layer().mask.c),
  person: v => { spot(); const y = layer(); if (!v === !y.person) return; if (v) return hidePerson(y.id); push(); y.mask = y.before || null; y.before = null; y.person = false; },
  eye: v => { push(); const y = doc.layers.find(y => y.id === +v); y.on = !y.on; },
  delete: v => { push(); doc.layers = doc.layers.filter(y => y.id !== +v); if (sel === +v) { sel = null; tool = ''; if (from) { tab = from; from = cat = ''; } } note('Deleted. Undo brings it back.', 1800); },
  brush: v => { brush.erase = v === 'erase'; }, clear: () => { push(); const y = layer(); y.mask = y.before = null; y.person = false; },
  ratio: v => { setRatio(v); const c = $('crop'); c.classList.add('ease'); clearTimeout(setRatio.t); setRatio.t = setTimeout(() => c.classList.remove('ease'), 320); }, turn: () => bake(true, false), mirror: v => bake(false, v),
  docrop: () => { if (crop.w < .999 || crop.h < .999) bake(false, false, crop); go('effects'); },
  cancel: () => { const s = go.at; if (undo.length !== s.undo.length || undo.at(-1) !== s.undo.at(-1)) { back(s); undo = s.undo; redo = s.redo; preset = ''; dirty = true; later(); } go('effects'); },
};
// What the Adjust and Film panels need from here.
const desk = studio({
  get doc() { return doc; }, get photo() { return photo; }, get tab() { return tab; }, get thumb() { return thumb; }, get tiny() { return tiny; }, get eng() { return eng; }, $, push, draw, panel, note, hint, btn, ico, row, card, range, tone: () => tone(doc), idle: f => idle(f), busy: v => { sliding = v; if (!v) later(); },
  ic, get films() { return films; }, busyNow: () => !!g || sliding || handling || coasting || !!$('dlg').dataset.busy,
  keepFilm: (film, lut) => {
    const n = Math.max(0, ...films.map(m => +(m.name.match(/^My film (\d+)$/)?.[1] || 0))) + 1, opt = (v, icon, t, sub) => `<button data-v="${v}">${ic(icon)}<span>${t}<i>${sub}</i></span></button>`;
    dialog(`<h2>Keep this film</h2><label class="name">Name<input id="fname" type="text" maxlength="24" value="My film ${n}" autocomplete="off" enterkeyhint="done"></label><div class="opts">${opt('mine', 'mark', 'Add to my films', 'It comes first in Stock, ready for any photo.')}${lut ? opt('lut', 'cube', 'Make a LUT file', 'The colours only, for DaVinci Resolve and other editors. It goes to Downloads.') : ''}</div><div class="acts"><button class="calm" data-v="no">Cancel</button></div>`, async (b, d) => {
      const v = b.dataset.v, name = $('fname').value.trim() || 'My film ' + n; d.close();
      if (v === 'mine') { films = [{ id: 'f' + Date.now(), name, film }, ...films]; note(keep.set('films', films) ? `${name} is now in Stock` : 'There’s no room to keep this film', 2200); panel(); }
      if (v === 'lut') try { await device.save(new Blob([lut(name)], { type: 'application/octet-stream' }), `${name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Beamly'} ${stamp()}.cube`, 'application/octet-stream'); note('LUT saved to your Downloads folder', 2600); } catch (x) { console.error(x); note('Couldn’t save the LUT. Your phone may be out of storage.', 3600); }
    }, 'sheet'); $('dlg').onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'fname') { e.preventDefault(); e.target.blur(); } };
  },
  esc,
  // What the edge of the film says. It opens above the keyboard, and the photo changes as soon as it is closed.
  letters: d => { const f = doc.film, off = f.frPrint === 0;
    dialog(`<h2>${d.words ? 'Words' : 'Edge printing'}</h2>${names.films.length && !d.words ? `<div class="films">${names.films.map(n => `<button data-v="film">${esc(n)}</button>`).join('')}</div>` : ''}<label class="name">${d.words ? 'Words' : 'Film name'}<input id="fword" type="text" maxlength="28" value="${esc(f.frText)}" placeholder="${esc(names.film(f.frame, d))}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"></label><label class="name">${f.frame === 'stamp' ? 'Price' : 'Picture number'}<input id="fnum" type="number" inputmode="numeric" min="1" max="63" value="${f.frNum}" enterkeyhint="done"></label><div class="acts"><button data-v="off">${off ? 'Cancel' : 'Leave blank'}</button><button class="go" data-v="go">Print</button></div>`, (b, q) => {
      if (b.dataset.v === 'film') { $('fword').value = b.textContent; return; } const v = b.dataset.v, word = $('fword').value.trim(), num = Math.min(63, Math.max(1, Math.round(+$('fnum').value) || 12)); q.close(); if (v === 'off' && off) return; push(); Object.assign(doc.film, v === 'off' ? { frPrint: 0 } : { frPrint: 1, frText: word, frNum: num }); soft = true; panel(); draw();
    }, 'sheet'); $('dlg').onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } };
  },
  dropFilm: m => dialog(`<h2>Remove ${esc(m.name)}?</h2><p>This photo keeps its film.</p>` + acts(['no', 'close', 'Cancel'], ['go', 'bin', 'Remove', 'Remove']), (b, d) => { d.close(); if (b.dataset.v === 'go') { films = films.filter(q => q.id !== m.id); keep.set('films', films); panel(); } }),
});
Object.assign(ACT, desk.act);
function protect(y, m, quiet) {
  if (!quiet) push(); const p = photo, k = Math.min(1, 1400 / Math.max(p.width, p.height)), c = canvas(Math.round(p.width * k), Math.round(p.height * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  if (y.mask) { x.drawImage(y.mask.c, 0, 0, c.width, c.height); x.globalCompositeOperation = 'multiply'; } x.drawImage(m, 0, 0, c.width, c.height);
  y.before = y.mask; y.mask = { c, v: 0 }; y.person = true; dirty = true; soft = true; later(); if (!quiet) spot(m);
}
// Lights up the parts an effect will leave alone, for a moment or until spot() is called again.
function spot(m, stay) {
  const n = $('found'); clearTimeout(spot.t); n.className = ''; if (!m) { n.hidden = true; return; }
  const k = Math.min(1, 640 / Math.max(m.width, m.height)), w = n.width = Math.round(m.width * k), h = n.height = Math.round(m.height * k), x = n.getContext('2d', { willReadFrequently: true }); x.drawImage(m, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), g = Uint8Array.from({ length: w * h }, (_, i) => 255 - d.data[i * 4]), at = (a, b) => g[Math.min(h - 1, Math.max(0, b)) * w + Math.min(w - 1, Math.max(0, a))];
  for (let v = 0, i = 0; v < h; v++) for (let u = 0; u < w; u++, i++) { // a light tint, with a white line around it
    const e = Math.min(255, 1.6 * Math.max(Math.abs(at(u - 1, v) - at(u + 1, v)), Math.abs(at(u, v - 1) - at(u, v + 1)))) / 255, c = [168, 193, 216]; for (let k = 0; k < 3; k++) d.data[i * 4 + k] = c[k] + (255 - c[k]) * e; d.data[i * 4 + 3] = Math.max(g[i] * .4, e * 245);
  }
  x.putImageData(d, 0, 0);
  n.hidden = false; marks(); requestAnimationFrame(() => n.className = 'on'); if (!stay) spot.t = setTimeout(() => { n.className = ''; spot.t = setTimeout(() => n.hidden = true, 400); }, 1500);
}
// Puts a layer behind the people in the photo, by clearing it where they are. Erase and Bring back then work on the result.
async function hidePerson(id, quiet) {
  const p = photo;
  try {
    if (matte.p !== p) { finding = true; panel(); matte = { p, c: findPerson(p) }; }
    const m = await matte.c, y = doc?.layers.find(y => y.id === id); if (photo !== p || !y || y.person) return;
    if (!m) { if (!quiet) note('No person found in this photo. You can use Erase instead.', 3600); return; }
    if (!m.sure) { if (!quiet && layer() === y && tool === 'person') { guess = { id, c: m.c }; spot(m.c, true); } return; } // ask first
    protect(y, m.c, quiet);
  } catch (x) { console.error(x); matte = {}; if (!quiet) note('Couldn’t look for people on this phone. You can use Erase instead.', 3600); } finally { finding = false; if (doc) { panel(); draw(); } }
}
// Flips as seen on the photo, even when the effect is turned. The source stays where it is if the flipped effect still fills
// about as much of the photo. If not, the source moves to the opposite side too, so nothing is thrown out of view. Twice is always back to the start.
function flip(y, down) {
  if (y.type === 'light') { const [p, q] = down ? ['ly', 'ay'] : ['lx', 'ax'], at = y[p], to = 2 * at - y[q]; if (to < 0 || to > 1) y[p] = 1 - at; y[q] = y[p] + at - y[q]; return; }
  const f = FX[y.fx], a = photo.width / photo.height, k = down ? 'y' : 'x', p = f.pivot[down ? 1 : 0], n = Math.max(1, a / .75) * f.size * y.scale * (down ? 1 : .75 / a), at = y[k];
  const seen = (l, r) => Math.max(0, Math.min(1, at + r * n) - Math.max(0, at - l * n)), now = seen(p, 1 - p), then = seen(1 - p, p), m = down ? 'fv' : 'fh', [u, v] = y[m] ? [then, now] : [now, then];
  if (Math.min(u, v) < .8 * Math.max(u, v) || (down && FX[y.fx].cat === 'light_volume')) y[k] = 1 - at; y[m] = !y[m]; y.angle = -y.angle;
}
function setRatio(k = 'free') { const a = photo.width / photo.height, n = k.split(':'), r = k === 'free' ? 0 : k === 'orig' ? a : n[0] / n[1]; let w = 1, h = 1; if (r) { if (r > a) h = a / r; else w = r / a; } crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h, r, k }; }

// mirror is 'h', 'v' or nothing. Crop, rotate and flip make a new source photo. Masks and lights follow it.
function bake(turn, mirror, c = { x: 0, y: 0, w: 1, h: 1 }) {
  push(); const was = { w: photo.width, h: photo.height, a: photo.width / photo.height };
  { const x = Math.min(was.w - 1, Math.round(c.x * was.w)), y = Math.min(was.h - 1, Math.round(c.y * was.h)), w = Math.max(1, Math.min(was.w - x, Math.round(c.w * was.w))), h = Math.max(1, Math.min(was.h - y, Math.round(c.h * was.h))); // whole pixels, so a cut never softens the photo
    c = { x: x / was.w, y: y / was.h, w: w / was.w, h: h / was.h }; shot = seen(shot, turn, mirror, [x, y, w, h]); photo = print(shot); }
  const map = m => { if (!m) return null; const W = m.c.width, H = m.c.height, w = Math.max(1, Math.round(W * c.w)), h = Math.max(1, Math.round(H * c.h)), o = canvas(turn ? h : w, turn ? w : h), x = o.getContext('2d'); if (turn) { x.translate(h, 0); x.rotate(Math.PI / 2); } if (mirror === 'h') { x.translate(w, 0); x.scale(-1, 1); } if (mirror === 'v') { x.translate(0, h); x.scale(1, -1); } x.drawImage(m.c, -W * c.x, -H * c.y, W, H); return { c: o, v: 0 }; };
  const pt = (u, v) => { u = (u - c.x) / c.w; v = (v - c.y) / c.h; if (mirror === 'h') u = 1 - u; if (mirror === 'v') v = 1 - v; return turn ? [1 - v, u] : [u, v]; };
  const cover = r => Math.max(1, r / .75), grow = cover(was.a) / cover(photo.width / photo.height) / c.h / (turn ? was.a * c.w / c.h : 1);
  for (const y of doc.layers) {
    y.mask = map(y.mask); y.before = map(y.before);
    if (y.type === 'light') { [y.lx, y.ly] = pt(y.lx, y.ly); [y.ax, y.ay] = pt(y.ax, y.ay); y.unit = (y.unit || 1) * photo.height / was.h; if (mirror) y.hand = -(y.hand || 1); }
    else { y.scale *= grow; [y.x, y.y] = pt(y.x, y.y); if (mirror) { const k = 'f' + mirror; y[k] = !y[k]; y.angle = -y.angle; } if (turn) { y.angle += Math.PI / 2; if (y.angle > Math.PI) y.angle -= 2 * Math.PI; } }
  }
  const o = paint.box; if (o) turned = { turn, mirror, at: [o.x + (c.x + c.w / 2) * was.w * o.k, o.y + (c.y + c.h / 2) * was.h * o.k] };
  eng.setPhoto(photo); makeThumb(); fit(); setRatio();
}

$('bar').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; soft = true; ACT[b.dataset.a](b.dataset.v); panel(); draw(); });
let sliding = false;
$('panel').addEventListener('input', e => {
  const i = e.target, { a, v } = i.dataset; let shownAs;
  if (a === 'bsize') { brush.size = +i.value; { const f = frame(); ring(f.cx * f.w, f.cy * f.h); }; clearTimeout(ring.t); ring.t = setTimeout(() => $('ring').hidden = true, 700); }
  else {
    if (!sliding) { push(); sliding = true; }
    if (a === 'col') layer().col = i.value; else if (a === 'adj' || a === 'film') shownAs = desk.input(a, v, +i.value); else if (a === 'amount') doc.amount = +i.value; else if (a === 'lop') doc.layers.find(y => y.id === +v).opacity = +i.value; else layer()[v] = +i.value;
    draw();
  }
  if (i.type === 'range') { const s = a === 'fx' && FSL.find(s => s[0] === v); i.parentNode.querySelector('output').textContent = shownAs ?? (s ? s[5] : pct)(+i.value); i.style.setProperty('--p', 100 * (i.value - i.min) / (i.max - i.min) + '%'); }
});
// Two quick taps on a slider, or on its name, put it back. Both taps count as one step for Undo.
{
  let last = '', at = 0, n0 = 0, from = [0, 0];
  const of = t => t.type === 'range' ? t : t.closest?.('.nm,.sl>span')?.parentNode.querySelector('input[type=range]'), same = i => i.dataset.a + ':' + i.dataset.v;
  document.addEventListener('pointerdown', e => {
    const i = of(e.target), key = i?.dataset.z === undefined ? '' : same(i); if (!key) { last = ''; return; }
    if (last !== key || e.timeStamp - at > 380 || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 30) { last = key; at = e.timeStamp; from = [e.clientX, e.clientY]; n0 = undo.length; return; }
    last = ''; const n = n0, done = () => { removeEventListener('pointerup', done); removeEventListener('pointercancel', done); setTimeout(() => {
      const i = [...document.querySelectorAll('input[type=range][data-z]')].find(q => same(q) === key); if (!i) return; i.value = i.dataset.z; for (const t of ['input', 'change']) i.dispatchEvent(new Event(t, { bubbles: true }));
      if (undo.length > n + 1 && $('panel').contains(i)) undo.length = n + 1; touch(1);
    }, 30); }; addEventListener('pointerup', done); addEventListener('pointercancel', done);
  }, true);
}
$('panel').addEventListener('change', e => { sliding = false; later(); draw(); if (e.target.type === 'color' || ['adj', 'film'].includes(e.target.dataset.a)) panel(); $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; if (e.target.dataset.a === 'adj') hint('hold', 'Hold a finger on the photo to see it before your edits', 3200); });
addEventListener('pointerup', () => { if (sliding) setTimeout(() => { if (sliding) { sliding = false; later(); draw(); } }); }); // a slider put back where it began reports nothing
const STEPS = [.2, .3, .45, .65, 1, 1.5, 2, 3, 5, 8, 12];
$('zoom').onclick = e => { const v = e.target.closest('button')?.dataset.z; if (!v) return; if (v === '0') fit(); else view.z = (v > 0 ? STEPS.find(z => z > view.z * 1.04) : STEPS.findLast(z => z < view.z * .96)) || view.z; draw(); };
$('others').onclick = e => { const b = e.target.closest('button'); if (b) { ACT.grab(b.dataset.id); panel(); draw(); } };
$('cropper').onclick = () => go('crop');
// Drag a layer by its handle to put it in front of, or behind, the others.
$('panel').addEventListener('pointerdown', e => desk.down(e));
$('panel').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-grip]'); if (!b) return; e.preventDefault(); const box = $('panel').querySelector('.stack'), rows = [...box.children], at = rows.indexOf(b.closest('.lay')), me = rows[at], H = me.offsetHeight + 8, y0 = e.clientY, s0 = box.scrollTop; let to = at, y1 = y0, t;
  b.setPointerCapture(e.pointerId); me.classList.add('held'); touch(1);
  const move = () => {
    const d = y1 - y0 + box.scrollTop - s0; to = Math.min(rows.length - 1, Math.max(0, Math.round(at + d / H))); me.style.transform = `translateY(${Math.min((rows.length - 1 - at) * H, Math.max(-at * H, d))}px)`;
    rows.forEach((r, i) => { if (r !== me) r.style.transform = i > at && i <= to ? `translateY(${-H}px)` : i < at && i >= to ? `translateY(${H}px)` : ''; });
  };
  const roll = () => { const r = box.getBoundingClientRect(), v = y1 < r.top + 24 ? -5 : y1 > r.bottom - 24 ? 5 : 0; if (v) { box.scrollTop += v; move(); } t = requestAnimationFrame(roll); }; roll();
  b.onpointermove = e => { y1 = e.clientY; move(); };
  b.onpointerup = b.onpointercancel = e => { cancelAnimationFrame(t); b.onpointermove = b.onpointerup = b.onpointercancel = null; if (e.type === 'pointerup' && to !== at) shift(at, to); else panel(); };
});
$('panel').addEventListener('keydown', e => { const b = e.target.closest('[data-grip]'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!b || !d) return; e.preventDefault(); const n = doc.layers.length - 1 - doc.layers.findIndex(y => y.id === +b.dataset.grip); if (doc.layers[doc.layers.length - 1 - n - d]) shift(n, n + d); });
function shift(a, b) { push(); const l = doc.layers.reverse(); l.splice(b, 0, l.splice(a, 1)[0]); l.reverse(); panel(); draw(); }
$('tabs').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.tab; if (t) go(t); });
function go(t) {
  if (['effects', 'light', 'looks', 'layers'].includes(tab)) go.was = tab; desk.leave(); tab = t; tool = from = cat = ''; note('', 1); sel = t === 'light' ? doc.layers.filter(y => y.type === 'light' && !y.done).pop()?.id ?? null : null;
  if (t === 'crop') { go.at = { ...snap(), undo: [...undo], redo }; fit(); setRatio(); } panel(); draw();
}

// ---------- touch: one finger moves the effect or paints, two fingers zoom ----------
const pts = new Map(); let g = null;
const masking = () => layer() && tool === 'erase';
function ring(x, y) { const f = frame(), b = el.getBoundingClientRect(), d = brush.size * Math.min(f.aw * photo.width, f.ah * photo.height) * f.k; $('ring').hidden = false; Object.assign($('ring').style, { left: x - b.left + 'px', top: y - b.top + 'px', width: d + 'px', height: d + 'px' }); }
function stroke(a, b) {
  const y = layer(), f = frame(), m = y.mask, r = brush.size * Math.min(f.aw * photo.width, f.ah * photo.height) / 2 * m.c.width / photo.width, x = m.c.getContext('2d');
  const p = [a[0] * m.c.width, a[1] * m.c.height], q = [b[0] * m.c.width, b[1] * m.c.height], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (r * .22)));
  const c = brush.erase ? '0,0,0' : '255,255,255';
  for (let i = 1; i <= n; i++) { const u = p[0] + (q[0] - p[0]) * i / n, v = p[1] + (q[1] - p[1]) * i / n, s = x.createRadialGradient(u, v, r * .15, u, v, r); s.addColorStop(0, `rgba(${c},.34)`); s.addColorStop(1, `rgba(${c},0)`); x.fillStyle = s; x.fillRect(u - r, v - r, r * 2, r * 2); }
  m.v++;
}
el.addEventListener('pointerdown', e => {
  if (e.target.closest('.dot,#crop')) return; coasting = false; if (desk.s.pick && !pts.size) { const [u, v] = toUv(e.clientX, e.clientY); if (u >= 0 && v >= 0 && u <= 1 && v <= 1) { desk.picked(u, v); soft = true; panel(); draw(); } return; } el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); const uv = toUv(e.clientX, e.clientY), y = layer();
  clearTimeout(g?.wait); if (g?.peek) { g.peek = false; peek(false)(); }
  if (pts.size === 2 && framing()) { if (!g?.pushed) push(); g = { kind: 'framing', pushed: true }; return; }
  if (pts.size === 2) { if (g?.pushed) { const s = undo.pop(); doc = s.doc; sel = s.sel; } g = { kind: 'zoom' }; $('ring').hidden = true; panelSoon(); return; }
  if (pts.size > 2) return;
  g = { last: uv, start: [e.clientX, e.clientY], kind: masking() ? 'mask' : framing() ? 'framing' : (tab === 'effects' || tab === 'layers') && y?.type === 'fx' ? 'move' : 'pan' };
  if (g.kind !== 'mask') { const h = g; h.wait = setTimeout(() => { if (g === h && !h.moved && pts.size === 1) { h.peek = true; touch(1); peek(true)(); } }, 360); } // press and hold: the photo before
  if (g.kind === 'mask') {
    push(); g.pushed = true; const k = Math.min(1, 1400 / Math.max(photo.width, photo.height)), c = canvas(Math.round(photo.width * k), Math.round(photo.height * k));
    const x = c.getContext('2d'); if (y.mask) x.drawImage(y.mask.c, 0, 0, c.width, c.height); else { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    y.mask = { c, v: 0 }; ring(e.clientX, e.clientY); stroke(uv, uv); draw();
  }
});
const panelSoon = () => requestAnimationFrame(() => { panel(); draw(); });
el.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId) || !g) return; const before = [...pts.values()].map(p => [...p]); pts.set(e.pointerId, [e.clientX, e.clientY]); const now = [...pts.values()], y = layer();
  if (g.peek) return;
  if (g.kind === 'framing') { // the frame stays still and the picture moves inside it
    if (now.length < 2 && !g.moved && Math.hypot(e.clientX - (g.start?.[0] ?? -99), e.clientY - (g.start?.[1] ?? -99)) < 6) return; clearTimeout(g.wait); if (!g.pushed) { push(); g.pushed = true; }
    const F = doc.film, mid = p => p.length < 2 ? p[0] : [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], len = p => p.length < 2 ? 1 : Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, a = toUv(...mid(before)); F.frZoom = Math.min(4, Math.max(1, F.frZoom * len(now) / len(before)));
    const b = toUv(...mid(now)), room = mount(F, photo.width, photo.height).room; ['frX', 'frY'].forEach((k, i) => { if (room[i] > .001) F[k] = Math.min(1, Math.max(-1, F[k] + (a[i] - b[i]) * 2 / room[i])); }); g.moved = true; draw(); return;
  }
  if (g.kind === 'zoom') {
    if (now.length < 2) return; const mid = p => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], len = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, a = toUv(...mid(before));
    view.z = Math.min(12, Math.max(.2, view.z * len(now) / len(before))); const b = toUv(...mid(now)); slide(a[0] - b[0], a[1] - b[1]); draw(); return;
  }
  if (now.length > 1) return; const uv = toUv(e.clientX, e.clientY);
  if (g.kind === 'mask') { ring(e.clientX, e.clientY); stroke(g.last, uv); g.last = uv; draw(); return; }
  if (!g.moved && Math.hypot(e.clientX - g.start[0], e.clientY - g.start[1]) < 6) return;
  if (g.kind === 'move') { if (!g.moved) { push(); g.pushed = true; g.last = uv; } moveSource(y, y.x + uv[0] - g.last[0], y.y + uv[1] - g.last[1]); g.last = uv; }
  else { slide(g.last[0] - uv[0], g.last[1] - uv[1]); hold(); g.last = toUv(e.clientX, e.clientY); const d = Math.max(1, e.timeStamp - (g.t || e.timeStamp - 16)), o = before[0]; g.v = [0, 1].map(i => .6 * (now[0][i] - o[i]) / d + .4 * (g.v?.[i] || 0)); g.t = e.timeStamp; }
  g.moved = true; clearTimeout(g.wait); draw();
});
let tapAt = 0;
const lift = e => { if (!pts.delete(e.pointerId)) return; $('ring').hidden = true; if (pts.size) return; clearTimeout(g?.wait); if (g?.peek) { g = null; tapAt = 0; peek(false)(); return; } if (g?.kind === 'framing' && g.pushed) panelSoon(); if (g && !g.moved && g.kind !== 'mask' && g.kind !== 'zoom') { const t = performance.now(); if (t - tapAt < 320) { fit(); draw(); } tapAt = t; } if (g?.pushed) { $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; } const v = g?.kind === 'pan' && g.moved && view.z > 1 && e.type === 'pointerup' && e.timeStamp - g.t < 70 && Math.hypot(...g.v) > .15 && g.v; g = null; later(); if (v) coast(...v); else draw(); };
el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
el.addEventListener('wheel', e => { e.preventDefault(); const a = toUv(e.clientX, e.clientY); view.z = Math.min(12, Math.max(.2, view.z * Math.exp(-e.deltaY * .002))); const b = toUv(e.clientX, e.clientY); slide(a[0] - b[0], a[1] - b[1]); follow = true; draw(); }, { passive: false });

// Moving the source carries the whole light or effect with it, so its direction and size never change.
const lim = v => Math.min(3, Math.max(-2, v)); // a light can stand well outside the photo
function moveSource(y, u, v) {
  if (y.type === 'light') { const a = lim(u), b = lim(v); y.ax += a - y.lx; y.ay += b - y.ly; y.lx = a; y.ly = b; } else { y.x = Math.min(1.6, Math.max(-.6, u)); y.y = Math.min(1.6, Math.max(-.6, v)); }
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
  n.addEventListener('pointerdown', e => { n.setPointerCapture(e.pointerId); push(); handling = true; const y = layer(); from = { p: toUv(e.clientX, e.clientY), h: hands(y)[k], aim: !k && y.type === 'light' && [y.ax, y.ay] }; });
  n.addEventListener('pointermove', e => { if (!from) return; const [u, v] = toUv(e.clientX, e.clientY); layer().set = 1; const y = layer(); move(y, from.h[0] + u - from.p[0], from.h[1] + v - from.p[1]);
    if (from.aim) { // carried outside the photo, a lamp keeps shining on the spot it was lighting
      const out = Math.max(0, -y.lx, y.lx - 1, -y.ly, y.ly - 1), w = Math.min(1, out / .15), d = [y.lx - from.h[0], y.ly - from.h[1]]; [y.ax, y.ay] = from.aim.map((v, i) => { const on = v >= 0 && v <= 1, to = v + d[i] * (on ? 1 - w : 1); return on && out ? Math.min(1, Math.max(0, to)) : to; });
    }
    draw(); });
  for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, () => { if (from) { from = null; handling = false; later(); panel(); draw(); } });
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
    shown = false; const b = e.target.closest('#bar .o, #bar .card, header button'); if (!b || b.id === 'cmp') return; from = [e.clientX, e.clientY];
    t = setTimeout(() => {
      if (!b.isConnected) return; shown = true; tip.textContent = b.getAttribute('aria-label') || b.textContent; tip.hidden = false; const r = b.getBoundingClientRect(), w = tip.offsetWidth, top = r.top > 120;
      tip.style.left = Math.min(innerWidth - w - 10, Math.max(10, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (top ? r.top - tip.offsetHeight - 10 : r.bottom + 10) + 'px';
    }, 420);
  }, true);
  document.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) hide(); }, true);
  for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, hide, true);
  document.addEventListener('click', e => { if (shown) { shown = false; e.preventDefault(); e.stopPropagation(); } }, true); // looking is not choosing
  document.addEventListener('contextmenu', e => e.preventDefault());
}

// ---------- top bar ----------
document.fonts && Promise.all(FONTS.map(f => document.fonts.load(f, 'BEAMLY 012'))).catch(() => {}); // the words on a film's edge need them, so they are ready before the first frame
$('cropper').innerHTML = ic('crop'); $('save').textContent = 'Save'; for (const i of ['close', 'undo', 'redo', 'cmp']) $(i).innerHTML = ic(i); $('about').innerHTML = ic('info'); $('aim').innerHTML = ic('angle'); $('zoom').children[0].innerHTML = ic('minus'); $('zoom').children[2].innerHTML = ic('plus'); $('open').innerHTML = ic('photo') + 'Choose a photo';
const acts = (...b) => `<div class="acts">${b.map(([v, icon, label, go]) => `<button class="${go ? 'go' : ''}" data-v="${v}" >${go || label}</button>`).join('')}</div>`;
const OK = acts(['ok', 'done', 'Close', 'Close']);
$('undo').onclick = () => step(undo, redo); $('redo').onclick = () => step(redo, undo);
const peek = v => () => { if (orig !== v && doc) { orig = v; note(v ? 'Before' : '', v ? 0 : 1); draw(); } };
$('cmp').addEventListener('pointerdown', peek(true)); for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup']) $('cmp').addEventListener(t, peek(false));
$('cmp').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') peek(true)(); }); $('cmp').addEventListener('contextmenu', e => e.preventDefault());
$('close').onclick = leave;
function home() { note('', 1); keep.set('open', null); document.body.dataset.screen = 'home'; photo = shot = doc = null; undo = []; redo = []; sel = null; dirty = false; }
// Home appears at once. The edit is kept in the background, and nothing opens until that is done.
let leaving = null;
async function leave() {
  if (!doc || leave.on) return; leave.on = true; clearTimeout(later.t);
  try {
    const changed = undo.length, show = () => { home(); if (changed) { $('scroll').scrollTop = 0; hint('hold', 'Hold an edit to remove it', 3200); } }; // a changed edit is now the first one
    if (!dirty) { leaving = saveDraft.on; show(); await leaving; await recent(); return; }
    const thumb = await picture(large()).catch(() => ''); leaving = saveDraft(thumb); cards(await shaped([{ id: draft, at: Date.now(), thumb }, ...(recent.list || []).filter(e => e.id !== draft)].slice(0, drafts.KEEP))); show(); await leaving; await recent();
  } finally { leave.on = false; }
}

// ---------- your edit is kept as you go ----------
function later() { clearTimeout(later.t); later.t = setTimeout(() => { if (g || sliding || handling) later(); else saveDraft(); }, 1200); }
async function picture(max) { const [w, h] = extent(), k = max / Math.max(w, h); return (await eng.render(shown(snap().doc), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), () => {})).toDataURL('image/jpeg', .82); }
const large = () => (recent.list || []).length < 3 ? 1200 : 720; // the first few show large on the home screen
async function saveDraft(small) {
  if (!doc || !dirty) return saveDraft.on; clearTimeout(later.t);
  const id = draft, src = photo, { base, ...view } = shot, d = snap().doc, n = uid, at = Date.now(); dirty = false; const png = m => m ? drafts.file(m, m.c, 'image/png') : null;
  // One after the other, so an older version can never land on top of a newer one.
  return saveDraft.on = Promise.resolve(saveDraft.on).then(async () => { try {
    const layers = await Promise.all(d.layers.map(async l => ({ ...l, before: await png(l.before), mask: await png(l.mask) })));
    const file = await drafts.file(base, base, 'image/jpeg', .97), thumb = small ?? ((photo === src && !$('dlg').dataset.busy ? await picture(large()).catch(() => '') : '') || recent.list?.find(e => e.id === id)?.thumb || '');
    await drafts.save({ id, at, thumb, photo: file, view, doc: { ...d, layers }, uid: n });
  } catch (x) { console.error(x); if (draft === id) dirty = true; if (!saveDraft.told) { saveDraft.told = true; note('This edit can’t be kept for later. Your phone may be low on storage.', 4000); } } });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveDraft(); });
async function recent() { let l = []; try { l = await drafts.list(); } catch (x) { console.error(x); } cards(recent.list = await shaped(l)); }
const ago = t => { const d = new Date(t), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), k = Math.round((day(n) - day(d)) / 864e5); return k < 1 ? 'Today, ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : k < 2 ? 'Yesterday' : k < 7 ? d.toLocaleDateString([], { weekday: 'long' }) : d.toLocaleDateString([], { day: 'numeric', month: 'long' }); };
// Your edits are a gallery, and each goes under the shorter column. While that would leave the screen bare, they show large instead, one to a row.
const tall = e => e.tall || 1, shaped = l => Promise.all(l.map(e => e.tall || !e.thumb ? e : new Promise(ok => { const i = new Image(); i.onload = () => ok({ ...e, tall: i.naturalHeight / i.naturalWidth }); i.onerror = () => ok(e); i.src = e.thumb; })));
function columns(l) {
  const s = getComputedStyle(document.documentElement), [t, r, b, f] = ['--t', '--r', '--b', '--l'].map(k => parseFloat(s.getPropertyValue(k)) || 0), w = innerWidth - r - f - 32, room = innerHeight - t - b - 260;
  for (let n = Math.min(l.length, Math.max(2, Math.floor(w / 240))); n > 1; n--) {
    const c = Array.from({ length: n }, () => ({ h: 0, l: [] })); for (const e of l) { const k = c.reduce((a, b) => b.h < a.h - 1 ? b : a); k.l.push(e); k.h += tall(e) * (w - 8 * (n - 1)) / n + 8; }
    if (Math.max(...c.map(k => k.h)) > room * .75) return c.map(k => k.l);
  }
  return [l];
}
function cards(l) {
  cards.now = l; document.body.dataset.edits = l.length ? 'some' : 'none';
  morph($('grid'), l.length ? columns(l).map(c => `<div>${c.map(e => `<div class="past" style="--a:${tall(e).toFixed(4)}"><button data-id="${e.id}" aria-label="Open the edit from ${ago(e.at)}">${e.thumb ? `<img src="${e.thumb}" alt="">` : ''}</button><button class="x" data-x="${e.id}" aria-label="Remove the edit from ${ago(e.at)}"></button></div>`).join('')}</div>`).join('') : '');
}
const lay = () => cards.now && cards(cards.now); addEventListener('resize', lay);
{ let t = 0; const stop = () => clearTimeout(t); $('scroll').addEventListener('pointerdown', e => { const p = e.target.closest('.past'); stop(); if (p) t = setTimeout(() => { touch(1); $('scroll').held = true; p.lastElementChild.click(); }, 480); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) $('scroll').addEventListener(k, stop); }
$('scroll').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; if ($('scroll').held && b.dataset.id) { $('scroll').held = false; return; } $('scroll').held = false; // a long press asks about removing it
  await leaving; if (b.dataset.x) return dialog('<h2>Remove this edit?</h2><p>Photos already saved to your gallery stay there.</p>' + acts(['no', 'close', 'Cancel'], ['go', 'bin', 'Remove', 'Remove']), async (c, d) => { d.close(); if (c.dataset.v === 'go') { await drafts.remove(b.dataset.x); recent(); } });
  reopen(b.dataset.id, b);
};
async function reopen(id, b, again) {
  const r = recent.list?.find(r => r.id === id); if (!r || opening.on) return; opening.on = true; opened(b);
  try {
    const mask = async m => m ? { c: await viaImage(m), v: 0 } : null, c = await viaImage(r.photo), layers = await Promise.all(r.doc.layers.map(async l => ({ ...l, mask: await mask(l.mask), before: await mask(l.before) }))); drafts.from(c, r.photo);
    start(c, r.id, r.view && { base: c, ...r.view }, again); doc = { ...whole(r.doc), layers: layers.filter(l => l.type === 'light' || FX[l.fx]).map(renew) }; uid = r.uid; panel(); draw();
  } catch (x) { console.error(x); dialog('<h2>Couldn’t open that edit</h2><p>It may be damaged. You can remove it and start again.</p>' + OK, (b, d) => d.close()); } finally { opening.on = false; opened(); }
}
async function savePreset() {
  if (!edited()) return note('Add an effect, light or look first');
  const n = Math.max(0, ...mine.map(m => +(m.name.match(/\d+$/) || 0))) + 1, d = snap().doc, m = { id: 'p' + Date.now(), name: 'Preset ' + n, thumb: await picture(150), adj: d.adj, film: d.film, look: d.look, amount: d.amount, layers: d.layers.map(l => ({ ...l, mask: null, before: null })) };
  mine = [m, ...mine]; preset = m.id; note(keep.set('presets', mine) ? m.name + ' is now in Looks' : 'There’s no room to save this preset', 1800); panel(); draw();
}

const TYPES = { jpeg: ['JPG', 'Most common'], png: ['PNG', 'No loss'], webp: ['WebP', 'Smallest file'] };
const blobOf = (c, type, q) => new Promise((r, x) => c.toBlob(b => b ? r(b) : x(new Error('memory')), 'image/' + type, q / 100));
const weight = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB`;
// The last choices are kept. A size larger than this photo falls back to full size: enlarging adds no detail.
// The saving screen. A line of light passes down the picture, and below it the negative is still waiting. Only transforms move, so it stays smooth while the phone works.
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function developing(d) {
  const shot = d.querySelector('.shot'), pic = d.querySelector('.print'), ctl = d.querySelector('.ctl'), before = pic.getBoundingClientRect(), img = d.querySelector('#done'); d.classList.add('busy');
  ctl.innerHTML = '<div class="count"><b>0</b><i>%</i></div><p class="now" role="status"></p>'; d.querySelector('.bar').style.visibility = 'hidden';
  pic.insertAdjacentHTML('beforeend', `<div class="neg"><img src="${img.src || thumb}" alt=""></div><div class="beam"></div>`); const neg = pic.querySelector('.neg'), inner = neg.firstChild, beam = pic.querySelector('.beam'), num = ctl.querySelector('b'), now = ctl.querySelector('.now');
  const after = pic.getBoundingClientRect(); play(pic, [{ transform: `translate(${before.left + before.width / 2 - after.left - after.width / 2}px,${before.top + before.height / 2 - after.top - after.height / 2}px) scale(${before.width / after.width})` }, { transform: 'none' }], 460); play(ctl, [{ opacity: 0 }, { opacity: 1 }], 300); play(neg, [{ opacity: 0 }, { opacity: 1 }], 380);
  let at = 0, from = 0, t0 = 0, ms = 1, raf = 0; const H = () => pic.offsetHeight, set = v => { neg.style.transform = `translateY(${v * 100}%)`; inner.style.transform = `translateY(${-v * 100}%)`; beam.style.transform = `translateY(${v * H()}px)`; num.textContent = Math.round(v * 100); };
  const value = () => from + (at - from) * (k => 1 - (1 - k) ** 2)(Math.min(1, (performance.now() - t0) / ms)), tick = () => { set(value()); raf = performance.now() - t0 < ms ? requestAnimationFrame(tick) : 0; };
  const to = (v, time = 620) => { from = value(); at = Math.max(at, v); t0 = performance.now(); ms = calm() ? 1 : time; if (!raf) raf = requestAnimationFrame(tick); }; set(0);
  return { to, say: s => { now.textContent = s; }, done: () => new Promise(r => { to(1, 420); setTimeout(r, calm() ? 0 : 440); }),
    finish(title, text, more) { cancelAnimationFrame(raf); neg.remove(); beam.remove(); const a = pic.getBoundingClientRect(); ctl.innerHTML = `<h2>${title}</h2><p>${text}</p>${more}`; d.classList.add('ok'); const b = pic.getBoundingClientRect(); play(pic, [{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`, filter: 'brightness(1.7)' }, { transform: 'none', filter: 'none' }], 520); play(ctl, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 360); } };
}
$('save').onclick = () => {
  const [pw, ph] = extent(), L = Math.max(pw, ph), least = Math.ceil(64 * L / Math.min(pw, ph)), now = shown(doc);
  const set = { size: 'full', long: 1350, type: 'jpeg', q: 92, ...keep.get('export', {}) }, side = { full: L, medium: 2048, small: 1080 };
  const sizes = [['full', 'Full'], ['medium', 'Medium'], ['small', 'Small'], ['custom', 'Custom']].filter(([k]) => k === 'full' || k === 'custom' || side[k] < L * .9);
  let size = sizes.some(s => s[0] === set.size) ? set.size : 'full', typed = null, pieces, made = '', turn = 0;
  const long = v => Math.min(L, Math.max(least, v)), dims = () => { if (size === 'custom' && typed) return typed; const k = (size === 'custom' ? long(set.long) : side[size]) / L; return [Math.round(pw * k), Math.round(ph * k)]; };
  const chip = (a, v, label, sub) => `<button data-a="${a}" data-v="${v}">${label}<i>${sub}</i></button>`;
  const d = $('dlg'), q = s => d.querySelector(s), store = () => keep.set('export', set);
  const guess = async () => {
    const mine = ++turn, [w, h] = dims(); q('#kb').textContent = '';
    try {
      if (made !== w + 'x' + h) { const c = await eng.sample(now, w, h); if (mine !== turn) return; pieces = c; made = w + 'x' + h; }
      const b = await blobOf(pieces, set.type, set.q); if (mine === turn && q('#kb')) q('#kb').textContent = 'about ' + weight(b.size * w * h / (pieces.width * pieces.height));
    } catch (x) { console.warn(x); }
  };
  const soon = () => { ++turn; clearTimeout(guess.t); guess.t = setTimeout(() => { if (d.open && q('#kb')) guess(); }, 140); };
  const show = keepText => {
    const [w, h] = dims(), tall = d.offsetHeight; q('#dims').textContent = `${w} × ${h} pixels`; q('#own').hidden = size !== 'custom'; q('#fine').hidden = set.type === 'png';
    const slide = chosen(d); for (const b of d.querySelectorAll('button[data-a]')) b.setAttribute('aria-pressed', b.dataset.v === (b.dataset.a === 'size' ? size : set.type)); slide();
    if (show.up) resheet(d, tall); show.up = 1; if (keepText !== 'w') q('#ow').value = w; if (keepText !== 'h') q('#oh').value = h;
    const r = q('#fine input'); r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); q('#fine output').textContent = set.q; soon();
  };
  // The picture stays in view the whole time: first as it is, then as a negative that develops while the file is made.
  dialog(`<div class="bar"><button class="o" data-v="no" aria-label="Close">${ic('close')}</button><span>Save photo</span></div>
    <div class="shot"><div class="print" style="--ar:${pw / ph}"><img id="done" alt="Your finished photo"></div></div>
    <div class="ctl"><p id="sum"><span id="dims"></span><span id="kb"></span></p><h3>Size</h3><div class="pick">${sizes.map(([k, n]) => chip('size', k, n, k === 'custom' ? 'Your own' : side[k])).join('')}</div>
    <div id="own"><label>Width<input id="ow" type="number" inputmode="numeric" enterkeyhint="done"></label><span>×</span><label>Height<input id="oh" type="number" inputmode="numeric" enterkeyhint="done"></label></div>
    <h3>Format</h3><div class="pick">${Object.entries(TYPES).map(([k, t]) => chip('type', k, ...t)).join('')}</div>
    <label id="fine" class="sl">Quality<output></output><input type="range" min="50" max="100" data-a="q" data-v="q" data-z="92" value="${set.q}"></label>`
    + `<div class="acts"><button data-v="preset">Keep as preset</button><button class="go" data-v="go">Save to gallery</button></div></div>`, async b => {
    const { a, v } = b.dataset;
    if (a === 'size') { size = set.size = v; typed = null; store(); return show(); }
    if (a === 'type') { set.type = v; store(); return show(); }
    if (v === 'no') return d.close(); if (v === 'preset') { d.close(); return savePreset(); }
    if (v !== 'go') return;
    const [w, h] = dims(); ++turn; clearTimeout(guess.t); pieces = null;
    d.dataset.busy = 1; d.onclick = d.oninput = d.onchange = null; const kind = set.type === 'jpeg' ? 'JPG' : set.type === 'webp' ? 'WebP' : 'PNG', dev = developing(d);
    try {
      dev.say(`${w} × ${h} pixels`); const out = await eng.render(now, w, h, p => dev.to(p * .82));
      dev.say(`Making the ${kind} file`); dev.to(.88); const blob = await blobOf(out, set.type, set.q);
      dev.say('Putting it in your gallery'); dev.to(.95); const ref = await device.save(blob, `Beamly_${stamp()}.${set.type === 'jpeg' ? 'jpg' : set.type}`, blob.type); await dev.done(); delete d.dataset.busy; if (!d.open) d.showModal(); touch(2);
      dev.finish(`<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.8l5 5L19.5 7"/></svg>Saved`, `${device.native ? 'In your gallery, in the Beamly album' : 'In your downloads'}<br>${w} × ${h} pixels, ${kind}, ${weight(blob.size)}`, acts(...(device.canShare(ref) ? [['share', 'share', 'Share', '']] : []), ['ok', 'done', 'Done', 'Done']));
      d.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v === 'share') device.share(ref, blob); else d.close(); };
    } catch (x) { console.error(x); delete d.dataset.busy; dialog(`<h2>Couldn’t save</h2><p>${x.message === 'storage' ? 'Your phone may be out of storage. Free up some space and try again.' : 'Your phone ran out of memory. Close other apps, or choose a smaller size.'}</p>` + OK, (b, d) => d.close()); }
    draw();
  }, 'export');
  picture(1000).then(u => { const n = q('#done'); if (n) { n.src = u; n.decode().catch(() => {}).then(() => n.closest('.print')?.classList.add('in')); } }).catch(console.warn);
  // Width and height stay linked, so the picture is never stretched.
  const type = (e, done) => {
    const i = e.target.id, n = Math.round(+e.target.value); if (i !== 'ow' && i !== 'oh') return;
    const mine = i === 'ow' ? pw : ph, want = n * L / mine, ok = n > 0 && want >= least - 1 && want <= L + 1; if (!ok && !done) return;
    set.long = Math.round(long(n > 0 ? want : set.long)); store(); typed = !ok ? null : i === 'ow' ? [n, Math.min(ph, Math.round(n * ph / pw))] : [Math.min(pw, Math.round(n * pw / ph)), n]; show(done ? '' : i[1]);
  };
  d.oninput = e => { if (e.target.type === 'range') { set.q = +e.target.value; store(); show(); } else type(e, false); };
  d.onchange = e => type(e, true); d.onkeydown = e => { if (e.key === 'Enter' && e.target.type === 'number') { e.preventDefault(); e.target.blur(); } };
  show();
};
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };

// ---------- opening photos ----------
let decoded = '';
// Another photo waits for a save, a photo being opened and the way home to finish. Otherwise the two would end up in one picture.
const pause = ms => new Promise(r => setTimeout(r, ms)), free = async () => { while ($('dlg').dataset.busy || leave.on || opening.on) await pause(150); };
const opening = async f => { await free(); opening.on = true; try { clearTimeout(later.t); opened($('open')); await leaving; await saveDraft(); await open(f); } finally { opening.on = false; } };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };
// See-through parts become white, as on paper.
function paper(img, w, h) { const k = eng.room(w, h), c = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c; }
function blank(c) { const t = canvas(24, 24), x = t.getContext('2d'); x.drawImage(c, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 12) return false; return true; }
async function viaImage(blob) { const u = URL.createObjectURL(blob), i = new Image(); try { i.src = u; await i.decode(); const c = paper(i, i.naturalWidth, i.naturalHeight); c.exact = c.width === i.naturalWidth; return c; } finally { URL.revokeObjectURL(u); } }
async function viaBitmap(blob) { const i = await createImageBitmap(blob, { imageOrientation: 'from-image' }); try { return paper(i, i.width, i.height); } finally { i.close(); } }
async function open(file) {
  try {
    const blob = await file.arrayBuffer().then(b => new Blob([b], { type: file.type }), async x => { console.warn(x); const b = await device.picked().catch(() => null); if (!b) throw x; return b; }); let c, err; // read it fully first: a picked photo's link can expire
    const read = async (blob, by) => { for (const [n, f] of [['image', viaImage], ['bitmap', viaBitmap]]) { try { const r = await f(blob), dark = blank(r); if (!c || !dark) { c = r; decoded = `Decoder: ${by || n}${dark ? ', dark' : ''}.`; if (n === 'image' && r.exact && blob.size < 24e6) drafts.from(c, blob); } if (!dark) break; } catch (x) { err = x; } } };
    await read(blob); if (!c) { const b = await device.decoded().catch(() => null); if (b) await read(b, 'phone'); } // HEIC and others that only the phone itself can read
    if (!c) throw err; start(c);
  } catch (x) { console.error(x); opened(); dialog('<h2>Couldn’t open that photo</h2><p>Try a JPG, PNG, WebP or HEIC picture.</p>' + OK, (b, d) => d.close()); }
}
function start(c, id = 'e' + Date.now(), view = null, again = false) {
  draft = id; preset = ''; pace = 1; keep.set('open', { id, again }); clearTimeout(start.t); if (again) start.t = setTimeout(() => { if (doc && draft === id) keep.set('open', { id }); }, 2e4);
  shot = view || origin(c); photo = c = print(shot); doc = { adj: { ...ZERO }, film: { ...FILM0 }, look: 'Original', amount: 1, layers: [] }; undo = []; redo = []; sel = null; dirty = false; tab = 'effects'; tool = ''; go.was = 'effects'; from = cat = ''; matte = {}; guess = null; spot(); panel.cats = 0; fit();
  if (!eng.setPhoto(c)) dialog('<h2>Photo didn’t draw</h2><p>Please send this to the developer:</p><small>' + esc(`${eng.info.gpu}, max ${eng.info.max}, ${eng.info.photo}. ${decoded}`) + '</small>' + OK, (b, d) => d.close());
  makeThumb(); panel.was = paint.box = turned = null; coasting = false; opened(); document.body.dataset.screen = 'edit'; panel(); draw();
  const f = frame(), m = [f.cx * f.w, f.cy * f.h]; spin(el, m, m, 0, .94, .94, 420, 0);
  const warm = Object.entries(LOOKS), next = () => { if (photo !== c) return; if (eng.warm()) return idle(next); const n = warm.shift(); if (!n) return; lookThumb(...n); idle(next); }; setTimeout(next, 900); // ready before the Looks are opened
}
const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 60);
// Shows that a photo is on its way in.
// A press spreads from the finger, as everywhere else on Android. Drawn on top, so nothing on the page changes.
{
  let now = null; const end = () => { const r = now; now = null; if (!r) return; clearTimeout(r.wait); if (r.n) { const a = play(r.n, [{ opacity: 1 }, { opacity: 0 }], 260); if (a) a.onfinish = () => r.n.remove(); else r.n.remove(); } };
  document.addEventListener('pointerdown', e => {
    end(); const b = e.target.closest('button,summary'); if (!b || b.disabled || b.matches('.dot,.grip,[data-wheel]')) return; const r = now = { x: e.clientX, y: e.clientY };
    r.wait = setTimeout(() => { // a moment later, so that scrolling a list doesn't flash
      const t = b.classList.contains('card') ? b.firstElementChild : b, q = t.getBoundingClientRect(), n = r.n = document.createElement('div'), i = document.createElement('i'), R = Math.hypot(Math.max(r.x - q.left, q.right - r.x), Math.max(r.y - q.top, q.bottom - r.y)); if (!q.width) return;
      n.className = 'ripple'; n.of = b; Object.assign(n.style, { left: q.left + 'px', top: q.top + 'px', width: q.width + 'px', height: q.height + 'px', borderRadius: getComputedStyle(t).borderRadius }); Object.assign(i.style, { left: r.x - q.left - R + 'px', top: r.y - q.top - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' }); n.append(i);
      const d = $('dlg'); if (d.open) { const o = d.getBoundingClientRect(); n.style.left = q.left - o.left + 'px'; n.style.top = q.top - o.top + d.scrollTop + 'px'; n.style.position = 'absolute'; } (d.open ? d : document.body).append(n); play(i, [{ transform: 'scale(.25)' }, { transform: 'none' }], 320); setTimeout(() => { if (r !== now) n.remove(); }, 900);
    }, 50);
  }, true);
  for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, e => { if (k === 'pointerup' && now && !now.n) { const r = now; setTimeout(() => { if (now === r) end(); }, 70); } else end(); }, true);
  // A tick under the finger where a slider passes its usual value, and when a tool is chosen.
  let was = null; document.addEventListener('input', e => { const i = e.target; if (i.type !== 'range' || i.dataset.z === undefined) return; const at = Math.abs(i.value - i.dataset.z) < (i.max - i.min) * .012; if (at && was === false) touch(0); was = at; }, true);
  document.addEventListener('click', e => { if (e.target.closest('#tabs button,.card,.seg button,.pick button,#panel .t')) touch(0); }, true);
}
// A sheet follows the finger down and leaves when it is pulled far or flicked.
$('dlg').addEventListener('pointerdown', e => {
  const d = $('dlg'); if (!d.classList.contains('sheet') || d.dataset.busy || !e.target.closest('.grab,h2')) return; const y0 = e.clientY, t0 = e.timeStamp; let by = 0;
  const move = e => { by = Math.max(0, e.clientY - y0); d.style.transition = 'none'; d.style.transform = `translateY(${by}px)`; }, up = e => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); d.style.transition = d.style.transform = ''; if (by > 110 || (by > 24 && by / Math.max(1, e.timeStamp - t0) > .5)) { play(d, [{ transform: `translateY(${by}px)` }, { transform: 'translateY(105%)' }], 240); d.close(); } else if (by) play(d, [{ transform: `translateY(${by}px)` }, { transform: 'none' }], 240); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
function opened(b) { document.querySelectorAll('.busy').forEach(n => n.classList.remove('busy')); b?.classList.add('busy'); const w = b?.id === 'open'; $('open').innerHTML = w ? '<i class="ring"></i>Opening…' : ic('photo') + 'Choose a photo'; }
$('open').onclick = () => $('file').click(); $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) opening(f); };
$('about').onclick = () => dialog(`<div class="bar"><button class="o" data-v="no" aria-label="Back">${ic('left')}</button>About</div><p class="lead">Beamly works entirely on your phone. No ads, no accounts, and your photos are never collected or uploaded.</p>`
  + (update.can ? `<button class="item" data-v="check">Check for updates<i>${update.version ? 'You have ' + esc(update.version) : ''}</i></button>` : '') + (names.can ? `<button class="item flip" role="switch" aria-checked="${names.on}" data-v="names"><span>Real camera and film names<i>Such as Hasselblad, IMAX and Kodak. Off shows Beamly’s own names.</i></span><b></b></button>` : '') + '<button class="item" data-v="speed">Speed test<i>See how fast each tool runs on this phone</i></button><hr>'
  + [['Privacy', 'Beamly opens only the photos you choose. Saved copies go to the Beamly album in your gallery, without location details. Your last ' + drafts.KEEP + ' edits are kept inside the app. Hold one on the home screen to remove it. ' + (update.can ? 'It goes online for one thing only: to ask GitHub if there is a newer version.' : 'It has no internet access.')],
    ['Licences', 'Every effect was made for this app. ' + (names.can ? 'Camera and film names describe what a frame looks like. They are trademarks of their owners, who have no link to Beamly.' : 'The names printed on the film are Beamly’s own, and it has no link to any film or camera maker.') + ' The logo is set in Unbounded and the edge printing in Barlow Condensed and Doto, all under the SIL Open Font License. Icons are by Lucide. Behind person uses the MODNet and NanoDet models (Apache 2.0) and ONNX Runtime (MIT).'],
    ['Technical details', esc(`${update.version ? 'Version ' + update.version + '. ' : ''}Graphics: ${eng?.info.gpu || 'none'}. Last photo: ${eng?.info.photo || 'none'}. ${decoded}`)]].map(([t, p]) => `<details><summary class="item">${t}</summary><p>${p}</p></details>`).join(''), async (b, d) => {
  if (b.dataset.v === 'names') { names.on = !names.on; b.setAttribute('aria-checked', names.on); touch(0); return; } if (b.dataset.v === 'speed') return speedTest(); if (b.dataset.v !== 'check') return d.close(); if (b.disabled) return; b = b.querySelector('i'); const row = b.parentNode;
  row.disabled = true; b.textContent = 'Checking…'; let t = 'You have the newest version';
  try { if (await look()) { if (b.isConnected) offer(); return; } } catch (x) { console.error(x); t = 'Couldn’t check. Are you online?'; }
  b.textContent = t; row.disabled = false;
}, 'page');

// How long this phone needs for one picture, for each kind of work.
async function speedTest() {
  const d = $('dlg'), q = Math.min(devicePixelRatio || 1, 2.5, 1800 / Math.max(innerWidth, innerHeight)), w = Math.round(innerWidth * q), h = Math.round(innerHeight * q); await leaving; if (photo) return;
  dialog('<h2>Testing…</h2><p>This takes up to a minute. Keep the app open.</p><progress max="1" value="0"></progress>', () => {}); d.dataset.busy = 1;
  try {
    const r = await speed(eng, { light: newLight, fx: newFx, w, h, step: p => { const g = d.querySelector('progress'); if (g) g.value = p; } }), ms = v => v < 10 ? v.toFixed(1) : Math.round(v); delete d.dataset.busy;
    const text = [`Beamly ${update.version || 'in a browser'}, ${w} x ${h}`, eng.info.gpu, navigator.userAgent, `Opening a 12 megapixel photo: ${ms(r.open)} ms`, ...r.rows.map(x => `${x.name}: ${ms(x.now)} ms (redrawing everything: ${ms(x.all)})`)].join('\n');
    dialog(`<h2>Speed test</h2><p>Milliseconds for one picture while you drag. Under 16 is fully smooth.</p><table>${r.rows.map(x => `<tr${x.now > 33 ? ' class="slow"' : ''}><td>${x.name}</td><td>${ms(x.now)}</td></tr>`).join('')}</table>` + acts(['no', 'close', 'Close'], ['go', 'copy', 'Copy the results', 'Copy the results']), async (b, d) => {
      if (b.dataset.v !== 'go') return d.close(); let ok = true;
      try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; d.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
      note(ok ? 'Copied. Paste it into the chat.' : 'Couldn’t copy. Take a screenshot instead.', 2600);
    }, 'sheet');
  } catch (x) { console.error(x); delete d.dataset.busy; dialog('<h2>The test stopped</h2><p>Your phone may be low on memory. Close other apps and try again.</p>' + OK, (b, d) => d.close()); }
}

// ---------- newer versions ----------
let fresh = null;
function news(r) { fresh = r && update.newer(r.version, update.version) ? r : null; keep.set('update', fresh); $('news').hidden = !fresh; $('news').innerHTML = fresh ? `Beamly ${esc(fresh.version)} is ready<b>Update</b>` : ''; return fresh; }
async function look() { const r = await update.latest(); keep.set('looked', Date.now()); return news(r); }
function offer() {
  dialog(`<h2>Beamly ${esc(fresh.version)}</h2><p>You have ${esc(update.version)}.</p><ul class="new">${fresh.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul><p>It downloads in your browser. Open the file when it’s ready, then tap Update. Your saved edits stay.</p>` + acts(['no', 'close', 'Later'], ['go', 'save', 'Download the update', 'Download']), (b, d) => {
    d.close(); if (b.dataset.v === 'go' && !update.get(fresh.url)) dialog('<h2>Couldn’t open a browser</h2><p>Get it from github.com/jemishmayani/Beamly/releases instead.</p>' + OK, (b, d) => d.close());
  });
}
$('news').onclick = offer;
const peep = () => { if (!document.hidden && Date.now() - keep.get('looked', 0) > 36e5) look().catch(() => {}); }; // quietly, at most once an hour
if (update.can) { news(keep.get('update', null)); peep(); document.addEventListener('visibilitychange', peep); }

// Android calls these.
window.beamlyBack = () => {
  const d = $('dlg'); if (d.open) { if (!d.dataset.busy) d.close(); return true; }
  if (document.body.dataset.screen !== 'edit') return false;
  if (tab === 'crop' || tool || cat) ACT.back(); else if (tab !== 'effects') go('effects'); else { leave(); return true; }
  panel(); draw(); return true;
};
window.beamlyInsets = (t, r, b, l) => { for (const [k, v] of Object.entries({ t, r, b, l })) document.documentElement.style.setProperty('--' + k, v + 'px'); lay(); draw(); };
window.beamlyKeyboard = k => { document.documentElement.style.setProperty('--k', k + 'px'); if (k) setTimeout(() => document.activeElement?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); };
window.beamlyIncoming = async () => {
  if (beamlyIncoming.on) return; beamlyIncoming.on = true;
  try { while (device.waiting()) { const saving = $('dlg').dataset.busy; await free(); if (saving) await pause(1400); /* time to see that it was saved */ const b = await device.incoming(); if (b) { if ($('dlg').open) $('dlg').close(); await opening(b); } else dialog('<h2>Couldn’t open that photo</h2><p>The other app didn’t hand it over. Open it from here with Choose a photo.</p>' + OK, (b, d) => d.close()); } } finally { beamlyIncoming.on = false; }
};

new ResizeObserver(draw).observe(el);
device.insets()?.split(',').length === 4 && window.beamlyInsets(...device.insets().split(',').map(Number));
try { eng = new Engine($('gl'), bad => { if (bad) note('That effect couldn’t be loaded'); soft = true; draw(); });
  // Android closes apps in the background when it needs their memory, and a phone can run out of it in the middle of an edit. Then the edit comes back by itself. If that fails, it isn't tried twice.
  const how = device.resumed(), last = keep.get('open', null), list = recent();
  (async () => { await window.beamlyIncoming(); await list; if (doc || opening.on) return; keep.set('open', null); if (!how || !last || (last.again && how === 'crash')) return; await reopen(last.id, null, how === 'crash'); if (doc && how === 'crash') note('Your phone ran out of memory. This is your edit as it was last kept.', 5000); })();
}
catch (x) { console.error(x); $('open').disabled = true; dialog('<h2>Beamly can’t start</h2><p>Update “Android System WebView” and Chrome in the Play Store, then open Beamly again.</p>' + OK, (b, d) => d.close()); }
