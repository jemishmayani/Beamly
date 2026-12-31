// Recent edits, kept inside the app with the browser's own database. Nothing leaves the phone.
export const KEEP = 13; let open_;
const db = () => open_ ||= new Promise((ok, no) => { const r = indexedDB.open('beamly', 1); r.onupgradeneeded = () => r.result.createObjectStore('edits', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => { open_ = null; no(r.error); }; });
const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('edits', mode), r = f(t.objectStore('edits')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };

export const list = async () => (await run('readonly', s => s.getAll())).sort((a, b) => b.at - a.at);
export const remove = id => run('readwrite', s => s.delete(id));
export async function save(e) { await run('readwrite', s => s.put(e)); for (const old of (await list()).slice(KEEP)) await remove(old.id); }

// A photo that came from a file keeps that file, so it never loses quality by being kept, however often it is opened again.
export const from = (key, blob) => { files.set(key, { v: key.v, p: Promise.resolve(blob) }); };
// Pictures are turned into files once and remembered, so saving again is quick.
const files = new WeakMap();
export function file(key, canvas, type, quality) {
  let f = files.get(key); if (!f || f.v !== key.v) { f = { v: key.v, p: new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('memory')), type, quality)) }; files.set(key, f); }
  return f.p;
}
