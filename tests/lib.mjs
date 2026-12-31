// Opens the app in a headless Chrome, with a stand-in for what MainActivity offers the page. Used by app.mjs.
//   npm i --no-save playwright-core && CHROME=/path/to/chrome node tests/app.mjs
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.env.APP || new URL('../app/src', import.meta.url).pathname, TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', webp: 'image/webp', woff2: 'font/woff2', wasm: 'application/wasm' };
// The page's own variables, for looking inside. Added to the end of app.js on its way to the browser, never to the app itself.
const PEEK = `
window.T = { get doc() { return doc; }, get photo() { return photo; }, get shot() { return shot; }, get eng() { return eng; }, set sel(v) { sel = v; }, get undo() { return undo; }, get redo() { return redo; }, ACT, FX, EFFECTS, LIGHTS, ZERO, FILM0, newFx, newLight, shown, step, bake, panel, draw, push, drafts, protect, beam: async (d, W, H) => { const c = await eng.render(d, W, H, () => {}); return c.getContext('2d').getImageData(0, 0, W, H).data; } };
window.PX = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data; window.APART = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return a.length === b.length ? s / a.length * 4 / 3 : 999; };`;
export const web = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), over = web.over[u]; if (over) { r.writeHead(200, { 'content-type': u.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); return r.end(over); }
  if (u === '/favicon.ico') { r.writeHead(204); return r.end(); }
  const f = ['/debug/assets/www', '/main/assets/www'].map(d => ROOT + d + u).find(f => fs.existsSync(f) && fs.statSync(f).isFile()); if (!f) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' }); u === '/js/app.js' ? r.end(fs.readFileSync(f, 'utf8') + PEEK) : fs.createReadStream(f).pipe(r);
}); web.over = {}; await new Promise(r => web.listen(0, r));
const phone = o => { const S = window.phone = { saved: [], cur: null, incoming: false, ...o }; window.BeamlyAndroid = { insets: () => '24,0,24,0', touch() {}, canUpdate: () => true, version: () => '1.0.0-test', checkUpdate() {}, openUpdate: () => true, hasIncoming: () => S.incoming, canDecode: () => true, resumed: () => { const r = S.why || ''; S.why = ''; return r; },
  beginSave: (n, t) => { S.cur = { n, t, b: [] }; return true; }, write: b => { S.cur.b.push(b); return true; }, endSave: () => { S.saved.push(S.cur); return 'content://' + S.saved.length; }, cancelSave() { S.cur = null; }, share() {} }; try { localStorage.setItem('beamly.looked', JSON.stringify(Date.now())); } catch {} };
export const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
export async function app({ context, ...o } = {}) {
  context ||= await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }); const p = await context.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || /INVALID_OPERATION/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(phone, o); await p.goto(`http://localhost:${web.address().port}/index.html`); await p.waitForTimeout(300);
  return { p, errs, context, js: (f, a) => p.evaluate(f, a), press: async s => { await p.evaluate(s => document.querySelector(s).click(), s); await p.waitForTimeout(150); },
    // draw: a function that paints a photo, so the tests need no picture files
    open: async (w, h, draw, type = 'image/png') => { await p.evaluate(async ([w, h, draw, type]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; new Function('x', 'w', 'h', draw)(c.getContext('2d'), w, h); const b = await new Promise(r => c.toBlob(r, type, .95)), t = new DataTransfer(), f = document.getElementById('file'); t.items.add(new File([b], 'a', { type })); f.files = t.files; f.dispatchEvent(new Event('change')); }, [w, h, draw, type]); await p.waitForFunction(() => document.body.dataset.screen === 'edit'); await p.waitForTimeout(300); },
    home: async () => { await p.evaluate(() => document.getElementById('close').click()); await p.waitForFunction(() => document.body.dataset.screen === 'home'); await p.waitForTimeout(700); } };
}
