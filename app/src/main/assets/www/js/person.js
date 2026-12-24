// Finds people in the photo, entirely on the phone. Gives back { c, sure }: c is black where the person is and white elsewhere.
// sure is false when something stands out but it doesn't look like a person. Nothing at all gives null.
let files, worker, n = 0, sent = false;
const bytes = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.arrayBuffer(); };

function start() { // resolves to a worker, or to null when this phone can't run one
  return worker ||= new Promise(ok => {
    let w, t = setTimeout(() => { w?.terminate(); ok(null); }, 6000); const no = () => { clearTimeout(t); ok(null); };
    try { w = new Worker(new URL('./person-worker.js', import.meta.url), { type: 'module' }); w.onerror = no; w.onmessage = e => { if (e.data.up) { clearTimeout(t); ok(w); } }; } catch { no(); }
  });
}
async function run(job) {
  const w = await start(); if (!w) return (await import('./person-core.js')).find(job);
  return new Promise((ok, no) => { const id = ++n; w.onmessage = e => { if (e.data.id === id) e.data.error ? no(new Error(e.data.error)) : ok(e.data.r); }; w.onerror = e => no(new Error(e.message || 'worker')); w.postMessage({ ...job, id }); });
}

export async function findPerson(photo) {
  const k = 640 / Math.max(photo.width, photo.height), fit = v => Math.max(256, Math.round(v * k / 32) * 32), w = fit(photo.width), h = fit(photo.height);
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(photo, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), data = new Float32Array(w * h * 3), z = w * h;
  for (let i = 0; i < z; i++) for (let j = 0; j < 3; j++) data[j * z + i] = d.data[i * 4 + j] / 127.5 - 1;
  files ||= Promise.all([bytes('person/ort.wasm'), bytes('person/modnet.onnx'), bytes('person/nanodet.onnx')]); files.catch(() => files = null);
  // The finder gets the whole photo in a square, blue-green-red, with its own levels.
  const q = 416 / Math.max(w, h), t = document.createElement('canvas'), y = t.getContext('2d', { willReadFrequently: true }); t.width = t.height = 416; y.fillStyle = '#000'; y.fillRect(0, 0, 416, 416); y.imageSmoothingQuality = 'high'; y.drawImage(photo, 0, 0, w * q, h * q);
  const s = y.getImageData(0, 0, 416, 416).data, pic = new Float32Array(416 * 416 * 3), M = [103.53, 116.28, 123.675], D = [57.375, 57.12, 58.395];
  for (let i = 0; i < 416 * 416; i++) for (let j = 0; j < 3; j++) pic[j * 416 * 416 + i] = (s[i * 4 + 2 - j] - M[j]) / D[j];
  const [wasm, model, finder] = await files, { a, boxes } = await run(sent ? { data, w, h, pic } : { wasm, model, finder, data, w, h, pic }); sent = true;
  const sure = boxes.length > 0 && boxes[0][4] > .42; if (sure) only(a, w, h, boxes.filter(b => b[4] > .36).map(b => b.map(v => v / q))); let seen = 0;
  for (let i = 0; i < z; i++) { const m = Math.min(1, Math.max(0, (a[i] - .04) / .92)); if (m > .85) seen++; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 * (1 - m); d.data[i * 4 + 3] = 255; }
  if (seen < z * (sure ? .0015 : .015)) return null; // nobody here
  x.putImageData(d, 0, 0); return { c, sure };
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
