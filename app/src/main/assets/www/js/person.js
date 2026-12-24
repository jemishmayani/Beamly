// Finds people in the photo, entirely on the phone. Gives back { c, sure }: c is black where the person is and white elsewhere.
// sure is false when something stands out but it doesn't look like a person. Nothing at all gives null.
let worker, n = 0, loaded;
const bytes = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.arrayBuffer(); };

function start() { // resolves to a worker, or to null when this phone can't run one
  return worker ||= new Promise(ok => {
    let w, t = setTimeout(() => { w?.terminate(); ok(null); }, 6000); const no = () => { clearTimeout(t); ok(null); };
    try { w = new Worker(new URL('./person-worker.js', import.meta.url), { type: 'module' }); w.onerror = no; w.onmessage = e => { if (e.data.up) { clearTimeout(t); ok(w); } }; } catch { no(); }
  });
}
async function run(job) {
  const w = await start(); if (!w) return (await import('./person-core.js')).work(job);
  return new Promise((ok, no) => { const id = ++n; w.onmessage = e => { if (e.data.id === id) e.data.error ? no(new Error(e.data.error)) : ok(e.data.r); }; w.onerror = e => no(new Error(e.message || 'worker')); w.postMessage({ ...job, id }); });
}

const load = () => loaded ||= Promise.all(['ort.wasm', 'modnet.onnx', 'nanodet.onnx'].map(f => bytes('person/' + f))).then(([wasm, model, finder]) => run({ wasm, model, finder })).catch(x => { loaded = null; throw x; });
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x]; };

// Boxes around the people, as [left, top, right, bottom, sureness] from 0 to 1 of the photo. One for each person.
async function people(photo) {
  const L = Math.max(photo.width, photo.height), q = 416 / L, [, x] = sheet(416, 416), Z = 416 * 416; x.fillStyle = '#000'; x.fillRect(0, 0, 416, 416); x.drawImage(photo, 0, 0, photo.width * q, photo.height * q);
  const s = x.getImageData(0, 0, 416, 416).data, pic = new Float32Array(Z * 3), M = [103.53, 116.28, 123.675], D = [57.375, 57.12, 58.395]; // blue, green, red, with the finder's own levels
  for (let i = 0; i < Z; i++) for (let j = 0; j < 3; j++) pic[j * Z + i] = (s[i * 4 + 2 - j] - M[j]) / D[j];
  const keep = [], area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  for (const b of await run({ pic })) if (b[4] > .36) { // several boxes on one person become one
    const k = keep.find(k => area([Math.max(b[0], k[0]), Math.max(b[1], k[1]), Math.min(b[2], k[2]), Math.min(b[3], k[3])]) > .4 * Math.min(area(b), area(k)));
    if (!k) keep.push(b); else if (b[4] > .5) { k[0] = Math.min(k[0], b[0]); k[1] = Math.min(k[1], b[1]); k[2] = Math.max(k[2], b[2]); k[3] = Math.max(k[3], b[3]); }
  }
  return keep.map(b => [b[0] / q / photo.width, b[1] / q / photo.height, b[2] / q / photo.width, b[3] / q / photo.height, b[4]].map(v => Math.min(1, Math.max(0, v))));
}

// The shape of the people in one part of the photo, white on black.
async function shape(photo, [l, t, r, b], size) {
  const W = (r - l) * photo.width, H = (b - t) * photo.height, k = size / Math.max(W, H), fit = v => Math.max(256, Math.round(v * k / 32) * 32), w = fit(W), h = fit(H), z = w * h, [c, x] = sheet(w, h);
  x.drawImage(photo, l * photo.width, t * photo.height, W, H, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), data = new Float32Array(z * 3);
  for (let i = 0; i < z; i++) for (let j = 0; j < 3; j++) data[j * z + i] = d.data[i * 4 + j] / 127.5 - 1;
  const a = await run({ data, w, h }); for (let i = 0; i < z; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 * a[i]; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return c;
}

export async function findPerson(photo) {
  await load(); const boxes = await people(photo), sure = boxes.length > 0 && boxes[0][4] > .42, k = Math.min(1, 1400 / Math.max(photo.width, photo.height)), w = Math.max(1, Math.round(photo.width * k)), h = Math.max(1, Math.round(photo.height * k)), z = w * h, [c, x] = sheet(w, h);
  x.drawImage(await shape(photo, [0, 0, 1, 1], 576), 0, 0, w, h);
  // Then a closer look at each person, which fills in small things such as ears, earrings and fingers.
  x.globalCompositeOperation = 'lighten';
  if (sure) for (const b of boxes.slice(0, 3)) {
    const mx = (b[2] - b[0]) * .12, my = (b[3] - b[1]) * .12, p = [Math.max(0, b[0] - mx), Math.max(0, b[1] - my), Math.min(1, b[2] + mx), Math.min(1, b[3] + my)], W = p[2] - p[0], H = p[3] - p[1];
    if (W * H > .55) continue; x.drawImage(await shape(photo, p, 448), p[0] * w, p[1] * h, W * w, H * h);
  }
  x.globalCompositeOperation = 'source-over';
  const d = x.getImageData(0, 0, w, h), a = new Float32Array(z), g = new Float32Array(z), [, y] = sheet(w, h); y.drawImage(photo, 0, 0, w, h); const s = y.getImageData(0, 0, w, h).data;
  for (let i = 0; i < z; i++) { a[i] = d.data[i * 4] / 255; g[i] = (s[i * 4] * .3 + s[i * 4 + 1] * .59 + s[i * 4 + 2] * .11) / 255; }
  if (sure) only(a, w, h, boxes.map(b => [b[0] * w, b[1] * h, b[2] * w, b[3] * h]));
  const q = snap(a, g, w, h, Math.max(2, Math.round(Math.max(w, h) / 230))); let seen = 0;
  for (let i = 0; i < z; i++) { const m = Math.min(1, Math.max(0, (q[i] - .12) / .78)); if (m > .85) seen++; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 * (1 - m); d.data[i * 4 + 3] = 255; }
  if (seen < z * (sure ? .0015 : .015)) return null; // nobody here
  x.putImageData(d, 0, 0); return { c, sure };
}

// Moves a soft edge onto the photo's own edge (a guided filter), and leaves everything away from the edge alone.
function snap(a, g, w, h, r) {
  const z = a.length, tmp = new Float32Array(z), mean = v => { // the average of a square around every point
    const o = new Float32Array(z);
    for (let y = 0; y < h; y++) { let s = 0, n = 0; const R = y * w; for (let x = 0; x < Math.min(r, w); x++) { s += v[R + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += v[R + x + r]; n++; } if (x - r - 1 >= 0) { s -= v[R + x - r - 1]; n--; } tmp[R + x] = s / n; } }
    const s = new Float64Array(w); let n = 0; for (let y = 0; y < Math.min(r, h); y++) { n++; for (let x = 0; x < w; x++) s[x] += tmp[y * w + x]; }
    for (let y = 0; y < h; y++) { if (y + r < h) { n++; for (let x = 0; x < w; x++) s[x] += tmp[(y + r) * w + x]; } if (y - r - 1 >= 0) { n--; for (let x = 0; x < w; x++) s[x] -= tmp[(y - r - 1) * w + x]; } for (let x = 0; x < w; x++) o[y * w + x] = s[x] / n; }
    return o;
  };
  const mg = mean(g), ma = mean(a), t = new Float32Array(z); for (let i = 0; i < z; i++) t[i] = g[i] * a[i]; const mga = mean(t); for (let i = 0; i < z; i++) t[i] = g[i] * g[i]; const mgg = mean(t), B = new Float32Array(z);
  for (let i = 0; i < z; i++) { const k = (mga[i] - mg[i] * ma[i]) / (mgg[i] - mg[i] * mg[i] + 4e-4); t[i] = k; B[i] = ma[i] - k * mg[i]; }
  const mk = mean(t), mb = mean(B); for (let i = 0; i < z; i++) { const e = Math.min(1, 8 * Math.min(ma[i], 1 - ma[i])); t[i] = a[i] * (1 - e) + e * Math.min(1, Math.max(0, mk[i] * g[i] + mb[i])); }
  return t;
}

// Keeps the shapes that belong to a person and drops the rest, such as a cup on the table beside them.
function only(a, w, h, boxes) {
  const inside = new Uint8Array(w * h), done = new Uint8Array(w * h), todo = new Int32Array(w * h);
  for (const [l, t, r, b] of boxes) { const mx = (r - l) * .07 + 3, my = (b - t) * .07 + 3; for (let y = Math.max(0, Math.floor(t - my)); y < Math.min(h, b + my); y++) inside.fill(1, y * w + Math.max(0, Math.floor(l - mx)), y * w + Math.max(0, Math.min(w, Math.ceil(r + mx)))); }
  for (let i = 0; i < a.length; i++) {
    if (done[i]) continue; if (a[i] <= .25) { if (!inside[i]) a[i] = 0; continue; }
    let n = 1, hit = 0; todo[0] = i; done[i] = 1;
    for (let k = 0; k < n; k++) { const p = todo[k], x = p % w; hit += inside[p]; for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < a.length && !done[q] && a[q] > .25) { done[q] = 1; todo[n++] = q; } }
    if (hit < n * .4) for (let k = 0; k < n; k++) a[todo[k]] = 0;
  }
}
