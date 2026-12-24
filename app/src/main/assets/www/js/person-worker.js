import { work } from './person-core.js';
postMessage({ up: true });
onmessage = async e => { try { postMessage({ id: e.data.id, r: await work(e.data) }); } catch (x) { postMessage({ id: e.data.id, error: String(x?.message || x) }); } };
