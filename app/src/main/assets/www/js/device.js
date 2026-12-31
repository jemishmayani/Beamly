// Talks to the Android shell (see MainActivity.java). In a normal browser it falls back to downloads.
const A = window.BeamlyAndroid;
export const native = !!A;

export async function save(blob, name, type) {
  if (!A) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000); return null;
  }
  if (!A.beginSave(name, type)) throw new Error('storage');
  const STEP = 768 * 1024; // divisible by 3, so the base64 pieces join cleanly
  for (let i = 0; i < blob.size; i += STEP) {
    const b = new Uint8Array(await blob.slice(i, i + STEP).arrayBuffer()); let s = '';
    for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode.apply(null, b.subarray(k, k + 32768));
    if (!A.write(btoa(s))) { A.cancelSave(); throw new Error('storage'); }
  }
  const ref = A.endSave(); if (!ref) throw new Error('storage'); return ref;
}
export const canShare = ref => native ? !!ref : !!navigator.canShare;
export function share(ref, blob) {
  if (native) A.share(ref);
  else { const f = new File([blob], 'Beamly.jpg', { type: blob.type }); if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => {}); }
}
// A photo sent to Beamly from another app's Share menu.
export const waiting = () => !!A?.hasIncoming?.();
export async function incoming() {
  if (!waiting()) return null;
  const r = await fetch('/incoming?' + Date.now()); return r.ok ? r.blob() : null;
}
// The last photo again, read by the phone itself instead of by the page. For HEIC and other kinds the page can't read.
export async function decoded() { if (!A?.canDecode?.()) return null; const r = await fetch('/decoded?' + Date.now()); return r.ok ? r.blob() : null; }
// The last photo's own file, when the page couldn't read what was picked. Some phones and cloud albums hand over a link that the page can't follow.
export async function picked() { if (!A?.canDecode?.()) return null; const r = await fetch('/picked?' + Date.now()); return r.ok ? r.blob() : null; }
// Why the app is starting: 'crash' after running out of memory, 'killed' when Android had closed it in the background, or ''.
export const resumed = () => A?.resumed?.() || '';
// Space taken by the status bar, navigation bar and camera cut-out: top,right,bottom,left.
export const insets = () => A?.insets ? A.insets() : null;
