// Everything about colour that isn't drawing: which controls exist, their neutral values, tone curves and film colour.
// key, name, least, most, neutral. A key that starts with ">" belongs to the control above it and shows once that one is used.
const num = v => Math.round(v * 100), signed = v => (Math.round(v * 100) > 0 ? '+' : '') + Math.round(v * 100);
export const SHOW = { exposure: v => (v > 0 ? '+' : '') + (v * 3.5).toFixed(2), push: v => (v > 0 ? '+' : '') + (v * 2).toFixed(1), pExp: v => (v > 0 ? '+' : '') + (v * 2).toFixed(1), sRadius: v => v.toFixed(1) };
export const text = (c, v) => (SHOW[c[0]] || (c[2] < 0 ? signed : num))(v);
export const TONE = [['exposure', 'Exposure', -1, 1, 0], ['contrast', 'Contrast', -1, 1, 0], ['highlights', 'Highlights', -1, 1, 0], ['shadows', 'Shadows', -1, 1, 0], ['whites', 'Whites', -1, 1, 0], ['blacks', 'Blacks', -1, 1, 0]];
export const BALANCE = [['warmth', 'Warmth', -1, 1, 0], ['tint', 'Tint', -1, 1, 0]];
export const COLOUR = [['vibrance', 'Vibrance', -1, 1, 0], ['saturation', 'Saturation', -1, 1, 0]];
export const FINISH = [
  ['sharpen', 'Sharpen', 0, 1, 0], ['>sRadius', 'Radius', .5, 3, 1.2], ['>sDetail', 'Detail', 0, 1, .5], ['>sMask', 'Edges only', 0, 1, 0],
  ['texture', 'Texture', -1, 1, 0], ['clarity', 'Clarity', -1, 1, 0], ['dehaze', 'Dehaze', -1, 1, 0],
  ['noise', 'Noise', 0, 1, 0], ['>nDetail', 'Keep detail', 0, 1, .5], ['cnoise', 'Colour noise', 0, 1, 0], ['defringe', 'Colour fringes', 0, 1, 0],
  ['fade', 'Fade', 0, 1, 0],
  ['vignette', 'Vignette', -1, 1, 0], ['>vMid', 'Midpoint', 0, 1, .5], ['>vRound', 'Roundness', -1, 1, 0], ['>vFeather', 'Feather', 0, 1, .5], ['>vLights', 'Keep lights', 0, 1, 0],
  ['grain', 'Grain', 0, 1, 0], ['>gSize', 'Size', 0, 1, .5], ['>gRough', 'Roughness', 0, 1, .5]];
export const BANDS = [['Reds', 0], ['Oranges', 30], ['Yellows', 60], ['Greens', 120], ['Aquas', 180], ['Blues', 230], ['Purples', 272], ['Pinks', 320]];
export const ZONES = [['s', 'Shadows'], ['m', 'Midtones'], ['h', 'Highlights'], ['a', 'Everything']];
const key = c => c[0].replace('>', '');
export const MIX = BANDS.flatMap((b, i) => [[`x${i}h`, 'Hue', -1, 1, 0], [`x${i}s`, 'Saturation', -1, 1, 0], [`x${i}l`, 'Luminance', -1, 1, 0]]);
export const GRADE = [...ZONES.flatMap(([z]) => [[`w${z}h`, 'Hue', 0, 1, 0], [`w${z}s`, 'Amount', 0, 1, 0], [`w${z}l`, 'Luminance', -1, 1, 0]]), ['wBlend', 'Blending', 0, 1, .5], ['wBal', 'Balance', -1, 1, 0]];
export const CURVES = [['cA', 'All', '#fff'], ['cR', 'Red', '#ff6b61'], ['cG', 'Green', '#59d98c'], ['cB', 'Blue', '#6aa5ff']];
export const ADJ = [...TONE, ...BALANCE, ...COLOUR, ...FINISH, ...MIX, ...GRADE].map(c => [key(c), ...c.slice(1)]);
export const ZERO = { ...Object.fromEntries(ADJ.map(c => [c[0], c[4]])), cA: null, cR: null, cG: null, cB: null };
export const PARTS = { tone: [...TONE.map(key), 'cA', 'cR', 'cG', 'cB'], balance: BALANCE.map(key), colour: [...COLOUR, ...MIX, ...GRADE].map(key), finish: FINISH.map(key) };
export const used = (o, zero, keys = Object.keys(zero)) => !!o && keys.some(k => (o[k] ?? zero[k]) !== zero[k]);

// ---------- film ----------
export const FILM = {
  stock: [['>amount', 'Strength', 0, 1, 1], ['push', 'Push or pull', -1, 1, 0], ['daylamp', 'Light balance', -1, 1, 0], ['age', 'Expired', 0, 1, 0], ['>ageCol', 'Colour shift', -1, 1, .4]],
  develop: [['devContrast', 'Contrast', -1, 1, 0], ['separation', 'Separation', -1, 1, 0], ['boost', 'Colour boost', -1, 1, 0], ['black', 'Black point', -1, 1, 0], ['white', 'White point', -1, 1, 0],
    ['comp', 'Compression', 0, 1, 0], ['>compRange', 'Starts at', 0, 1, .5], ['>compWhite', 'White level', 0, 1, 1], ['>compCol', 'Keep colour', 0, 1, .4],
    ['toe', 'Shadows', -1, 1, 0], ['shoulder', 'Highlights', -1, 1, 0], ['shTint', 'Shadows', 0, 1, 0], ['>shHue', 'Colour', 0, 1, .55], ['hiTint', 'Highlights', 0, 1, 0], ['>hiHue', 'Colour', 0, 1, .11],
    ['layR', 'Red layer', -1, 1, 0], ['offR', 'Red density', -1, 1, 0], ['layG', 'Green layer', -1, 1, 0], ['offG', 'Green density', -1, 1, 0], ['layB', 'Blue layer', -1, 1, 0], ['offB', 'Blue density', -1, 1, 0]],
  print: [['pExp', 'Exposure', -1, 1, 0], ['pContrast', 'Contrast', -1, 1, 0], ['pDense', 'Colour density', -1, 1, 0], ['cyan', 'Cyan / red', -1, 1, 0], ['magenta', 'Pink / green', -1, 1, 0], ['yellow', 'Yellow / blue', -1, 1, 0], ['pBlack', 'Softer black', 0, 1, 0], ['pPaper', 'Paper warmth', -1, 1, 0], ['toning', 'Toning', 0, 1, 0], ['>toneHue', 'Toning colour', 0, 1, .09]],
  halation: [['hal', 'Halation', 0, 1, 0], ['>halSize', 'Size', 0, 1, .35], ['>halFrom', 'Bright parts', 0, 1, .5], ['>halHue', 'Colour', 0, .17, .035], ['>halWide', 'Wide glow', 0, 1, .3], ['>halSat', 'Strength', 0, 1, .94]],
  bloom: [['bloom', 'Bloom', 0, 1, 0], ['>bloomSize', 'Size', 0, 1, .5], ['>bloomFrom', 'Bright parts', 0, 1, .4], ['>bloomWarm', 'Warmth', -1, 1, 0], ['>bloomKeep', 'Keep contrast', 0, 1, .5]],
  grain: [['fg', 'Film grain', 0, 1, 0], ['>fgSize', 'Size', 0, 1, .5], ['>fgSoft', 'Softness', 0, 1, .4], ['>fgShadow', 'In shadows', 0, 1, .7], ['>fgMid', 'In midtones', 0, 1, 1], ['>fgHigh', 'In highlights', 0, 1, .4], ['>fgCol', 'Colour', 0, 1, .35], ['>fgClump', 'Clumps', 0, 1, 0]],
  damage: [['dmgAll', 'Strength', 0, 1, 1], ['dmgSize', 'Size', 0, 1, .4], ['dmgMid', 'Spare middle', 0, 1, 0],
    ['dust', 'Dust', 0, 1, 0], ['>dustSize', 'Size', 0, 1, .4], ['>dustFine', 'Fine dust', 0, 1, .5], ['>dustDark', 'Dark specks', 0, 1, .3],
    ['hairs', 'Hairs', 0, 1, 0], ['>hairLen', 'Length', 0, 1, .45], ['>hairCurl', 'Curl', 0, 1, .4], ['>hairThick', 'Thickness', 0, 1, .35], ['>hairDark', 'Dark hairs', 0, 1, .35],
    ['scratch', 'Scratches', 0, 1, 0], ['>scrLen', 'Length', 0, 1, .6], ['>scrThick', 'Thickness', 0, 1, .3], ['>scrBreak', 'Broken up', 0, 1, .3], ['>scrTilt', 'Tilt', -1, 1, 0], ['>scrCol', 'Coloured', 0, 1, .3],
    ['finger', 'Fingerprints', 0, 1, 0], ['>fingerSize', 'Size', 0, 1, .4],
    ['stain', 'Water stains', 0, 1, 0], ['>stainSize', 'Size', 0, 1, .5], ['>stainHue', 'Colour', 0, 1, .1], ['crack', 'Cracks', 0, 1, 0], ['>crackSize', 'Size', 0, 1, .5], ['>crackPatch', 'Patchy', 0, 1, .6],
    ['fold', 'Folds', 0, 1, 0], ['worn', 'Worn edges', 0, 1, 0], ['uneven', 'Uneven fading', 0, 1, 0],
    ['leak', 'Light leak', 0, 1, 0], ['>leakSide', 'Where', 0, 1, .02], ['>leakWide', 'Width', 0, 1, .45], ['>leakHue', 'Colour', 0, .17, .05], ['burn', 'Burnt end', 0, 1, 0], ['>burnSide', 'Where', 0, 1, .52], ['>burnRough', 'Rough edge', 0, 1, .4]],
  frame: [['frZoom', 'Picture size', 1, 4, 1], ['frSize', 'Border', 0, 1, .4], ['frSoft', 'Rough edge', 0, 1, .25], ['frNext', 'Amount', 0, 1, .2]],
};
export const FILMS = Object.values(FILM).flat().map(c => [key(c), ...c.slice(1)]);
export const FILM0 = { ...Object.fromEntries(FILMS.map(c => [c[0], c[4]])), stock: '', print: '', gauge: 2, frame: '', frText: '', frNum: 12, frPrint: 1, frRep: 1, frTone: 0, frTurn: 0, frX: 0, frY: 0, seed: 1 };
export const FPARTS = { stock: ['stock', ...FILM.stock.map(key)], print: ['print', ...FILM.print.map(key)], grain: [...FILM.grain.map(key), 'gauge'], damage: [...FILM.damage.map(key), 'seed'], frame: ['frame', 'frText', 'frNum', 'frPrint', 'frRep', 'frTone', 'frTurn', 'frX', 'frY', ...FILM.frame.map(key)], develop: FILM.develop.map(key), halation: FILM.halation.map(key), bloom: FILM.bloom.map(key) };
const LUTKEYS = ['stock', ...FILM.stock.map(key), ...FILM.develop.map(key), 'print', ...FILM.print.map(key)];
export const lutOn = f => !!f && (!!f.stock || !!f.print || used(f, FILM0, LUTKEYS.filter(k => !['stock', 'print', 'amount', 'toneHue', 'compRange', 'compWhite', 'compCol', 'ageCol', 'shHue', 'hiHue'].includes(k))));
export const MARKS = ['dust', 'hairs', 'scratch', 'finger', 'stain', 'crack', 'fold', 'worn', 'uneven', 'leak', 'burn'];
// How a photo was kept. Each sets a few marks. The rest go back to nothing.
export const KEPT = [['clean', 'Clean', {}], ['scan', 'Good scan', { dust: .16, hairs: .06 }], ['show', 'Projected', { scratch: .55, dust: .35, hairs: .15, scrLen: .9 }], ['shoebox', 'Shoebox', { dust: .4, hairs: .2, scratch: .12, finger: .4, uneven: .25 }],
  ['wallet', 'Wallet', { fold: .7, crack: .35, worn: .7, scratch: .15, dust: .15 }], ['attic', 'Attic', { stain: .6, uneven: .55, dust: .45, worn: .35, crack: .2 }], ['opened', 'Back opened', { leak: .7, dust: .1 }], ['last', 'Last picture', { burn: .45, leak: .25, dust: .12 }]];
export const lutKey = f => LUTKEYS.map(k => f[k]).join();
export const filmOn = f => !!f && (lutOn(f) || ['hal', 'bloom', 'fg', ...MARKS, 'frame'].some(k => f[k]));

// Beamly's own stocks. They are drawn from how kinds of film behave, not measured from any maker's product.
// c contrast, toe and sh lift the blacks and hold back the whites, col colour strength, s and h tint shadows and highlights,
// hue and sat change reds, yellows, greens, aquas, blues, magentas in turn. bw: how much each colour counts in black and white.
export const STOCKS = {
  portrait160: { n: 'Soft portrait', c: .06, toe: .035, sh: .05, col: .9, s: [.004, .008, .016], h: [.02, .008, -.022], hue: [6, 2, -8, -4, -4, 0], sat: [.92, .9, .72, .8, .82, .9] },
  portrait400: { n: 'Warm portrait', c: .12, toe: .045, sh: .06, col: .98, s: [.012, .01, .004], h: [.034, .014, -.04], hue: [8, -3, -14, -6, -6, 0], sat: [.98, .98, .7, .78, .8, .9] },
  fine100: { n: 'Vivid colour', c: .3, toe: .012, sh: .03, col: 1.2, s: [-.004, .002, .012], h: [.01, .004, -.008], hue: [-2, -4, -6, 0, 4, 0], sat: [1.22, 1.08, 1.05, 1.12, 1.15, 1.1] },
  gold200: { n: 'Golden day', c: .18, toe: .05, sh: .055, col: 1.08, s: [.022, .012, -.006], h: [.05, .028, -.07], hue: [6, -8, -20, -10, -6, 4], sat: [1.12, 1.22, .86, .8, .84, 1] },
  street400: { n: 'Green street', c: .22, toe: .03, sh: .04, col: 1, s: [-.014, .014, .01], h: [.008, .016, -.012], hue: [-4, 4, 10, 6, -4, -6], sat: [1.04, .92, 1.02, .98, .94, .9] },
  pushed800: { n: 'Pushed night', c: .36, toe: .055, sh: .03, col: .96, s: [.006, .014, .026], h: [.03, .012, -.03], hue: [4, 0, -4, 8, -6, 0], sat: [1.08, .94, .8, .94, 1, .92] },
  expired: { n: 'Expired', c: -.06, toe: .11, sh: .08, col: .78, s: [.03, .002, .034], h: [.03, .03, -.04], hue: [10, 6, 14, 10, 14, 8], sat: [.9, .84, .74, .78, .82, 1.02] },
  land50: { n: 'Vivid slide', c: .42, toe: -.004, sh: .015, col: 1.32, s: [-.008, -.002, .016], h: [.008, .002, .004], hue: [-4, -4, 6, -4, 6, 4], sat: [1.24, 1.08, 1.26, 1.16, 1.26, 1.2] },
  slide100: { n: 'Neutral slide', c: .28, toe: .004, sh: .02, col: 1.08, s: [-.002, .002, .012], h: [-.004, .002, .01], hue: [0, 0, 0, 0, 0, 0], sat: [1.04, 1, 1, 1.06, 1.1, 1.02] },
  slide64: { n: 'Classic slide', c: .38, toe: .006, sh: .03, col: 1.06, s: [.006, -.002, .01], h: [.022, .008, -.014], hue: [-6, -6, 6, 14, -8, -4], sat: [1.32, 1.04, .82, .84, 1.02, 1.04] },
  cross: { n: 'Cross process', c: .5, toe: .01, sh: .02, col: 1.16, s: [-.05, .01, .07], h: [.03, .06, -.09], hue: [-6, 10, 10, -6, 6, -6], sat: [1.16, 1.16, 1.12, 1.02, 1, 1.06] },
  cine250: { n: 'Day cinema', c: .04, toe: .03, sh: .075, col: .94, s: [-.006, .006, .018], h: [.018, .01, -.016], hue: [4, -2, -8, 4, -6, 0], sat: [1, .94, .8, .92, .9, .92] },
  cine500: { n: 'Lamp cinema', c: .08, toe: .04, sh: .08, col: .92, s: [-.014, .004, .036], h: [.012, .01, .006], hue: [4, 0, 0, 6, -8, 0], sat: [1.02, .92, .82, 1, 1, .92] },
  night800: { n: 'Neon night', c: .16, toe: .05, sh: .05, col: 1.04, s: [-.02, .012, .044], h: [.034, .008, .012], hue: [-6, 0, 6, -10, -10, 8], sat: [1.18, .94, .86, 1.14, 1.06, 1.12] },
  instant: { n: 'Instant', c: -.02, toe: .085, sh: .1, col: .86, s: [.012, .02, .03], h: [.03, .026, -.03], hue: [6, 4, -6, 8, -10, 0], sat: [.96, .94, .76, .86, .82, .92] },
  bw100: { n: 'Fine mono', c: .14, toe: .012, sh: .025, bw: [.3, .56, .14] },
  bw400: { n: 'Classic mono', c: .3, toe: .026, sh: .04, bw: [.36, .5, .14] },
  bw3200: { n: 'Gritty mono', c: .52, toe: .04, sh: .02, bw: [.3, .5, .2] },
  ortho: { n: 'Early mono', c: .3, toe: .035, sh: .05, bw: [.04, .5, .46], s: [.012, .004, -.01], h: [.014, .006, -.014] },
};
export const PRINTS = {
  cinema: { n: 'Cinema', c: .4, toe: .012, sh: .05, col: 1.08, s: [-.022, .004, .03], h: [.03, .014, -.034], hue: [4, -6, -10, 4, -8, 0], sat: [1.06, 1.02, .84, 1, .96, .96] },
  softcine: { n: 'Soft cinema', c: .2, toe: .03, sh: .07, col: .96, s: [-.012, .004, .02], h: [.018, .01, -.02], hue: [4, -4, -8, 2, -6, 0], sat: [1, .98, .86, .96, .92, .94] },
  coolcine: { n: 'Cool cinema', c: .36, toe: .016, sh: .05, col: 1.02, s: [-.018, .014, .022], h: [-.002, .012, .004], hue: [2, 2, 6, 2, -4, -4], sat: [1.02, .92, .98, 1.04, 1, .92] },
  gloss: { n: 'Gloss paper', c: .26, toe: .012, sh: .035, col: 1.1, s: [.004, 0, .004], h: [.012, .006, -.012], hue: [0, 0, -4, 0, 0, 0], sat: [1.06, 1.02, .98, 1, 1.02, 1.02] },
  matte: { n: 'Matte paper', c: .02, toe: .085, sh: .075, col: .92, s: [.01, .006, 0], h: [.012, .008, -.016], hue: [0, 0, 0, 0, 0, 0], sat: [.96, .96, .9, .94, .94, .94] },
  bleach: { n: 'Silver kept', c: .62, toe: .012, sh: .02, col: .46, s: [-.008, .002, .012], h: [.006, .004, -.004], hue: [0, 0, 0, 0, 0, 0], sat: [1, 1, 1, 1, 1, 1] },
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), toLin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, toS = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
export function hue3(h) { const f = n => { const k = (n + h * 6) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }
// An S-shaped curve through middle grey that never clips. k below 0 flattens it.
function bend(v, k) { if (k > 0) { const a = 3.1 * Math.sqrt(k * .8), t = Math.tanh(a * .5); return clamp(Math.tanh(a * (v - .46)) / t * .5 + .46 + (Math.tanh(a * .54) / t * -.5 + .54) * v ** 3 - (.46 - Math.tanh(a * .46) / t * .5) * (1 - v) ** 3); } return .46 + (v - .46) * (1 + k * .6); }
// Curves are worked out once and then looked up, so a whole table of colours takes a moment.
const tables = new Map(), read = (t, v) => { const x = v * 512, i = x | 0; return i >= 512 ? t[512] : t[i] + (t[i + 1] - t[i]) * (x - i); };
function table(name, f) { let t = tables.get(name); if (!t) { if (tables.size > 60) tables.clear(); t = new Float32Array(513); for (let i = 0; i <= 512; i++) t[i] = f(i / 512); tables.set(name, t); } return t; }
const bent = k => table('k' + k, v => clamp(bend(v, k))), paper = (m) => table(m.n, v => { v = clamp(bend(v, m.c)); v = clamp(m.toe + v * (1 - m.toe)); return v - m.sh * v ** 3.2; });
function medium(c, m) {
  let r = c[0], g = c[1], b = c[2];
  if (m.bw) { const y = toS(toLin(r) * m.bw[0] + toLin(g) * m.bw[1] + toLin(b) * m.bw[2]); r = g = b = y; }
  else {
    const y = .299 * r + .587 * g + .114 * b, hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
    if (d > 1e-5) { // turn and strengthen each family of colours, most where colour is strong
      const h = ((hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 6) % 6, i = Math.floor(h) % 6, t = h - Math.floor(h), s = t * t * (3 - 2 * t), n = (i + 1) % 6, w = Math.min(1, d / hi * 2.5);
      const turn = (m.hue[i] * (1 - s) + m.hue[n] * s) / 60 * w, k0 = m.col * (m.sat[i] * (1 - s) + m.sat[n] * s), k = 1 + (k0 - 1) * (k0 > 1 ? 1 - .45 * d : 1), H = (h + turn + 6) % 6;
      const q = n => { const k = (n + H) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }, qr = q(5), qg = q(3), qb = q(1), y2 = .299 * qr + .587 * qg + .114 * qb; // same lightness, new colour
      r = y + (qr - y2) * d * k; g = y + (qg - y2) * d * k; b = y + (qb - y2) * d * k;
    }
  }
  const p = paper(m); r = read(p, clamp(r)); g = read(p, clamp(g)); b = read(p, clamp(b));
  if (m.s) { const y = (r + g + b) / 3, u = (1 - y) ** 2 * Math.min(1, .35 + y * 4), v = y * y * (1 - y * .55); r += m.s[0] * u + m.h[0] * v; g += m.s[1] * u + m.h[1] * v; b += m.s[2] * u + m.h[2] * v; }
  return [clamp(r), clamp(g), clamp(b)];
}
// One colour through the whole film process: exposure, highlights, developing, the stock, the print, the colour head.
export function develop(f, c) {
  let e = c.map(v => { const lo = f.black * .12, hi = 1 - f.white * .16; v = f.black > 0 ? lo + v * (1 - lo) : clamp((v + lo) / (1 + lo)); return f.white > 0 ? clamp(v / hi) : v * (1 + f.white * .16); });
  if (f.push || f.comp) {
    let l = e.map(v => toLin(v) * 2 ** (f.push * 2));
    if (f.push > 0) l = l.map(v => v > .7 ? .7 + .3 * (1 - Math.exp(-(v - .7) / .3)) : v);
    if (f.comp) { // brings bright parts down gently. Their colour thins out as they near white, as it does on film
      const y = Math.max(1e-5, .2126 * l[0] + .7152 * l[1] + .0722 * l[2]), p = .5 - .42 * f.compRange, top = .62 + .38 * f.compWhite, s = toS(Math.min(1, y)), q = s > p ? p + (top - p) * (1 - Math.exp(-(s - p) / (top - p) * 1.15)) : s, n = s + (q - s) * f.comp, k = toLin(n) / y, thin = clamp((s - p) / (1 - p)) * f.comp * (1 - f.compCol) * .7;
      l = l.map(v => (v + (y - v) * thin) * k);
    }
    e = l.map(v => toS(clamp(v)));
  }
  if (f.daylamp) { // daylight film under a lamp goes orange, lamp film outdoors goes blue
    const y = .2126 * toLin(e[0]) + .7152 * toLin(e[1]) + .0722 * toLin(e[2]), k = f.daylamp * .75, l = [toLin(e[0]) * 2 ** k, toLin(e[1]) * 2 ** (k * .08), toLin(e[2]) * 2 ** -k], z = .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; e = l.map(v => toS(clamp(v * (y + 1e-5) / (z + 1e-5))));
  }
  if (f.separation || f.boost) {
    const y = .299 * e[0] + .587 * e[1] + .114 * e[2], d = Math.max(...e) - Math.min(...e), wc = e[0] - e[2], b = 1 + f.boost * (f.boost > 0 ? .7 * (1 - d) : .8);
    e = e.map(v => y + (v - y) * b); const s = f.separation * .22 * wc * (1 - Math.abs(wc)); e = [clamp(e[0] + s), clamp(e[1] - s * .12), clamp(e[2] - s)];
  }
  if (f.devContrast) { const t = bent(f.devContrast * .8); e = e.map(v => read(t, clamp(v))); }
  e = e.map(v => clamp(v));
  if (f.toe || f.shoulder) e = e.map(v => v < .5 ? v - f.toe * 1.1 * v * (.5 - v) : v + f.shoulder * 1.1 * (1 - v) * (v - .5));
  if (f.layR || f.layG || f.layB || f.offR || f.offG || f.offB) e = e.map((v, i) => { const k = [f.layR, f.layG, f.layB][i], o = [f.offR, f.offG, f.offB][i]; if (k) v = read(bent(k * .6), clamp(v)); return o ? clamp(v) ** 2 ** (-o * .6) : v; }); // each colour is its own layer of the film
  const st = STOCKS[f.stock]; if (st) { const s = medium(e, st); e = e.map((v, i) => v + (s[i] - v) * f.amount); }
  if (f.age) { // old film loses contrast, fogs over and drifts in colour
    const a = f.age, m = f.ageCol, fog = [.17 + .05 * m, .15 - .05 * m, .16 + .05 * m]; e = e.map((v, i) => { const u = v + (fog[i] - v * fog[i] * .9) * a * (1 - v * .5); return clamp(u + (.5 - u) * a * .16 - (i === 2 ? .05 * a * v : 0)); }); const y = .299 * e[0] + .587 * e[1] + .114 * e[2]; e = e.map(v => v + (y - v) * a * .28);
  }
  if (f.shTint || f.hiTint) { const y = .299 * e[0] + .587 * e[1] + .114 * e[2], p = (h, a, w) => { const q = hue3(h), m = .299 * q[0] + .587 * q[1] + .114 * q[2]; e = e.map((v, i) => clamp(v + (q[i] - m) * a * w)); }; if (f.shTint) p(f.shHue, f.shTint, .34 * (1 - y) ** 2 * Math.min(1, .3 + y * 5)); if (f.hiTint) p(f.hiHue, f.hiTint, .34 * y * y * Math.min(1, (1 - y) * 4 + .25)); }
  if (f.pExp) e = e.map(v => { const l = toLin(v) * 2 ** (f.pExp * 2); return toS(clamp(f.pExp > 0 && l > .7 ? .7 + .3 * (1 - Math.exp(-(l - .7) / .3)) : l)); });
  const pr = PRINTS[f.print]; if (pr) e = medium(e, pr);
  if (f.pContrast) { const t = bent(f.pContrast * .8); e = e.map(v => read(t, clamp(v))); }
  if (f.pDense) { const y = .299 * e[0] + .587 * e[1] + .114 * e[2], hi = Math.max(...e), d = hi - Math.min(...e), k = f.pDense, dark = 1 - k * .42 * d * (1 - .8 * y * y) * (k > 0 ? 1 : .7); e = e.map(v => clamp((y + (v - y) * (1 + k * .25)) * dark)); }
  if (f.cyan || f.magenta || f.yellow) { // filters in the enlarger: colour moves, lightness stays
    const y = .299 * e[0] + .587 * e[1] + .114 * e[2], g = [f.cyan, f.magenta, f.yellow].map(v => 2 ** (v * .5)), n = e.map((v, i) => v ** (1 / g[i])), z = .299 * n[0] + .587 * n[1] + .114 * n[2]; e = n.map(v => clamp(v + (y - z) * .85));
  }
  if (f.pBlack) e = e.map(v => v + (1 - v) ** 3 * .16 * f.pBlack);
  if (f.pPaper) e = e.map((v, i) => clamp(v * (1 + [.02, 0, -.13][i] * f.pPaper * v)));
  if (f.toning) { const y = .299 * e[0] + .587 * e[1] + .114 * e[2], q = hue3(f.toneHue), m = .299 * q[0] + .587 * q[1] + .114 * q[2], a = f.toning; e = e.map((v, i) => clamp((v + (y - v) * a) + (q[i] - m) * a * .42 * 4 * y * (1 - y) * .8)); }
  return e;
}
export function cube(f, n) { const o = new Float32Array(n ** 3 * 4); let i = 0; for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { const c = develop(f, [r / (n - 1), g / (n - 1), b / (n - 1)]); o[i++] = c[0]; o[i++] = c[1]; o[i++] = c[2]; o[i++] = 1; } return o; }
export function cubeFile(f, title, n = 33) { const c = cube(f, n), l = [`TITLE "${title}"`, `LUT_3D_SIZE ${n}`]; for (let i = 0; i < c.length; i += 4) l.push(`${c[i].toFixed(6)} ${c[i + 1].toFixed(6)} ${c[i + 2].toFixed(6)}`); return l.join('\n') + '\n'; }

// ---------- tone curve ----------
export const LINE = [[0, 0], [1, 1]];
// Smooth through every point and never overshoots (Fritsch and Carlson).
export function curve(p) {
  p = p || LINE; const n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / Math.max(1e-4, p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, a = t * t, b = a * t; return clamp((2 * b - 3 * a + 1) * p[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * p[i + 1][1] + (b - a) * h * m[i + 1]);
  };
}
export const curved = a => !!(a.cA || a.cR || a.cG || a.cB);
export function curveTable(a) { const f = [a.cR, a.cG, a.cB].map(curve), all = curve(a.cA), o = new Float32Array(1024); for (let i = 0; i < 256; i++) { const v = all(i / 255); for (let k = 0; k < 3; k++) o[i * 4 + k] = f[k](v); o[i * 4 + 3] = 1; } return o; }

// ---------- a small map of the photo ----------
// For any pixel it tells how bright its surroundings are, without mixing in what lies across an edge, and how hazy they are.
// (A guided filter: He, Sun and Tang, 2010. Haze from the dark channel: He, Sun and Tang, 2009.)
export function guide(src) {
  const k = Math.min(1, 320 / Math.max(src.width, src.height)), w = Math.max(8, Math.round(src.width * k)), h = Math.max(8, Math.round(src.height * k)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, N = w * h, L = new Float32Array(N), D = new Float32Array(N);
  for (let i = 0; i < N; i++) { L[i] = (d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114) / 255; D[i] = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255; }
  const box = (a, r) => { const t = new Float32Array(N), o = new Float32Array(N);
    for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let i = 0; i < Math.min(r, w); i++) { s += a[y * w + i]; n++; } for (let i = 0; i < w; i++) { if (i + r < w) { s += a[y * w + i + r]; n++; } if (i - r - 1 >= 0) { s -= a[y * w + i - r - 1]; n--; } t[y * w + i] = s / n; } }
    for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + i]; n++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + i]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + i]; n--; } o[y * w + i] = s / n; } } return o; };
  const small = (a, r) => { const t = new Float32Array(N), o = new Float32Array(N); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { let m = 1; for (let q = Math.max(0, i - r); q <= Math.min(w - 1, i + r); q++) m = Math.min(m, a[y * w + q]); t[y * w + i] = m; } for (let i = 0; i < w; i++) for (let y = 0; y < h; y++) { let m = 1; for (let q = Math.max(0, y - r); q <= Math.min(h - 1, y + r); q++) m = Math.min(m, t[q * w + i]); o[y * w + i] = m; } return o; };
  const mul = (a, b) => a.map((v, i) => v * b[i]), fit = (p, r, eps) => { const mI = box(L, r), mp = box(p, r), cI = box(mul(L, L), r), cp = box(mul(L, p), r), a = new Float32Array(N), b = new Float32Array(N); for (let i = 0; i < N; i++) { a[i] = (cp[i] - mI[i] * mp[i]) / (cI[i] - mI[i] * mI[i] + eps); b[i] = mp[i] - a[i] * mI[i]; } return [box(a, r), box(b, r)]; };
  const dark = small(D, 5), [a, b] = fit(L, 14, .006), [u, v] = fit(dark, 18, .001), o = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { o[i * 4] = a[i]; o[i * 4 + 1] = b[i]; o[i * 4 + 2] = u[i]; o[i * 4 + 3] = v[i]; }
  const top = [...dark.keys()].sort((p, q) => dark[q] - dark[p]).slice(0, Math.max(4, N * .002 | 0)), air = [0, 1, 2].map(k => clamp(top.reduce((s, i) => s + d[i * 4 + k], 0) / top.length / 255, .35, 1));
  return { w, h, data: o, air };
}

// ---------- automatic ----------
export function auto(px) { // px: small RGBA picture
  const n = px.length / 4, l = new Float32Array(n); for (let i = 0; i < n; i++) l[i] = (px[i * 4] * .299 + px[i * 4 + 1] * .587 + px[i * 4 + 2] * .114) / 255; l.sort();
  const at = q => l[Math.min(n - 1, Math.floor(q * n))], mid = Math.max(.04, at(.5)), e = clamp(Math.log2(.46 / mid) / 1.6 * .55, -.45, .5), g = 2 ** (e * 1.6), hi = at(.995) * g, lo = at(.01) * g, r = v => Math.round(v * 100) / 100;
  return { exposure: r(e), contrast: r(clamp((.62 - (at(.9) - at(.1)) * g) * .5, 0, .25)), highlights: r(-clamp((at(.93) * g - .8) * 1.4, 0, .6)), shadows: r(clamp((.2 - at(.15) * g) * 1.6, 0, .4)), whites: r(clamp((.97 - hi) * 1.6, -.35, .45)), blacks: r(clamp((.02 - lo) * 2.2, -.45, .15)) };
}
// The warmth and tint that make a colour grey.
export function neutral([r, g, b]) {
  const eff = v => v * (1 + .9 * v * v), back = t => { let a = -1, z = 1; for (let i = 0; i < 24; i++) { const m = (a + z) / 2; eff(m) < t ? a = m : z = m; } return (a + z) / 2; };
  const w = (b - r) / Math.max(.02, .16 * r + .18 * b), m = ((r * (1 + .16 * w) + b * (1 - .18 * w)) / 2), t = (1 - m / Math.max(.02, g)) / .1; return { warmth: Math.round(back(w) * 100) / 100, tint: Math.round(back(t) * 100) / 100 };
}
