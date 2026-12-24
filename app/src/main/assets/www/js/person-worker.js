import { cut } from './person-core.js';
postMessage({ up: true });
onmessage = async e => { try { const a = await cut(e.data); postMessage({ id: e.data.id, a }, [a.buffer]); } catch (x) { postMessage({ id: e.data.id, error: String(x?.message || x) }); } };
