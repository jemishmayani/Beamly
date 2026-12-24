// Looks for a newer release on GitHub. Only the version from GitHub can do this; the Play Store one never goes online.
const A = window.BeamlyAndroid, FILES = 'https://github.com/jemishmayani/Beamly/releases/download/';
export const can = !!A?.canUpdate?.(), version = (A?.version?.() || '').replace(/[^\d.].*$/, '');
const parts = v => v.split('.').map(Number);
export const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

let asking = null;
// Gives { version, notes, url } for the newest release. Fails when GitHub can't be reached.
export const latest = () => asking ||= new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('slow')), 25000);
  window.beamlyUpdate = b => {
    clearTimeout(t);
    try {
      const r = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0)))), v = String(r.tag_name).replace(/^v/, ''), f = r.assets.find(f => f.name.endsWith('.apk') && f.browser_download_url.startsWith(FILES));
      if (!/^\d+(\.\d+){1,2}$/.test(v) || !f) throw new Error('odd answer');
      ok({ version: v, url: f.browser_download_url, notes: String(r.body || '').split('\n').map(l => l.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean).slice(0, 8) });
    } catch (x) { no(x); }
  };
  A.checkUpdate();
}).finally(() => asking = null);
export const get = url => A.openUpdate(url);
