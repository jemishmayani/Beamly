// Times each kind of drawing on this phone, the way a moving finger would cause it. Nothing is sent anywhere.
import { ZERO, FILM0 } from './grade.js';
function scene() { // a made-up photo, so nobody's own picture is needed
  const c = document.createElement('canvas'); c.width = 3000; c.height = 4000; const x = c.getContext('2d', { willReadFrequently: true }), g = x.createLinearGradient(0, 0, 0, 4000); g.addColorStop(0, '#f3c98a'); g.addColorStop(.5, '#a77f8d'); g.addColorStop(1, '#1d2a35'); x.fillStyle = g; x.fillRect(0, 0, 3000, 4000);
  for (let i = 0; i < 260; i++) { x.fillStyle = `hsl(${i * 47 % 360} 45% ${20 + i * 13 % 50}%)`; x.fillRect(i * 577 % 3000, 1800 + i * 331 % 2200, 60 + i * 29 % 260, 80 + i * 53 % 400); } x.fillStyle = '#fff'; x.beginPath(); x.arc(2100, 900, 130, 0, 7); x.fill(); return c;
}
export async function speed(eng, { light, fx, w, h, step }) {
  const t0 = performance.now(), photo = scene(); let t = performance.now(); eng.setPhoto(photo); eng.gl.finish(); const open = performance.now() - t, px = new Uint8Array(4), k = 3000 / 4000, r = w / h, region = r < k ? [0, .5 - .5 * k / r, 1, k / r] : [.5 - .5 * r / k, 0, r / k, 1];
  const D = (adj = {}, layers = [], film = {}) => ({ adj: { ...ZERO, ...adj }, layers, film: { ...FILM0, ...film } }), L = n => ['Spotlight', 'Neon stage', 'Moonlight', 'Window beam'].slice(0, n).map(light), rain = fx('rain-steady', { x: .5, y: .5 }); await eng.load('rain-steady', false);
  const up = (o, key, a = .2) => i => { o[key] = a + i * .02; };
  const all = [
    ['Exposure', () => { const d = D(); return [d, up(d.adj, 'exposure')]; }],
    ['Exposure, with noise and sharpen on', () => { const d = D({ noise: .6, cnoise: .5, sharpen: .5 }); return [d, up(d.adj, 'exposure')]; }],
    ['Noise', () => { const d = D(); return [d, up(d.adj, 'noise')]; }],
    ['Colour mixer', () => { const d = D(); return [d, up(d.adj, 'x5s')]; }],
    ['One light', () => { const l = L(1), d = D({}, l); return [d, up(l[0], 'volume')]; }],
    ['Top one of four lights', () => { const l = L(4), d = D({}, l); return [d, up(l[3], 'volume')]; }],
    ['Lowest of four lights', () => { const l = L(4), d = D({}, l); return [d, up(l[0], 'volume')]; }],
    ['Rain', () => { const d = D({}, [rain]); return [d, up(rain, 'opacity')]; }],
    ['Film grain, over three lights', () => { const d = D({}, L(3), { stock: 'gold200' }); return [d, up(d.film, 'fg')]; }],
    ['Halation and bloom', () => { const d = D({}, L(1), { bloom: .5 }); return [d, up(d.film, 'hal')]; }],
    ['Everything together', () => { const l = L(3), d = D({ noise: .5, sharpen: .4, clarity: .3, x5s: .3 }, [...l, rain], { stock: 'gold200', hal: .5, bloom: .5, fg: .4 }); return [d, up(rain, 'opacity')]; }],
  ], out = [], gl = eng.gl;
  try {
    for (const [n, [name, make]] of all.entries()) {
      step(n / all.length); const row = { name };
      for (const plain of [true, false]) {
        eng.plain = plain; eng.forget(); const [doc, move] = make(), T = [];
        for (let i = 0; i < 11; i++) { move(i); eng.hurry = true; const t = performance.now(); eng.draw(doc, region, w, h, false, 72, false); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 2) T.push(performance.now() - t); if (i % 4 === 3) await new Promise(r => setTimeout(r)); }
        row[plain ? 'all' : 'now'] = T.sort((a, b) => a - b)[4];
      }
      out.push(row);
    }
  } finally { eng.plain = eng.hurry = false; eng.forget(); }
  return { rows: out, open, total: performance.now() - t0 };
}
