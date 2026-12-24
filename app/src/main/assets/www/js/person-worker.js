import { find } from './person-core.js';
postMessage({ up: true });
onmessage = async e => { try { const r = await find(e.data); postMessage({ id: e.data.id, r }, [r.a.buffer]); } catch (x) { postMessage({ id: e.data.id, error: String(x?.message || x) }); } };
