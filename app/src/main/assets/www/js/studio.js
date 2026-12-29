// The Adjust and Film panels. Adjust changes the photo itself. Film treats the finished picture as if it had been shot and printed on film.
import * as G from './grade.js';
import { hue3 } from './grade.js';
import { FRAMES, GROUPS, tonesOf, mount } from './frames.js';
import { names, words } from './names.js';
import { morph } from './motion.js';
export const SECTIONS = {
  adjust: [['tone', 'Tone'], ['balance', 'Balance'], ['colour', 'Colour'], ['finish', 'Finish']],
  film: [['stock', 'Stock'], ['develop', 'Develop'], ['print', 'Print'], ['halation', 'Halation'], ['bloom', 'Bloom'], ['grain', 'Grain'], ['damage', 'Damage'], ['frame', 'Frame']],
};
// Three levels, each with its own look: sections along the bottom, pages in a switch at the top, and cards that hold sliders.
// A slider with finer settings has an arrow. They open inside its card, on a darker ground.
const setup = d => ({ frTone: d?.tone || 0, frSoft: d?.soft ?? .25 }); // how a frame starts out
const PAGES = { tone: [['', 'Basic'], ['curve', 'Curve']], colour: [['', 'Basic'], ['mixer', 'Mixer'], ['grading', 'Grading']], frame: GROUPS, develop: [['', 'Basic'], ['zones', 'Zones'], ['layers', 'Layers']], print: [['', 'Basic'], ['filters', 'Colour']], damage: [['', 'Condition'], ['marks', 'Marks'], ['aged', 'Age'], ['light', 'Light']] };
const LAYOUT = {
  tone: [['', 'exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks']], balance: [['White balance', 'warmth', 'tint']], colour: [['Strength', 'vibrance', 'saturation']],
  finish: [['Detail', 'sharpen', 'texture', 'clarity', 'dehaze'], ['Clean up', 'noise', 'cnoise', 'defringe'], ['Style', 'fade', 'vignette', 'grain']],
  stock: [['Exposure', 'push', 'daylamp'], ['Age', 'age']],
  develop: [['Developer', 'devContrast', 'separation', 'boost'], ['Black and white points', 'black', 'white'], ['Highlights', 'comp']], zones: [['Contrast in each part', 'toe', 'shoulder'], ['Colour in each part', 'shTint', 'hiTint']], layers: [['Contrast of each colour layer', 'layR', 'layG', 'layB'], ['Density of each colour layer', 'offR', 'offG', 'offB']],
  print: [['Printing', 'pExp', 'pContrast', 'pDense'], ['Paper', 'pBlack', 'pPaper']], filters: [['Colour filters', 'cyan', 'magenta', 'yellow'], ['Toning', 'toning']],
  damage: [['Everything', 'dmgAll', 'dmgSize', 'dmgMid']], marks: [['Marks on the film', 'dust', 'hairs', 'scratch', 'finger']], aged: [['Marks of age', 'stain', 'crack', 'fold', 'worn', 'uneven']], light: [['Stray light', 'leak', 'burn']],
};
// key of the main slider: the keys of its finer settings, in order
const FINER = {}; for (const l of [G.FINISH, ...Object.values(G.FILM)]) { let m = ''; for (const c of l) if (c[0][0] === '>') (FINER[m] ||= []).push(c[0].slice(1)); else m = c[0]; }
const css = h => `rgb(${hue3(h).map(v => Math.round(v * 215 + 25)).join()})`, grad = (...c) => `linear-gradient(90deg,${c.join()})`;
const DEF = Object.fromEntries([...G.ADJ, ...G.FILMS].map(c => [c[0], c]));

export function studio(x) { // x: what the app lends this file
  const last = { adjust: 'tone', film: 'stock' }, s = { page: '', chan: 'cA', band: 0, zone: 's', pick: '', open: '', pt: -1, group: 'small' }; let hist = null, tap = ['', 0], drag = null;
  const lane = { warmth: grad('#4f8dff', '#8a8f94', '#ffb33d'), tint: grad('#45c26b', '#8a8f94', '#d95fd0'), saturation: grad('#7b7f84', '#8a7a70', '#ff5a4d'), vibrance: grad('#7b7f84', '#7a8a84', '#4dc3ff'), cyan: grad('#3fd0e0', '#8a8f94', '#f2564a'), magenta: grad('#dd5fd2', '#8a8f94', '#4cc96d'), yellow: grad('#f0d33c', '#8a8f94', '#4d7dff'), bloomWarm: grad('#4f8dff', '#8a8f94', '#ffb33d'), toneHue: grad(...[0, 1, 2, 3, 4, 5, 6].map(i => css(i / 6))), halHue: grad(css(0), css(.085), css(.17)), leakHue: grad(css(0), css(.085), css(.17)), stainHue: grad(css(.02), css(.2), css(.41), css(.6), css(.8)), daylamp: grad('#4f8dff', '#8a8f94', '#ffb33d'), pPaper: grad('#a9c6ee', '#e8e8e6', '#f0d79a'), ageCol: grad('#4cc96d', '#8a8f94', '#dd5fd2') }; lane.shHue = lane.hiHue = lane.toneHue; for (const [k, c] of [['R', '#ff6b61'], ['G', '#59d98c'], ['B', '#6aa5ff']]) lane['lay' + k] = lane['off' + k] = grad('#3a3a3a', c);
  const val = (a, k) => x.doc[a][k] ?? DEF[k][4];
  const line = (a, k, { name = DEF[k][1], more = false, g = lane[k] } = {}) => {
    const c = DEF[k], v = val(a, k), r = x.range(a, k, name, c[2], c[3], v, c[4], c[4]).replace('style="', `${g ? 'class="lane" ' : ''}style="${g ? `--g:${g};` : ''}`);
    return `<div class="ln"><span class="nm">${name}</span>${r}<output>${G.text(c, v)}</output>${more ? `<button class="more" data-a="more" data-v="${k}" aria-label="Finer settings for ${name}" aria-expanded="${s.open === k}">${x.ic('down')}</button>` : ''}</div>`;
  };
  const finer = (a, k) => `<div class="finer${val(a, k) === DEF[k][4] ? ' idle' : ''}" data-of="${k}">${FINER[k].map(q => line(a, q)).join('')}</div>`;
  const box = (title, h, cls = '') => `<section class="box ${cls}">${title ? `<h4>${title}</h4>` : ''}${h}</section>`;
  const boxes = (a, l) => l.map(([title, ...keys]) => box(title, keys.map(k => line(a, k, { more: !!FINER[k] }) + (FINER[k] && s.open === k ? finer(a, k) : '')).join(''), keys.some(k => FINER[k]) ? 'has' : '')).join('');
  const list = h => `<div class="list" data-k="list">${h}</div>`, chips = (k, a, l, now) => x.row(k, l.map(([v, n]) => x.btn(a, v, n, String(v) === String(now))).join(''));

  // ---------- curve ----------
  const pts = () => x.doc.adj[s.chan] || G.LINE;
  // The graph stretches to the space there is. Lines keep their thickness, and the points are separate so they stay round.
  const path = f => { let d = ''; for (let i = 0; i <= 96; i++) d += `${i ? 'L' : 'M'}${(i / .96).toFixed(2)} ${(100 - f(i / 96) * 100).toFixed(2)}`; return d; };
  function graph() {
    const n = G.CURVES.findIndex(c => c[0] === s.chan), col = G.CURVES[n][2], h = hist?.[n], top = h ? [...h].sort((a, b) => b - a)[3] || 1 : 1, p = pts(), q = p[s.pt];
    const others = G.CURVES.filter(c => c[0] !== s.chan && x.doc.adj[c[0]]).map(c => `<path d="${path(G.curve(x.doc.adj[c[0]]))}" stroke="${c[2]}" stroke-opacity=".4" class="thin"/>`).join('');
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Tone curve">${h ? `<path class="hist" d="M0 100${[...h].map((v, i) => `L${(i / .63).toFixed(1)} ${(100 - Math.min(1, v / top) * 84).toFixed(1)}`).join('')}L100 100Z" style="fill:${col}"/>` : ''}<path d="M25 0V100M50 0V100M75 0V100M0 25H100M0 50H100M0 75H100" stroke="#fff" stroke-opacity=".09" class="hair"/><path d="M0 100L100 0" stroke="#fff" stroke-opacity=".22" stroke-dasharray="3 4" class="hair"/>${others}<path d="${path(G.curve(p))}" stroke="${col}" class="now"/></svg>${p.map((v, i) => `<i class="pt" style="left:${v[0] * 100}%;top:${100 - v[1] * 100}%;--c:${col}" aria-current="${s.pt === i}"></i>`).join('')}<output>${q ? `In ${Math.round(q[0] * 255)}&ensp;Out ${Math.round(q[1] * 255)}` : ''}</output>`;
  }
  const redraw = () => { const n = x.$('panel').querySelector('[data-curve]'); if (n) morph(n, graph()); };
  function curveDown(e, plot) {
    e.preventDefault(); const r = plot.getBoundingClientRect(), at = e => [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height], cl = v => Math.min(1, Math.max(0, v)), [u, v] = at(e), far = q => Math.hypot((q[0] - u) * r.width, (q[1] - v) * r.height);
    let p = pts().map(q => [...q]), i = p.reduce((b, q, k) => far(q) < 26 && (b < 0 || far(q) < far(p[b])) ? k : b, -1); const now = performance.now(), mark = 'pt' + i;
    if (i >= 0 && tap[0] === mark && now - tap[1] < 340) { x.push(); if (i > 0 && i < p.length - 1) { p.splice(i, 1); s.pt = -1; } else p[i] = i ? [1, 1] : [0, 0]; keep(p); tap = ['', 0]; x.panel(); x.draw(); return; }
    let pushed = false; const start = () => { if (!pushed) { x.push(); pushed = true; x.busy(true); } };
    if (i < 0) { // near the line: take hold of it without a jump
      if (p.length > 9) return x.note('That’s the most points a curve can have'); start(); const f = G.curve(p), a = cl(u), on = Math.abs(f(a) - v) * r.height < 30; i = p.findIndex(q => q[0] > a); if (i < 1) i = i < 0 ? p.length - 1 : 1; p.splice(i, 0, [a, on ? f(a) : cl(v)]); keep(p);
    }
    tap = ['pt' + i, now]; s.pt = i; drag = { i }; redraw(); x.draw(); const from = p[i].slice();
    const move = e => { const [a, b] = at(e); if (Math.hypot((a - u) * r.width, (b - v) * r.height) < 4) return; tap = ['', 0]; start(); const lo = i ? p[i - 1][0] + .02 : 0, hi = i < p.length - 1 ? p[i + 1][0] - .02 : 1; p[i] = [Math.min(hi, Math.max(lo, cl(from[0] + a - u))), cl(from[1] + b - v)]; keep(p.map(q => [...q])); redraw(); x.draw(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); drag = null; if (pushed) x.busy(false); x.panel(); x.draw(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  const keep = p => { x.doc.adj[s.chan] = p.length === 2 && p[0][0] === 0 && p[0][1] === 0 && p[1][0] === 1 && p[1][1] === 1 ? null : p; };

  // ---------- colour wheel ----------
  function wheelDown(e, n) {
    e.preventDefault(); const z = 'w' + s.zone, r = n.getBoundingClientRect(), now = performance.now(); if (tap[0] === z && now - tap[1] < 320) { x.push(); x.doc.adj[z + 'h'] = x.doc.adj[z + 's'] = 0; tap = ['', 0]; x.panel(); x.draw(); return; } tap = [z, now];
    let pushed = false; const go = e => { if (!pushed) { x.push(); pushed = true; x.busy(true); } const a = (e.clientX - r.left) / r.width * 2 - 1, b = (e.clientY - r.top) / r.height * 2 - 1, q = Math.min(1, Math.hypot(a, b)), h = (Math.atan2(b, a) / 6.28318 + 1) % 1; x.doc.adj[z + 's'] = q < .05 ? 0 : q; x.doc.adj[z + 'h'] = h; const k = n.firstChild; k.style.left = 50 + Math.cos(h * 6.28318) * q * 50 + '%'; k.style.top = 50 + Math.sin(h * 6.28318) * q * 50 + '%'; x.draw(); };
    const x0 = e.clientX, y0 = e.clientY, move = e => { if (pushed || Math.hypot(e.clientX - x0, e.clientY - y0) > 3) go(e); }, up = e => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!pushed && e.type === 'pointerup') go(e); if (pushed) x.busy(false); x.panel(); x.draw(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  // ---------- panels ----------
  const swatches = (a, l, now) => `<div class="tones">${l.map(([name, c], i) => `<button class="sw" data-a="${a}" data-v="${i}" style="--c:rgb(${c.map(v => Math.round(v * 255)).join()})" aria-label="${name}" aria-pressed="${now === i}"></button>`).join('')}</div>`;
  const RGB = '<svg viewBox="0 0 24 24" aria-hidden="true" style="isolation:isolate"><circle cx="12" cy="8.4" r="5.8" fill="#ff5147"/><circle cx="8.2" cy="14.9" r="5.8" fill="#35c46e" style="mix-blend-mode:screen"/><circle cx="15.8" cy="14.9" r="5.8" fill="#4d8dff" style="mix-blend-mode:screen"/></svg>';
  const channel = c => `<button class="ch${x.doc.adj[c[0]] ? ' on' : ''}" data-a="chan" data-v="${c[0]}" aria-label="${c[1] === 'All' ? 'All colours' : c[1]}" aria-pressed="${s.chan === c[0]}">${c[0] === 'cA' ? RGB : `<b style="background:${c[2]}"></b>`}</button>`;
  const adjust = {
    tone: () => s.page === 'curve' ? `<div class="curve"><div class="plot" data-curve>${graph()}</div><div class="chs">${G.CURVES.map(channel).join('')}</div></div>`
      : list(boxes('adj', LAYOUT.tone) + box('Show lost detail', chips('ck', 'watch', [[0, 'Off'], [1, 'Clipping'], [2, 'False colours']], x.eng.watch))),
    balance: () => list(boxes('adj', LAYOUT.balance) + box('Light in the photo', x.row('wb', x.btn('white', 'none', 'As taken', !G.used(x.doc.adj, G.ZERO, G.PARTS.balance)) + x.btn('white', 'pick', 'Pick a grey', s.pick === 'white') + [['sun', 'Sunny'], ['cloud', 'Cloudy'], ['lamp', 'Lamp light'], ['tube', 'Tube light']].map(([k, n]) => x.btn('white', k, n, WB[k] && x.doc.adj.warmth === WB[k][0] && x.doc.adj.tint === WB[k][1])).join('')))),
    colour: () => {
      if (s.page === 'mixer') { const b = G.BANDS[s.band], q = d => css(((b[1] + d) / 360 + 1) % 1), c = 'x' + s.band;
        return `<div class="bands">${G.BANDS.map((b, i) => `<button class="sw${G.used(x.doc.adj, G.ZERO, [0, 1, 2].map(k => G.MIX[i * 3 + k][0])) ? ' on' : ''}" data-a="band" data-v="${i}" style="--c:${css(b[1] / 360)}" aria-label="${b[0]}" aria-pressed="${s.band === i}"></button>`).join('')}</div>` + list(box(b[0], line('adj', c + 'h', { g: grad(q(-32), q(0), q(32)) }) + line('adj', c + 's', { g: grad('#777b80', q(0)) }) + line('adj', c + 'l', { g: grad('#17191b', q(0), '#eef1f4') }))); }
      if (s.page === 'grading') { const z = 'w' + s.zone, a = x.doc.adj, h = a[z + 'h'] * 6.28318, q = a[z + 's'] * 50;
        return chips('zn', 'zone', G.ZONES, s.zone) + `<div class="grade"><div class="wheel" data-wheel role="img" aria-label="Colour wheel"><i style="left:${50 + Math.cos(h) * q}%;top:${50 + Math.sin(h) * q}%"></i></div>${list(line('adj', z + 'l') + line('adj', 'wBlend') + line('adj', 'wBal'))}</div>`; }
      return list(boxes('adj', LAYOUT.colour));
    },
    finish: () => list(boxes('adj', LAYOUT.finish)),
  };
  // The frame belongs to one photo, so a kept film leaves it out.
  const own = k => /^fr/.test(k), like = m => !G.used({ ...G.FILM0, ...m.film }, x.doc.film, Object.keys(G.FILM0).filter(k => !own(k)));
  const pic = (kind, k) => `<img data-f="${kind}:${k}" src="${made.get(kind + ':' + k) || x.thumb}" alt="">`, bare = `<img src="`;
  const cards = (kind, l) => x.row(kind, x.card(kind, '', 'None', !x.doc.film[kind], `${bare}${x.thumb}" alt="">`, '', '') + (kind === 'stock' ? x.films.map(m => x.card('myfilm', m.id, m.name, like(m), pic('mine', m.id), '', 'bin')).join('') : '') + Object.entries(l).map(([k, m]) => x.card(kind, k, m.n, x.doc.film[kind] === k, pic(kind, k), '', '')).join(''));
  const single = (k, title) => list(box('', line('film', k, { name: 'Amount' })) + box(title, FINER[k].map(q => line('film', q)).join(''), val('film', k) ? '' : 'idle'));
  const film = {
    stock: () => list(cards('stock', G.STOCKS) + (x.doc.film.stock ? box('', line('film', 'amount', { name: 'Strength' })) : '') + boxes('film', LAYOUT.stock)),
    develop: () => list(boxes('film', LAYOUT[s.page || 'develop'])),
    print: () => list((s.page ? '' : cards('print', G.PRINTS)) + boxes('film', LAYOUT[s.page || 'print'])),
    halation: () => single('hal', 'Glow'), bloom: () => single('bloom', 'Glow'),
    grain: () => list(box('Film size', chips('gg', 'gauge', [[0, '8 mm'], [1, '16 mm'], [2, '35 mm'], [3, '65 mm']], x.doc.film.gauge)) + box('', line('film', 'fg', { name: 'Amount' })) + box('Look', FINER.fg.map(q => line('film', q)).join(''), x.doc.film.fg ? '' : 'idle')),
    damage: () => { const f = x.doc.film, any = G.MARKS.some(k => f[k]), is = m => G.MARKS.every(k => (f[k] || 0) === (m[k] || 0));
      return list((s.page ? '' : box('How was it kept?', x.row('kept', G.KEPT.map(([k, n, m]) => x.btn('kept', k, n, is(m))).join('')))) + (s.page || any ? boxes('film', LAYOUT[s.page || 'damage']) : '') + (any ? `<button class="wide" data-a="shuffle" data-v="">${x.ic('shuffle')}Shuffle the marks</button>` : '')); },
    frame: () => {
      const f = x.doc.film, d = FRAMES[f.frame], T = tonesOf(f.frame), rough = d && ![5, 6, 7, 9, 11, 12, 13, 15, 16].includes(d.kind) && !(d.kind === 2 && !d.r);
      return list(x.row('frames', x.card('frame', '', 'None', !f.frame, `${bare}${x.thumb}" alt="">`, '', '') + Object.entries(FRAMES).filter(([, d]) => d.g === s.page).map(([k, d]) => x.card('frame', k, names.frame(k, d), f.frame === k, pic('frame', k), '', '')).join(''))
        + (d?.say && d.g === s.page ? `<p class="say">${d.say}</p>` : '') + (d?.edge ? box(d.words ? 'Words' : 'Edge printing', `<button class="set" data-a="letters" data-v=""><span>${x.esc(f.frPrint === 0 ? 'None' : words(f, d))}</span><i>${f.frPrint === 0 ? '' : 'No. ' + f.frNum}</i>${x.ic('right')}</button>`) : '') + (d ? box('Picture in the frame', '<p>Drag the photo to move it. Pinch to resize it.</p>' + line('film', 'frZoom')) + (d.kind === 1 && d.gap ? box('Next to it on the strip', `<button class="set flip" role="switch" aria-checked="${!!f.frRep}" data-a="frrep" data-v=""><span>Repeat the picture on both sides</span><b></b></button>` + (f.frRep ? line('film', 'frNext') : '')) : '') + box('Frame', swatches('frtone', T, d.dark && !f.frTone ? 3 : f.frTone) + (d.fit ? line('film', 'frSize') : '') + (rough ? line('film', 'frSoft') : '') + (d.fit || d.up ? '' : `<button class="wide in" data-a="frturn" data-v="">${x.ic('angle')}Turn the frame</button>`)) : ''));
    },
  };
  // Small pictures of the photo on each film and in each frame, made one at a time while the phone is idle.
  let made = new Map(), madeOf = null, making = 0;
  function thumbs(kind) {
    if (madeOf !== x.photo) { made = new Map(); madeOf = x.photo; } const of = x.photo, mine = ++making, put = (k, u) => { made.set(k, u); const im = x.$('panel').querySelector(`[data-f="${k}"]`); if (im) im.src = u; };
    const todo = (kind === 'frame' ? Object.keys(FRAMES).filter(k => FRAMES[k].g === s.page).map(k => ['frame:' + k, { ...G.FILM0, frame: k, ...setup(FRAMES[k]) }])
      : [...(kind === 'stock' ? x.films.map(m => ['mine:' + m.id, { ...G.FILM0, ...m.film }]) : []), ...Object.keys(kind === 'stock' ? G.STOCKS : G.PRINTS).map(k => [kind + ':' + k, { ...G.FILM0, [kind]: k }])]).filter(([k]) => !made.has(k)); if (!todo.length) return;
    const N = 96, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(x.tiny, 0, 0, N, N); const src = g.getImageData(0, 0, N, N);
    const next = async () => {
      if (!todo.length || x.photo !== of || x.tab !== 'film' || mine !== making) return; if (x.busyNow()) return setTimeout(next, 200); const [k, f] = todo.shift();
      if (kind === 'frame') { const S = mount(f, of.width, of.height).sheet, W = S[2] * of.width, H = S[3] * of.height, z = 220 / Math.max(W, H); try { const p = await x.eng.render({ adj: G.ZERO, layers: [], film: f }, Math.round(W * z), Math.round(H * z), () => {}); if (x.photo !== of) return; put(k, p.toDataURL('image/jpeg', .85)); } catch (e) { return console.warn(e); } }
      else { const o = new ImageData(new Uint8ClampedArray(src.data), N, N); for (let i = 0; i < o.data.length; i += 4) { const q = G.develop(f, [src.data[i] / 255, src.data[i + 1] / 255, src.data[i + 2] / 255]); for (let n = 0; n < 3; n++) o.data[i + n] = q[n] * 255; } g.putImageData(o, 0, 0); put(k, c.toDataURL('image/jpeg', .85)); }
      x.idle(next);
    };
    setTimeout(next, 300);
  }
  const WB = { sun: [.12, .02], cloud: [.3, .06], lamp: [-.55, -.06], tube: [-.2, .32] };
  const sub = (o, zero, keys) => { for (const k of keys) o[k] = zero[k]; };

  return {
    s,
    html(tab, tool) {
      if (!SECTIONS[tab].some(q => q[0] === tool)) tool = last[tab]; if (tool !== last[tab]) { s.page = ''; s.open = ''; } last[tab] = tool;
      if (!PAGES[tool]?.some(p => p[0] === s.page)) s.page = tool === 'frame' ? FRAMES[x.doc.film.frame]?.g || s.group : ''; if (tool === 'frame') s.group = s.page; if (s.page !== 'curve') s.pt = -1;
      const A = tab === 'adjust', o = A ? x.doc.adj : x.doc.film, zero = A ? G.ZERO : G.FILM0, parts = A ? G.PARTS : G.FPARTS, name = SECTIONS[tab].find(q => q[0] === tool)[1]; if (s.page === 'curve' && !drag) hist = x.eng.histogram({ adj: x.tone() });
      const extra = (A && (tool === 'tone' && !s.page || tool === 'balance') ? x.btn('auto', tool, 'Auto') : '') + (s.page === 'mixer' ? x.ico('aim', '', 'pick', 'Pick a colour from the photo', s.pick === 'mixer') : '') + (s.page === 'curve' && s.pt > 0 && s.pt < pts().length - 1 ? x.ico('unpoint', '', 'bin', 'Remove this point') : '')
        + (G.used(o, zero, parts[tool]) ? x.ico('reset', tool, 'reset', 'Reset ' + name) : '') + (!A && G.filmOn({ ...o, frame: '' }) ? `<button class="t keepit" data-a="keepfilm" data-v="">${x.ic('mark')}Keep</button>` : '');
      const head = x.ico('back', '', 'left', 'Back') + `<span class="ttl"><i>${A ? 'Adjust' : 'Film'}</i>${name}</span>` + extra;
      const seg = PAGES[tool] ? `<div class="seg n${PAGES[tool].length}">${PAGES[tool].map(([v, n]) => `<button data-a="page" data-v="${v}" aria-pressed="${s.page === v}">${tool === 'frame' ? names.group(v, n) : n}</button>`).join('')}</div>` : '';
      if (!A && ['stock', 'print', 'frame'].includes(tool)) thumbs(tool);
      return { tool, head, h: seg + (A ? adjust : film)[tool](), bar: x.row('tools', SECTIONS[tab].map(([k, n]) => x.btn('tool', k, n, k === tool, G.used(o, zero, parts[k]) ? 'on' : '')).join('')), order: SECTIONS[tab].findIndex(q => q[0] === tool) * 10 + Math.max(0, PAGES[tool]?.findIndex(p => p[0] === s.page) ?? 0) };
    },
    input(a, k, v) { const c = DEF[k], near = Math.abs(v - c[4]) < (c[3] - c[2]) * .012; x.doc[a][k] = near ? c[4] : v; for (const n of x.$('panel').querySelectorAll(`.finer[data-of="${k}"]`)) n.classList.toggle('idle', near); return G.text(c, x.doc[a][k]); },
    down(e) { const c = e.target.closest('[data-curve]'), w = e.target.closest('[data-wheel]'); if (c) curveDown(e, c); else if (w) wheelDown(e, w); },
    leave() { s.pick = ''; s.page = ''; s.open = ''; s.pt = -1; x.eng.watch = 0; },
    // A tap on the photo while picking a colour from it.
    picked(u, v) {
      const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d', { willReadFrequently: true }), n = Math.max(3, Math.round(Math.max(x.photo.width, x.photo.height) / 220)); g.drawImage(x.photo, u * x.photo.width - n / 2, v * x.photo.height - n / 2, n, n, 0, 0, 1, 1); const p = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255), how = s.pick; s.pick = '';
      if (how === 'white') { if (Math.max(...p) < .06 || Math.min(...p) > .985) return x.note('Too dark or too bright. Pick something grey.'); x.push(); Object.assign(x.doc.adj, G.neutral(p)); }
      else { const hi = Math.max(...p), d = hi - Math.min(...p); if (d < .04) return x.note('That part has no clear colour'); const h = ((hi === p[0] ? (p[1] - p[2]) / d : hi === p[1] ? 2 + (p[2] - p[0]) / d : 4 + (p[0] - p[1]) / d) * 60 + 360) % 360; let b = 0, m = 999; G.BANDS.forEach(([, at], i) => { const q = Math.min(Math.abs(h - at), 360 - Math.abs(h - at)); if (q < m) { m = q; b = i; } }); s.band = b; x.note(G.BANDS[b][0], 1400); }
    },
    act: {
      page: v => { s.page = v; s.pick = ''; }, chan: v => { s.chan = v; s.pt = -1; }, band: v => { s.band = +v; }, zone: v => { s.zone = v; }, watch: v => { x.eng.watch = +v; },
      aim: () => { s.pick = s.pick ? '' : 'mixer'; if (s.pick) x.note('Tap a colour in the photo'); },
      more: v => { s.open = s.open === v ? '' : v; if (s.open) requestAnimationFrame(() => { const n = x.$('panel').querySelector('.finer'), l = n?.closest('.list'); if (!l) return; const a = n.getBoundingClientRect(), b = l.getBoundingClientRect(), by = Math.min(a.bottom + 22 - b.bottom, a.top - 40 - b.top); if (by > 0) l.scrollBy({ top: by, behavior: 'smooth' }); }); }, unpoint: () => { x.push(); const p = pts().map(q => [...q]); p.splice(s.pt, 1); s.pt = -1; keep(p); },
      auto: v => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(x.photo, 0, 0, 96, 96); const d = g.getImageData(0, 0, 96, 96).data; x.push();
        if (v === 'tone') Object.assign(x.doc.adj, G.auto(d)); else { let s = [0, 0, 0], n = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = hi > 245 || hi < 20 ? 0 : 1 - (hi - lo) / hi; const k = w * w; n += k; for (let j = 0; j < 3; j++) s[j] += d[i + j] * k; } const q = G.neutral(s.map(v => v / Math.max(n, 1) / 255)); x.doc.adj.warmth = Math.round(q.warmth * 60) / 100; x.doc.adj.tint = Math.round(q.tint * 60) / 100; } },
      white: v => { if (v === 'pick') { s.pick = s.pick ? '' : 'white'; if (s.pick) x.note('Tap something in the photo that should be grey or white', 4000); return; } x.push(); [x.doc.adj.warmth, x.doc.adj.tint] = WB[v] || [0, 0]; },
      reset: v => { x.push(); const A = x.tab === 'adjust'; sub(A ? x.doc.adj : x.doc.film, A ? G.ZERO : G.FILM0, (A ? G.PARTS : G.FPARTS)[v]); x.note(SECTIONS[x.tab].find(q => q[0] === v)[1] + ' reset', 1400); },
      stock: v => { x.push(); x.doc.film.stock = v; }, print: v => { x.push(); x.doc.film.print = v; }, gauge: v => { x.push(); x.doc.film.gauge = +v; if (!x.doc.film.fg) x.doc.film.fg = .4; }, frame: v => { x.push(); const f = x.doc.film, was = FRAMES[f.frame]?.g; f.frame = v; f.frTurn = 0; Object.assign(f, setup(FRAMES[v])); }, letters: () => x.letters(FRAMES[x.doc.film.frame]),
      frtone: v => { x.push(); x.doc.film.frTone = +v; }, frrep: () => { x.push(); x.doc.film.frRep = x.doc.film.frRep ? 0 : 1; }, kept: v => { x.push(); const f = x.doc.film; for (const k of G.MARKS) f[k] = 0; const m = G.KEPT.find(k => k[0] === v)[2]; f.scrLen = G.FILM0.scrLen; Object.assign(f, m); }, frturn: () => { x.push(); x.doc.film.frTurn = x.doc.film.frTurn ? 0 : 1; },
      shuffle: () => { x.push(); const f = x.doc.film; const was = f.seed; do f.seed = 1 + Math.floor(Math.random() * 900); while (f.seed === was); },
      keepfilm: () => x.keepFilm(Object.fromEntries(Object.entries(x.doc.film).filter(([k]) => !own(k))), G.lutOn(x.doc.film) && (name => G.cubeFile(x.doc.film, name))),
      myfilm: v => { const m = x.films.find(m => m.id === v); if (like(m)) return x.dropFilm(m); x.push(); x.doc.film = { ...G.FILM0, ...m.film, ...Object.fromEntries(Object.entries(x.doc.film).filter(([k]) => own(k))) }; },
    },
  };
}
