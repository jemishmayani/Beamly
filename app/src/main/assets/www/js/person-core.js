// Runs the MODNet portrait model on the phone itself. Used by person-worker.js, or directly if workers aren't available.
import * as ort from '../person/ort.js';
let ready;
export async function cut({ wasm, model, data, w, h }) {
  ready ||= (async () => {
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.logLevel = 'error';
    return ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  })();
  const s = await ready, half = s.inputMetadata?.[0]?.type === 'float16', x = new ort.Tensor(half ? 'float16' : 'float32', half ? toHalf(data) : data, [1, 3, h, w]);
  const out = (await s.run({ [s.inputNames[0]]: x }))[s.outputNames[0]];
  return out.type === 'float16' && !(typeof Float16Array !== 'undefined' && out.data instanceof Float16Array) ? fromHalf(out.data) : Float32Array.from(out.data);
}
// 16-bit numbers, for browsers that don't have them built in.
const f = new Float32Array(1), u = new Uint32Array(f.buffer);
function toHalf(a) {
  if (typeof Float16Array !== 'undefined') return Float16Array.from(a);
  const o = new Uint16Array(a.length);
  for (let i = 0; i < a.length; i++) { f[0] = a[i]; const b = u[0], e = (b >> 23 & 255) - 112, s = b >> 16 & 0x8000; o[i] = e <= 0 ? s : e > 30 ? s | 0x7c00 : s | e << 10 | b >> 13 & 1023; }
  return o;
}
function fromHalf(a) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { const v = a[i], e = v >> 10 & 31, m = v & 1023; o[i] = (v & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); } return o; }
