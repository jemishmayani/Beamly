// Runs two small models on the phone itself: NanoDet says where there are people, MODNet cuts out their exact shape. Used by person-worker.js, or directly if workers aren't available.
import * as ort from '../person/ort.js';
let ready;
async function cut({ data, w, h }) {
  const s = (await ready)[0], half = s.inputMetadata?.[0]?.type === 'float16', x = new ort.Tensor(half ? 'float16' : 'float32', half ? toHalf(data) : data, [1, 3, h, w]);
  const out = (await s.run({ [s.inputNames[0]]: x }))[s.outputNames[0]];
  return out.type === 'float16' && !(typeof Float16Array !== 'undefined' && out.data instanceof Float16Array) ? fromHalf(out.data) : Float32Array.from(out.data);
}
// Boxes around people, as [left, top, right, bottom, sureness], in the 416 x 416 picture the finder is given.
async function people(pic) {
  const s = (await ready)[1], out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', pic, [1, 3, 416, 416]) }), all = Object.values(out), boxes = [];
  for (const c of all.filter(t => t.dims.at(-1) === 80)) {
    const n = c.dims.at(-2), side = Math.sqrt(n), step = 416 / side, b = all.find(t => t.dims.at(-1) === 32 && t.dims.at(-2) === n).data;
    for (let i = 0; i < n; i++) {
      const p = c.data[i * 80]; if (p < .25) continue; // the first of the 80 kinds is "person"
      const d = [0, 1, 2, 3].map(k => { let a = 0, z = 0; for (let j = 0; j < 8; j++) { const e = Math.exp(b[i * 32 + k * 8 + j]); a += e * j; z += e; } return a / z * step; }), x = i % side * step + (step - 1) / 2, y = Math.floor(i / side) * step + (step - 1) / 2;
      boxes.push([x - d[0], y - d[1], x + d[2], y + d[3], p]);
    }
  }
  return boxes.sort((a, b) => b[4] - a[4]).slice(0, 200);
}
export async function open({ wasm, model, finder }) {
  ready ||= (async () => {
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.logLevel = 'error';
    const load = b => ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 }); return [await load(model), await load(finder)];
  })();
  await ready; return true;
}
export const work = m => m.wasm ? open(m) : m.pic ? people(m.pic) : cut(m);
// 16-bit numbers, for browsers that don't have them built in.
const f = new Float32Array(1), u = new Uint32Array(f.buffer);
function toHalf(a) {
  if (typeof Float16Array !== 'undefined') return Float16Array.from(a);
  const o = new Uint16Array(a.length);
  for (let i = 0; i < a.length; i++) { f[0] = a[i]; const b = u[0], e = (b >> 23 & 255) - 112, s = b >> 16 & 0x8000; o[i] = e <= 0 ? s : e > 30 ? s | 0x7c00 : s | e << 10 | b >> 13 & 1023; }
  return o;
}
function fromHalf(a) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { const v = a[i], e = v >> 10 & 31, m = v & 1023; o[i] = (v & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); } return o; }
