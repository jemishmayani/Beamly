// What is printed along the edge of film: its name, frame numbers, bar codes and sound tracks. Drawn at the film's real size, in millimetres,
// as white on black. The film shader inks it in. The names are Beamly's own, or whatever the person types.
import { words } from './names.js';
export const FONTS = ['600 20px Barlow Condensed', '900 20px Doto'];
const CAPS = '"Barlow Condensed",system-ui,sans-serif', DOTS = 'Doto,monospace';
// The bar code under each picture on 35 mm film: a clock track, and beside it the film and the frame number.
function dx(g, x, y, n, half) {
  const bin = (v, l) => (v & (1 << l) - 1).toString(2).padStart(l, '0'), d = '1' + bin(83, 7) + '0' + bin(5, 4) + bin(n, 6) + half + '0', b = '101010' + d + [...d].filter(c => c === '1').length % 2 + '0101', w = 13 / 31;
  for (let i = 0; i < 31; i++) { if (i < 5 || i > 27 ? i % 30 !== 1 && i !== 29 : i % 2 === 0) g.fillRect(x + i * w, y, w * 1.02, .52); if (b[i] === '1') g.fillRect(x + i * w, y + .56, w * 1.02, .52); }
}
export function print(d, f, big = 2048) {
  const [W, H] = d.outer, k = Math.min(big / Math.max(W, H), 90), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const g = c.getContext('2d'); g.scale(c.width / W, c.height / H); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  const name = words(f, d).toUpperCase(), n = f.frNum || 12, [X, Y, w, h] = d.open, e = d.edge;
  const Z = 64; // letters are set large and drawn small: at their real size, a millimetre, their spacing would be rounded to nothing
  const say = (t, x, y, s, o = {}) => { g.save(); g.translate(x, y); if (o.turn) g.rotate(o.turn); g.scale(1 / Z, 1 / Z); g.font = `${o.dots ? 900 : 600} ${s * 1.36 * Z}px ${o.dots ? DOTS : CAPS}`; g.textAlign = o.at || 'left'; g.letterSpacing = (o.gap ?? .06) * s * Z + 'px'; g.fillText(t, 0, s * .06 * Z); const m = g.measureText(t).width / Z; g.restore(); return m; };
  const tri = (x, y, s) => { g.beginPath(); g.moveTo(x, y - s / 2); g.lineTo(x + s * .8, y); g.lineTo(x, y + s / 2); g.fill(); };
  // The pattern repeats along the roll, so what falls on this piece is whatever the camera happened to line up.
  const along = (step, start, draw) => { const from = start + (d.ext || 0); for (let x = from - step * Math.ceil(from / step + 1), i = -Math.ceil(from / step + 1); x < W + step; x += step, i++) draw(x, i); };
  if (e === 'neg' || e === 'mono' || e === 'chrome') {
    const T = .98, B = H - .98, s = 1.22;
    along(38, 3.2, (x, i) => { say(name, x, T, s); if (e !== 'neg') say(e === 'mono' ? 'SAFETY FILM' : 'REVERSAL', x + 21, T, s * .9, { gap: .1 }); else { say(String(n + i), x + 24.5, T, s * 1.1); tri(x + 22.4, T, 1); } });
    along(38, 5.6, (x, i) => { const q = n + i; if (q < 0) return;
      if (e === 'chrome') { say(String(q), x, B, 1.4, { dots: 1 }); say(q + 'A', x + 19, B, 1.4, { dots: 1 }); tri(x + 5, B, 1); tri(x + 25, B, 1); return; }
      const m = say(String(q), x, B, 1.4); if (e === 'mono') { tri(x + m + .6, B, 1.1); say(q + 'A', x + 19, B, 1.4); tri(x + 22.6, B, 1.1); return; }
      say(q + 'A', x + 19, B, 1.4); dx(g, x + 3.6, H - 1.55, q, 0); dx(g, x + 23.4, H - 1.55, q, 1); });
  }
  if (e === 'roll') { const T = Y * .5, B = H - T, s = 1.45;
    along(66, 5, (x, i) => { tri(x, T, 1.3); say(String(n + i), x + 2.2, T, s * 1.1); say(name, x + 14, T, s); tri(x + 38, T, 1.3); say(n + i + 'A', x + 40.2, T, s * 1.1); });
    along(66, 16, (x, i) => { say('SAFETY FILM', x, B, s, { gap: .14 }); say(String(n + i), x + 27, B, s * 1.1); for (let q = 0; q < 7; q++) if ('1011010'[q] === '1') g.fillRect(x + 33 + q * .62, B - .6, .62, 1.2); }); }
  if (e === 'sheet') { say(name, X + w * .06, H - Y * .48, Math.min(2.1, Y * .5)); say('SAFETY FILM', X + w * .62, H - Y * .48, Math.min(2.1, Y * .5), { gap: .16 }); say(String(n), X + w * .95, H - Y * .48, Math.min(2.1, Y * .5), { dots: 1 }); }
  if (e === 'cine') { // key numbers, which let an editor find every single frame again
    const s = d.small || 1.15, y = d.lane || .95; along(d.key || 38, d.off ?? 2, (x, i) => { const m = say(name, x, y, s); if (d.eye) say(d.eye, x + 38 * .62, H - y, s * 1.2, { gap: .2 }); const t = say('BM 23 ' + (4417 + n) + ' ' + (6032 + i), x + m + s * 1.6, y, s, { gap: .12 }); g.beginPath(); g.arc(x + m + t + s * 2.6, y, s * .34, 0, 7); g.fill(); });
    if (H > 30 && !d.eye) along(38, 1, x => { for (let q = 0; q < 46; q++) if (Math.sin(q * 12.9898 + 4) * 43758.5453 % 1 > -.1 || q % 9 === 0) g.fillRect(x + q * .3, H - 1.5, .3, 1.05); });
  }
  if (e === 'track') { // sound, drawn as light: the wider the clear line, the louder
    for (let x = 0; x < W; x += .05) for (const y of [5.72, 6.86]) { const v = .12 + .36 * Math.abs(Math.sin(x * 2.9 + n) * Math.sin(x * .83 + 1) * (.6 + .4 * Math.sin(x * 13))); g.fillRect(x, y - v, .056, v * 2); }
    say(name, 1.4, .98, 1.15); say(String(n), W - 2, .98, 1.2, { at: 'right' }); }
  if (e === 'cart') { const y = H - (H - Y - h) * .5, s = Math.min(1.7, (H - Y - h) * .5); say(String(n), X + w * .06, y, s * 1.1); tri(X + w * .06 + s * 2, y, s * .8); say(name, X + w * .36, y, s); }
  // On paper. Sizes are hundredths of the picture's short side.
  const M = H - Y - h, mid = Y + h + M / 2, q = Math.min(3, M * .4);
  if (e === 'date') say(name, X + w / 2, mid, q, { at: 'center', gap: .3 });
  if (e === 'stamp') { say(name, X, mid, q * 1.25, { gap: .16 }); say(String(n), X + w, mid, q * 1.7, { at: 'right' }); }
  if (e === 'studio') say(name, X + w / 2, mid + M * .06, Math.min(4.4, M * .24), { at: 'center', gap: .42 });
  if (e === 'label') { say(name, X, Y + h + M * .34, Math.min(3.4, M * .17), { gap: .08 }); say('No. ' + n, X, Y + h + M * .58, Math.min(2.6, M * .13), { gap: .06 }); }
  if (e === 'contact') { say(name, X + w * .5, Y * .3, Math.min(2.2, Y * .26), { at: 'center' }); tri(X + 2, H - M * .3, Math.min(2, M * .22)); say(String(n), X + 4.6, H - M * .3, Math.min(2.6, M * .3)); say(n + 'A', X + w * .6, H - M * .3, Math.min(2.6, M * .3)); }
  return c;
}
