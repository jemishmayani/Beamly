// The Adjust and Film panels. Adjust changes the photo itself. Film treats the finished picture as if it had been shot and printed on film.
import * as G from './grade.js';
import { hue3 } from './grade.js';
export const SECTIONS = {
  adjust: [['tone', 'Tone'], ['balance', 'Balance'], ['colour', 'Colour'], ['finish', 'Finish']],
  film: [['stock', 'Stock'], ['develop', 'Develop'], ['print', 'Print'], ['halation', 'Halation'], ['bloom', 'Bloom'], ['grain', 'Grain'], ['damage', 'Damage'], ['frame', 'Frame']],
};
const PAGES = { tone: [['', 'Basic'], ['curve', 'Curve']], colour: [['', 'Basic'], ['mixer', 'Mixer'], ['grading', 'Grading']] };
const css = h => `rgb(${hue3(h).map(v => Math.round(v * 215 + 25)).join()})`, grad = (...c) => `linear-gradient(90deg,${c.join()})`;
const DEF = Object.fromEntries([...G.ADJ, ...G.FILMS].map(c => [c[0], c]));

export function studio(x) { // x: what the app lends this file
  const last = { adjust: 'tone', film: 'stock' }, s = { page: '', chan: 'cA', band: 0, zone: 's', pick: '' }; let hist = null, tap = ['', 0], drag = null;
  const lane = { warmth: grad('#4f8dff', '#8a8f94', '#ffb33d'), tint: grad('#45c26b', '#8a8f94', '#d95fd0'), saturation: grad('#7b7f84', '#8a7a70', '#ff5a4d'), vibrance: grad('#7b7f84', '#7a8a84', '#4dc3ff'), cyan: grad('#3fd0e0', '#8a8f94', '#f2564a'), magenta: grad('#dd5fd2', '#8a8f94', '#4cc96d'), yellow: grad('#f0d33c', '#8a8f94', '#4d7dff'), bloomWarm: grad('#4f8dff', '#8a8f94', '#ffb33d'), toneHue: grad(...[0, 1, 2, 3, 4, 5, 6].map(i => css(i / 6))), halHue: grad(css(0), css(.085), css(.17)) };
  const line = (a, c, sub, g = lane[c[0]]) => { const v = x.doc[a][c[0]] ?? c[4]; return `<div class="ln${sub ? ' sub' : ''}"><button data-a="zero" data-v="${a}:${c[0]}">${c[1]}</button>${x.range(a, c[0], c[1], c[2], c[3], v, c[4]).replace('style="', `${g ? 'class="lane" ' : ''}style="${g ? `--g:${g};` : ''}`)}<output>${G.text(c, v)}</output></div>`; };
  const lines = (a, l) => { let on = true; return G.defs(l).map(({ c, sub }) => { if (!sub) on = (x.doc[a][c[0]] ?? c[4]) !== c[4]; return sub && !on ? '' : line(a, c, sub); }).join(''); };
  const list = h => `<div class="list" data-k="list">${h}</div>`, chips = (k, a, l, now) => x.row(k, l.map(([v, n]) => x.btn(a, v, n, String(v) === String(now))).join(''));

  // ---------- curve ----------
  const pts = () => x.doc.adj[s.chan] || G.LINE;
  function curveSvg() {
    const f = G.curve(pts()), col = G.CURVES.find(c => c[0] === s.chan)[2]; let d = ''; for (let i = 0; i <= 64; i++) d += `${i ? 'L' : 'M'}${(i / .64).toFixed(1)} ${(100 - f(i / 64) * 100).toFixed(1)}`;
    const h = hist?.[G.CURVES.findIndex(c => c[0] === s.chan)], top = h ? [...h].sort((a, b) => b - a)[3] || 1 : 1;
    return `<svg data-curve viewBox="-5 -5 110 110" role="img" aria-label="Tone curve"><rect width="100" height="100" fill="#1f2224"/>${h ? `<path d="M0 100${[...h].map((v, i) => `L${(i / .63).toFixed(1)} ${(100 - Math.min(1, v / top) * 88).toFixed(1)}`).join('')}L100 100Z" fill="${col}" opacity=".16"/>` : ''}<path d="M25 0V100M50 0V100M75 0V100M0 25H100M0 50H100M0 75H100M0 100L100 0" stroke="#fff" stroke-opacity=".13" stroke-width=".6" fill="none"/><path d="${d}" stroke="${col}" stroke-width="1.8" fill="none"/>${pts().map((p, i) => `<circle cx="${p[0] * 100}" cy="${100 - p[1] * 100}" r="${drag?.i === i ? 4.4 : 3.2}" fill="${col}" stroke="#191b1d" stroke-width="1.2"/>`).join('')}</svg>`;
  }
  const redraw = () => { const n = x.$('panel').querySelector('[data-curve]'); if (n) n.outerHTML = curveSvg(); };
  function curveDown(e, svg) {
    e.preventDefault(); const r = svg.getBoundingClientRect(), at = e => [(e.clientX - r.left) / r.width * 1.1 - .05, 1 - ((e.clientY - r.top) / r.height * 1.1 - .05)], cl = v => Math.min(1, Math.max(0, v)), [u, v] = at(e);
    let p = pts().map(q => [...q]), i = p.findIndex(q => Math.hypot(q[0] - u, q[1] - v) < .1); const now = performance.now(), mark = 'pt' + i;
    if (i >= 0 && tap[0] === mark && now - tap[1] < 340) { x.push(); if (i > 0 && i < p.length - 1) p.splice(i, 1); else p[i] = i ? [1, 1] : [0, 0]; keep(p); tap = ['', 0]; x.panel(); x.draw(); return; }
    tap = [mark, now]; let pushed = false; const start = () => { if (!pushed) { x.push(); pushed = true; x.busy(true); } };
    if (i < 0) { if (p.length > 9) return x.note('That’s the most points a curve can have'); start(); i = p.findIndex(q => q[0] > u); if (i < 1) i = i < 0 ? p.length - 1 : 1; p.splice(i, 0, [cl(u), cl(v)]); keep(p); }
    drag = { i }; redraw(); x.draw(); const from = p[i].slice();
    const move = e => { const [a, b] = at(e); if (!pushed && Math.hypot(a - u, b - v) < .015) return; start(); const lo = i ? p[i - 1][0] + .03 : 0, hi = i < p.length - 1 ? p[i + 1][0] - .03 : 1; p[i] = [Math.min(hi, Math.max(lo, cl(from[0] + a - u))), cl(from[1] + b - v)]; keep(p.map(q => [...q])); redraw(); x.draw(); };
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
  const adjust = {
    tone: () => s.page === 'curve' ? `<div class="curve">${curveSvg()}<div>${G.CURVES.map(c => `<button class="t" data-a="chan" data-v="${c[0]}" aria-pressed="${s.chan === c[0]}">${c[1]}</button>`).join('')}</div></div>`
      : list(lines('adj', G.TONE) + `<div class="ln pick"><span>Check</span>${chips('ck', 'watch', [[0, 'Off'], [1, 'Clipping'], [2, 'False colours']], x.eng.watch)}</div>`),
    balance: () => list(lines('adj', G.BALANCE) + x.row('wb', x.btn('white', 'none', 'As taken', !G.used(x.doc.adj, G.ZERO, G.PARTS.balance)) + x.btn('white', 'pick', 'Pick a grey', s.pick === 'white') + [['sun', 'Sunny'], ['cloud', 'Cloudy'], ['lamp', 'Lamp light'], ['tube', 'Tube light']].map(([k, n]) => x.btn('white', k, n, WB[k] && x.doc.adj.warmth === WB[k][0] && x.doc.adj.tint === WB[k][1])).join(''))),
    colour: () => {
      if (s.page === 'mixer') { const b = G.BANDS[s.band], q = d => css(((b[1] + d) / 360 + 1) % 1), c = k => G.MIX[s.band * 3 + k];
        return `<div class="bands">${G.BANDS.map((b, i) => `<button class="sw${G.used(x.doc.adj, G.ZERO, [0, 1, 2].map(k => G.MIX[i * 3 + k][0])) ? ' on' : ''}" data-a="band" data-v="${i}" style="--c:${css(b[1] / 360)}" aria-label="${b[0]}" aria-pressed="${s.band === i}"></button>`).join('')}</div>` + list(line('adj', c(0), 0, grad(q(-32), q(0), q(32))) + line('adj', c(1), 0, grad('#777b80', q(0))) + line('adj', c(2), 0, grad('#17191b', q(0), '#eef1f4'))); }
      if (s.page === 'grading') { const z = 'w' + s.zone, a = x.doc.adj, h = a[z + 'h'] * 6.28318, q = a[z + 's'] * 50;
        return chips('zn', 'zone', G.ZONES, s.zone) + `<div class="grade"><div class="wheel" data-wheel role="img" aria-label="Colour wheel"><i style="left:${50 + Math.cos(h) * q}%;top:${50 + Math.sin(h) * q}%"></i></div>${list(line('adj', DEF[z + 'l']) + line('adj', DEF.wBlend) + line('adj', DEF.wBal))}</div>`; }
      return list(lines('adj', G.COLOUR));
    },
    finish: () => list(lines('adj', G.FINISH)),
  };
  const cards = (kind, l) => x.row(kind, x.card(kind, '', 'None', !x.doc.film[kind], `<img src="${x.thumb}" alt="">`, '', '') + Object.entries(l).map(([k, m]) => x.card(kind, k, m.n, x.doc.film[kind] === k, `<img data-f="${kind}:${k}" src="${made.get(kind + k) || x.thumb}" alt="">`, '', '')).join(''));
  const film = {
    stock: () => list(cards('stock', G.STOCKS) + (x.doc.film.stock ? line('film', DEF.amount) : '') + line('film', DEF.push)),
    develop: () => list(lines('film', G.FILM.develop)),
    print: () => list(cards('print', G.PRINTS) + lines('film', G.FILM.print)),
    halation: () => list(lines('film', G.FILM.halation)), bloom: () => list(lines('film', G.FILM.bloom)),
    grain: () => list(chips('gg', 'gauge', [[0, '8 mm'], [1, '16 mm'], [2, '35 mm'], [3, '65 mm']], x.doc.film.gauge) + lines('film', G.FILM.grain)),
    damage: () => list(lines('film', G.FILM.damage) + x.row('sh', x.btn('shuffle', '', 'Shuffle'))),
    frame: () => list(chips('fr', 'frame', [[0, 'None'], [1, 'Film gate'], [2, '35 mm'], [3, '16 mm'], [4, 'Instant']], x.doc.film.frame) + (x.doc.film.frame ? G.defs(G.FILM.frame).map(d => line('film', d.c)).join('') : '')),
  };
  // Small pictures of the photo on each film, made one at a time while the phone is idle.
  let made = new Map(), madeOf = null;
  function thumbs(kind) {
    if (madeOf !== x.photo) { made = new Map(); madeOf = x.photo; } const todo = Object.keys(kind === 'stock' ? G.STOCKS : G.PRINTS).filter(k => !made.has(kind + k)), of = x.photo; if (!todo.length) return;
    const c = document.createElement('canvas'), N = c.width = c.height = 96, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(x.tiny, 0, 0, N, N); const src = g.getImageData(0, 0, N, N);
    const next = () => { const k = todo.shift(); if (!k || x.photo !== of || x.tab !== 'film') return; const o = new ImageData(new Uint8ClampedArray(src.data), N, N), f = { ...G.FILM0, [kind]: k }; for (let i = 0; i < o.data.length; i += 4) { const q = G.develop(f, [src.data[i] / 255, src.data[i + 1] / 255, src.data[i + 2] / 255]); for (let n = 0; n < 3; n++) o.data[i + n] = q[n] * 255; } g.putImageData(o, 0, 0); const u = c.toDataURL('image/jpeg', .85); made.set(kind + k, u); const im = x.$('panel').querySelector(`[data-f="${kind}:${k}"]`); if (im) im.src = u; x.idle(next); };
    setTimeout(next, 300);
  }
  const WB = { sun: [.12, .02], cloud: [.3, .06], lamp: [-.55, -.06], tube: [-.2, .32] };
  const sub = (o, zero, keys) => { for (const k of keys) o[k] = zero[k]; };

  return {
    s,
    html(tab, tool) {
      if (!SECTIONS[tab].some(q => q[0] === tool)) tool = last[tab]; if (tool !== last[tab]) s.page = ''; last[tab] = tool; if (tab === 'adjust' && !PAGES[tool]?.some(p => p[0] === s.page)) s.page = '';
      const A = tab === 'adjust', o = A ? x.doc.adj : x.doc.film, zero = A ? G.ZERO : G.FILM0, parts = A ? G.PARTS : G.FPARTS, name = SECTIONS[tab].find(q => q[0] === tool)[1]; if (s.page === 'curve' && !drag) hist = x.eng.histogram({ adj: x.tone() });
      const extra = (A && (tool === 'tone' && !s.page || tool === 'balance') ? x.btn('auto', tool, 'Auto') : '') + (A && s.page === 'mixer' ? x.ico('aim', '', 'pick', 'Pick a colour from the photo', s.pick === 'mixer') : '') + (!A && G.lutOn(o) && ['stock', 'develop', 'print'].includes(tool) ? x.ico('lut', '', 'save', 'Save these colours as a LUT file') : '') + (G.used(o, zero, parts[tool]) ? x.ico('reset', tool, 'reset', 'Reset ' + name) : '');
      const head = x.ico('back', '', 'left', 'Back') + (PAGES[tool] && A ? `<div class="pages">${PAGES[tool].map(([v, n]) => x.btn('page', v, n, s.page === v)).join('')}</div>` : `<span>${A ? 'Adjust' : 'Film'}</span>`) + extra;
      if (!A && (tool === 'stock' || tool === 'print')) thumbs(tool);
      return { tool, head, h: (A ? adjust : film)[tool](), bar: x.row('tools', SECTIONS[tab].map(([k, n]) => x.btn('tool', k, n, k === tool, G.used(o, zero, parts[k]) ? 'on' : '')).join('')), order: SECTIONS[tab].findIndex(q => q[0] === tool) * 10 + (PAGES[tool]?.findIndex(p => p[0] === s.page) || 0) };
    },
    input(a, k, v) { const c = DEF[k], near = Math.abs(v - c[4]) < (c[3] - c[2]) * .012; x.doc[a][k] = near ? c[4] : v; return G.text(c, x.doc[a][k]); },
    down(e) { const c = e.target.closest('[data-curve]'), w = e.target.closest('[data-wheel]'); if (c) curveDown(e, c); else if (w) wheelDown(e, w); },
    leave() { s.pick = ''; s.page = ''; x.eng.watch = 0; },
    // A tap on the photo while picking a colour from it.
    picked(u, v) {
      const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d', { willReadFrequently: true }), n = Math.max(3, Math.round(Math.max(x.photo.width, x.photo.height) / 220)); g.drawImage(x.photo, u * x.photo.width - n / 2, v * x.photo.height - n / 2, n, n, 0, 0, 1, 1); const p = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255), how = s.pick; s.pick = '';
      if (how === 'white') { if (Math.max(...p) < .06 || Math.min(...p) > .985) return x.note('Too dark or too bright. Pick something grey.'); x.push(); Object.assign(x.doc.adj, G.neutral(p)); }
      else { const hi = Math.max(...p), d = hi - Math.min(...p); if (d < .04) return x.note('That part has no clear colour'); const h = ((hi === p[0] ? (p[1] - p[2]) / d : hi === p[1] ? 2 + (p[2] - p[0]) / d : 4 + (p[0] - p[1]) / d) * 60 + 360) % 360; let b = 0, m = 999; G.BANDS.forEach(([, at], i) => { const q = Math.min(Math.abs(h - at), 360 - Math.abs(h - at)); if (q < m) { m = q; b = i; } }); s.band = b; x.note(G.BANDS[b][0], 1400); }
    },
    act: {
      page: v => { s.page = v; s.pick = ''; }, chan: v => { s.chan = v; }, band: v => { s.band = +v; }, zone: v => { s.zone = v; }, watch: v => { x.eng.watch = +v; },
      aim: () => { s.pick = s.pick ? '' : 'mixer'; if (s.pick) x.note('Tap a colour in the photo'); },
      zero: v => { const now = performance.now(); if (tap[0] === v && now - tap[1] < 380) { const [a, k] = v.split(':'); if (x.doc[a][k] !== DEF[k][4]) { x.push(); x.doc[a][k] = DEF[k][4]; } tap = ['', 0]; } else { tap = [v, now]; x.hint('zero', 'Tap a name twice to reset it'); } },
      auto: v => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(x.photo, 0, 0, 96, 96); const d = g.getImageData(0, 0, 96, 96).data; x.push();
        if (v === 'tone') Object.assign(x.doc.adj, G.auto(d)); else { let s = [0, 0, 0], n = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = hi > 245 || hi < 20 ? 0 : 1 - (hi - lo) / hi; const k = w * w; n += k; for (let j = 0; j < 3; j++) s[j] += d[i + j] * k; } const q = G.neutral(s.map(v => v / Math.max(n, 1) / 255)); x.doc.adj.warmth = Math.round(q.warmth * 60) / 100; x.doc.adj.tint = Math.round(q.tint * 60) / 100; } },
      white: v => { if (v === 'pick') { s.pick = s.pick ? '' : 'white'; if (s.pick) x.note('Tap something in the photo that should be grey or white', 4000); return; } x.push(); [x.doc.adj.warmth, x.doc.adj.tint] = WB[v] || [0, 0]; },
      reset: v => { x.push(); const A = x.tab === 'adjust'; sub(A ? x.doc.adj : x.doc.film, A ? G.ZERO : G.FILM0, (A ? G.PARTS : G.FPARTS)[v]); x.note(SECTIONS[x.tab].find(q => q[0] === v)[1] + ' reset', 1400); },
      stock: v => { x.push(); x.doc.film.stock = v; }, print: v => { x.push(); x.doc.film.print = v; }, gauge: v => { x.push(); x.doc.film.gauge = +v; if (!x.doc.film.fg) x.doc.film.fg = .4; }, frame: v => { x.push(); x.doc.film.frame = +v; },
      shuffle: () => { x.push(); const f = x.doc.film; f.seed = 1 + Math.floor(Math.random() * 900); if (!f.dust && !f.hairs && !f.scratch) f.dust = .4; },
      lut: () => x.saveLut(G.cubeFile(x.doc.film, 'Beamly ' + (G.STOCKS[x.doc.film.stock]?.n || G.PRINTS[x.doc.film.print]?.n || 'film'))),
    },
  };
}
