// Finds people in the photo, entirely on the phone. Gives back a picture that is black where the person is and white elsewhere.
let files, worker, n = 0, sent = false;
const bytes = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.arrayBuffer(); };

function start() { // resolves to a worker, or to null when this phone can't run one
  return worker ||= new Promise(ok => {
    let w, t = setTimeout(() => { w?.terminate(); ok(null); }, 6000); const no = () => { clearTimeout(t); ok(null); };
    try { w = new Worker(new URL('./person-worker.js', import.meta.url), { type: 'module' }); w.onerror = no; w.onmessage = e => { if (e.data.up) { clearTimeout(t); ok(w); } }; } catch { no(); }
  });
}
async function run(job) {
  const w = await start(); if (!w) return (await import('./person-core.js')).cut(job);
  return new Promise((ok, no) => { const id = ++n; w.onmessage = e => { if (e.data.id === id) e.data.error ? no(new Error(e.data.error)) : ok(e.data.a); }; w.onerror = e => no(new Error(e.message || 'worker')); w.postMessage({ ...job, id }); });
}

export async function findPerson(photo) {
  const k = 640 / Math.max(photo.width, photo.height), fit = v => Math.max(256, Math.round(v * k / 32) * 32), w = fit(photo.width), h = fit(photo.height);
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(photo, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), data = new Float32Array(w * h * 3), z = w * h;
  for (let i = 0; i < z; i++) for (let j = 0; j < 3; j++) data[j * z + i] = d.data[i * 4 + j] / 127.5 - 1;
  files ||= Promise.all([bytes('person/ort.wasm'), bytes('person/modnet.onnx')]); files.catch(() => files = null);
  const [wasm, model] = await files, a = await run(sent ? { data, w, h } : { wasm, model, data, w, h }); sent = true; let sure = 0;
  for (let i = 0; i < z; i++) { const m = Math.min(1, Math.max(0, (a[i] - .04) / .92)); if (m > .85) sure++; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 * (1 - m); d.data[i * 4 + 3] = 255; }
  if (sure < z * .004) return null; // nobody here
  x.putImageData(d, 0, 0); return c;
}
