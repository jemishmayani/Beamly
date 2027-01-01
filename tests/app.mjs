// Every fault that was found once gets a test here, so it can't come back unnoticed. See lib.mjs for how to run it.
import { app, browser, web } from './lib.mjs';
let bad = 0; const ok = (name, good, more) => { console.log((good ? 'PASS ' : 'FAIL ') + name + (more === undefined ? '' : '  [' + JSON.stringify(more) + ']')); if (!good) bad++; };
// Photos, painted: stripes and squares with sharp edges, a bright sky with a sun, a plain dark one.
const PLAN = 'const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,"#234");g.addColorStop(1,"#c96");x.fillStyle=g;x.fillRect(0,0,w,h);for(let i=0;i<400;i++){x.fillStyle=`hsl(${i*47%360} 60% ${20+i*13%60}%)`;x.fillRect(i*577%w,i*331%h,3+i*29%40,3+i*53%40)}';
const SKY = 'const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,"#c9954f");g.addColorStop(.55,"#f0dba0");x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle="#fbf3d8";x.beginPath();x.arc(w*.65,h*.3,h*.04,0,7);x.fill();x.fillStyle="#a2521f";x.fillRect(0,h*.6,w,h*.4)';
const DARK = 'x.fillStyle="#101820";x.fillRect(0,0,w,h)';
const wanted = process.argv[2], test = async (name, f) => { if (wanted && !name.includes(wanted)) return; try { await f(); } catch (e) { ok(name + ' (stopped)', false, e.message.slice(0, 300)); } };

await test('a save', async () => {
  const a = await app(), { p, js } = a; await a.open(2400, 1800, PLAN);
  await js(() => { for (const f of ['rain-steady', 'fog-rolling', 'snow-heavy', 'smoke-white']) { T.sel = null; T.ACT.pick(f); } T.doc.adj.noise = 1; T.panel(); localStorage.setItem('beamly.export', JSON.stringify({ size: 'full', type: 'png', q: 92 })); }); await p.waitForTimeout(1200);
  await js(async () => { window.want = await T.beam(T.shown(T.doc), 2400, 1800); const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1200, 900); window.other = await new Promise(r => c.toBlob(r, 'image/png')); const f = window.fetch; window.fetch = (u, o) => String(u).startsWith('/incoming') ? Promise.resolve(new Response(other)) : f(u, o); });
  await js(() => { const t = window.setTimeout; window.setTimeout = (f, ms, ...r) => t(f, ms || 400, ...r); }); // a slow phone
  await a.press('#save'); await a.press('#dlg [data-v=go]'); await js(() => { phone.incoming = true; const f = window.fetch; window.fetch = (u, o) => { if (String(u).startsWith('/incoming')) phone.incoming = false; return f(u, o); }; beamlyIncoming(); });
  await p.waitForFunction(() => phone.saved.length, null, { timeout: 90000 }); const d = await js(async () => { const b = new Blob(phone.saved[0].b.map(s => Uint8Array.from(atob(s), c => c.charCodeAt(0)))), i = await createImageBitmap(b), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return APART(PX(c), want); });
  ok('a save keeps its own photo when another is shared in', d < .5, d); await p.waitForFunction(() => T.photo?.width === 1200, null, { timeout: 15000 }); ok('the photo that was shared in opens afterwards', true); ok('no errors', !a.errs.length, a.errs);
});

await test('graphics taken away', async () => {
  const a = await app(), { p, js } = a; await a.open(1200, 900, PLAN); await js(() => { T.push(); T.doc.film.frame = 'f35'; T.panel(); T.draw(); }); await p.waitForTimeout(900);
  const d = await js(async () => { const see = () => T.beam(T.shown(T.doc), 900, 750), one = await see(), x = T.eng.gl.getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(r => setTimeout(r, 300)); x.restoreContext(); await new Promise(r => setTimeout(r, 1200)); return APART(one, await see()); }); ok('a film frame is the same after the phone takes the graphics away', d < .1, d); ok('no errors', !a.errs.length, a.errs);
});

await test('crop', async () => {
  const a = await app(), { p, js } = a; await a.open(1300, 900, PLAN);
  ok('a crop cuts and never softens', await js(() => { const P = T.photo; T.bake(false, false, { x: .12345, y: .2221, w: .6011, h: .5533 }); const N = T.photo; return APART(PX(N), P.getContext('2d').getImageData(Math.round(P.width * .12345), Math.round(P.height * .2221), N.width, N.height).data); }) === 0);
  // every order of turns, flips and cuts against doing them one by one on the pixels
  ok('turns, flips and cuts in any order match', await js(() => { let S = 7; const r = () => (S = S * 16807 % 2147483647) / 2147483647, ops = [], cut = (c, x, y, w, h, how) => { const o = document.createElement('canvas'), t = how === 'turn'; o.width = t ? h : w; o.height = t ? w : h; const g = o.getContext('2d'); if (t) { g.translate(h, 0); g.rotate(Math.PI / 2); } if (how === 'h') { g.translate(w, 0); g.scale(-1, 1); } if (how === 'v') { g.translate(0, h); g.scale(1, -1); } g.drawImage(c, -x, -y); return o; }; let c = T.photo, worst = 0;
    for (let i = 0; i < 24; i++) { const k = Math.floor(r() * 4), W = c.width, H = c.height; if (k === 3 && W > 200 && H > 200) { const x = Math.floor(r() * 40), y = Math.floor(r() * 40), w = W - x - Math.floor(r() * 40), h = H - y - Math.floor(r() * 40); c = cut(c, x, y, w, h); T.bake(false, false, { x: x / W, y: y / H, w: w / W, h: h / H }); } else { const how = ['turn', 'h', 'v'][k % 3]; c = cut(c, 0, 0, W, H, how); T.bake(how === 'turn', how === 'turn' ? false : how); } worst = Math.max(worst, APART(PX(c), PX(T.photo))); } return worst; }) === 0);
  ok('Undo keeps one photo, not one for every turn', await js(() => new Set(T.undo.map(s => s.shot.base)).size === 1 && T.undo.length > 20));
  ok('undoing them all gives the first photo back', await js(() => { while (T.undo.length) T.step(T.undo, T.redo); return T.photo.width === 1300 && T.photo === T.shot.base; }));
  await js(() => { for (let i = 0; i < 45; i++) { T.push(); T.doc.adj.exposure = i / 100; } T.panel(); }); await a.press('#cropper'); await a.press('[data-a=turn]'); await a.press('[data-a=cancel]'); ok('Cancel undoes a turn, also after 40 changes', await js(() => T.photo.width) === 1300);
  await js(() => T.step(T.undo, T.redo)); await a.press('#cropper'); await a.press('[data-a=cancel]'); ok('looking at Crop keeps Redo', await js(() => T.redo.length) === 1);
  ok('no errors', !a.errs.length, a.errs);
});

await test('photos', async () => {
  const a = await app(), { p, js } = a; await a.open(600, 400, 'x.fillStyle="#3c78e6";x.globalAlpha=.5;x.fillRect(0,0,300,400)'); const c = await js(() => [...PX(T.photo).slice((200 * 600 + 100) * 4, (200 * 600 + 100) * 4 + 3), ...PX(T.photo).slice((200 * 600 + 500) * 4, (200 * 600 + 500) * 4 + 3)]); ok('see-through parts become white, half see-through ones pale', Math.abs(c[0] - 157) < 4 && Math.abs(c[2] - 242) < 4 && c[3] === 255, c); await a.home();
  await a.open(6000, 1200, PLAN, 'image/jpeg'); ok('a panorama keeps its size', await js(() => T.photo.width) === 6000); await a.home(); await a.open(5200, 3900, DARK, 'image/jpeg'); ok('an ordinary large photo is still 4096 wide', await js(() => T.photo.width) === 4096); await a.home();
  await js(async () => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const b = await new Promise(r => c.toBlob(r, 'image/jpeg')), f = window.fetch; window.fetch = (u, o) => String(u).startsWith('/decoded') ? Promise.resolve(new Response(b)) : f(u, o); const t = new DataTransfer(), i = document.getElementById('file'); t.items.add(new File([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99])], 'a.heic', { type: 'image/heic' })); i.files = t.files; i.dispatchEvent(new Event('change')); }); await p.waitForFunction(() => document.body.dataset.screen === 'edit', null, { timeout: 8000 }); ok('HEIC is read by the phone', await js(() => T.photo.width) === 640);
  await a.home(); await js(async () => { const c = document.createElement('canvas'); c.width = 660; c.height = 480; const b = await new Promise(r => c.toBlob(r, 'image/jpeg')), f = window.fetch, B = Blob.prototype, real = B.arrayBuffer; window.fetch = (u, o) => String(u).startsWith('/picked') ? Promise.resolve(new Response(b)) : f(u, o); B.arrayBuffer = function () { B.arrayBuffer = real; return Promise.reject(new DOMException('could not be read', 'NotReadableError')); }; const t = new DataTransfer(), i = document.getElementById('file'); t.items.add(new File([new Uint8Array(9)], 'b.jpg', { type: 'image/jpeg' })); i.files = t.files; i.dispatchEvent(new Event('change')); }); ok('a photo whose link the page can’t follow opens too', await p.waitForFunction(() => document.body.dataset.screen === 'edit' && T.photo.width === 660, null, { timeout: 8000 }).then(() => true, () => false));
});

await test('kept edits', async () => {
  const a = await app(), { p, js } = a; await a.open(1000, 700, PLAN, 'image/jpeg'); await js(() => { window.first = PX(T.photo); });
  await js(() => { T.ACT.pick('rain-monsoon'); const y = T.doc.layers[0], m = () => { const c = document.createElement('canvas'); c.width = 1000; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 700); x.fillStyle = '#000'; return [c, x]; }; const [e, x] = m(); x.fillRect(0, 0, 200, 700); y.mask = { c: e, v: 0 }; const [q, z] = m(); z.fillRect(600, 0, 200, 700); T.protect(y, q); });
  for (let i = 1; i < 4; i++) { await js(i => { T.push(); T.doc.adj.exposure = i / 100; }, i); await a.home(); await p.evaluate(() => document.querySelector('.past button').click()); await p.waitForFunction(() => document.body.dataset.screen === 'edit'); await p.waitForTimeout(300); }
  ok('a photo loses nothing by being opened again', await js(() => APART(first, PX(T.photo))) === 0);
  ok('what was erased before Behind person comes back with In front', await js(() => { T.sel = T.doc.layers[0].id; T.ACT.person(''); const m = T.doc.layers[0].mask, d = m && PX(m.c), at = x => d[(350 * m.c.width + x) * 4]; return !!m && at(100) < 9 && at(700) > 246; }));
  await js(() => T.bake(false, false, { x: .1, y: .1, w: .5, h: .5 })); await a.home(); await p.evaluate(() => document.querySelector('.past button').click()); await p.waitForFunction(() => document.body.dataset.screen === 'edit'); ok('a cropped edit comes back cropped', await js(() => [T.photo.width, T.photo.height].join()) === '500,350');
  await js(() => { T.push(); T.doc.adj.contrast = .4; }); await a.home(); await p.evaluate(() => document.querySelector('.past button').click()); await p.waitForFunction(() => document.body.dataset.screen === 'edit'); await p.waitForTimeout(300);
  for (const why of ['killed', 'crash']) { const b = await app({ context: a.context, why }); await b.p.waitForFunction(() => document.body.dataset.screen === 'edit', null, { timeout: 8000 }); ok(`the edit is back after Android closed the app (${why})`, await b.js(() => T.doc.adj.contrast) === .4); if (why === 'crash') { const c = await app({ context: a.context, why }); await c.p.waitForTimeout(2500); ok('an edit that fails twice in a row is left alone', await c.js(() => document.body.dataset.screen) === 'home'); await c.p.close(); } await b.p.close(); }
  const n = await app({ context: a.context }); await n.p.waitForTimeout(1500); ok('an ordinary start shows the home screen', await n.js(() => document.body.dataset.screen) === 'home'); ok('no errors', !a.errs.length, a.errs);
});

await test('one edit after another', async () => {
  const a = await app(), { p, js } = a; await a.open(900, 1200, SKY); await a.press('[data-tab=film]'); await a.press('[data-a=tool][data-v=frame]'); await p.waitForTimeout(1500);
  const r = await js(async () => {
    const { FRAMES } = await import('./js/frames.js'), draw = f => T.beam({ ...T.doc, film: { ...T.doc.film, ...f } }, 120, 160), marks = { dust: .5, scratch: .5 }, bad = [];
    const plain = await draw({}); window.want = null; // the first one that is drawn with damage and no frame, before any strip of film
    for (const f of ['slide', ...Object.keys(FRAMES)]) { await draw({ ...marks, frame: f }); const none = await draw(marks); want ||= none; const d = APART(none, want); if (d > .3) bad.push(f + ' ' + d.toFixed(0)); }
    return { bad, near: APART(want, plain) };
  });
  ok('taking a frame off leaves only the photo and its damage', !r.bad.length && r.near < 25, [r.near, ...r.bad].slice(0, 9));
  await js(() => { T.doc.film.dust = .5; T.panel(); T.draw(); }); await a.press('[data-a=page][data-v=giant]'); await a.press('[data-a=frame][data-v=dome]'); await p.waitForTimeout(2500); await a.press('[data-a=frame][data-v=""]'); await p.waitForTimeout(2500);
  const white = await js(() => { const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.drawImage(document.getElementById('gl'), 0, 0, 40, 40); const d = PX(c); let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2] > 750; return n / 1600; }); ok('and the screen shows it', white < .2, white); ok('no errors', !a.errs.length, a.errs);
});

await test('the home screen', async () => {
  const a = await app(), { p, js } = a, see = () => js(() => [...document.querySelectorAll('.past')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.width, r.height, r.top].map(Math.round); }));
  for (const [n, [w, h]] of [[900, 600], [600, 900], [400, 3000], [3000, 400]].entries()) {
    await a.open(w, h, SKY); await js(() => { T.push(); T.doc.adj.exposure = .2; }); await a.home(); const l = await see(), half = (412 - 32 - 8) / 2;
    ok(`${n + 1} edit${n ? 's' : ''} at half the width`, l.length === n + 1 && l.every(r => Math.abs(r[1] - half) < 2), l); if (n) ok('in two columns', new Set(l.map(r => r[0])).size === 2, l);
  }
  const l = await see(); ok('none is too thin to tap or longer than the screen', l.every(r => r[2] >= 48 && r[2] < 600), l); await js(() => document.querySelectorAll('.past button:first-child')[1].click()); ok('an edit opens', await p.waitForFunction(() => document.body.dataset.screen === 'edit', null, { timeout: 8000 }).then(() => true, () => false)); ok('no errors', !a.errs.length, a.errs);
});

await test('light', async () => {
  const a = await app(), { js } = a; await a.open(1200, 800, SKY); const burnt = l => js(async l => { const y = T.FX[l] ? T.newFx(l) : T.newLight(l), d = await T.beam({ adj: T.ZERO, film: T.FILM0, layers: [y] }, 600, 400); let n = 0, sum = 0; for (let i = 0; i < d.length; i += 4) { if (Math.min(d[i], d[i + 1], d[i + 2]) > 225) n++; sum += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); } return [Math.round(n / d.length * 400), Math.round(sum / d.length * 4)]; }, l);
  for (const [l, most] of [['Sun rays', 3], ['Moonlight', 3], ['fog-valley', 5], ['fog-rolling', 5], ['smoke-white', 5], ['light_leaks-peach', 12]]) { const b = await burnt(l); ok(`${l}: a bright sky doesn't burn out to white`, b[0] <= most, b); }
  const turned = await js(async () => { const out = {}; for (const n of ['Spotlight', 'Neon stage', 'Soft glow', 'Sun rays']) { T.doc.layers = [T.newLight(n)]; const w = T.photo.width, h = T.photo.height, one = await T.beam(T.shown(T.doc), w, h); T.bake(true, false); const two = await T.beam(T.shown(T.doc), h, w); let s = 0; for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) for (let k = 0; k < 3; k++) s += Math.abs(one[(y * w + x) * 4 + k] - two[(x * h + h - 1 - y) * 4 + k]); out[n] = +(s / (w * h / 16 * 3)).toFixed(1); T.step(T.undo, T.redo); } return out; }); ok('a light looks the same when the photo is turned', Object.values(turned).every(v => v < 7), turned);
});

await test('lettering', async () => {
  const a = await app(), w = await a.js(async () => { await document.fonts.load('600 20px "Barlow Condensed"'); const { print } = await import('/js/edge.js'), { FRAMES } = await import('/js/frames.js'), d = FRAMES.spy, c = print(d, { ...T.FILM0, frame: 'spy', frText: 'WWWW WWWW WWWW' }), k = c.width / d.outer[0], p = PX(c), y0 = Math.round((d.open[1] + d.open[3]) * k); let l = 1e9, r = 0; for (let y = y0; y < c.height; y++) for (let x = Math.round((d.open[0] + d.open[2] * .3) * k); x < c.width; x++) if (p[(y * c.width + x) * 4] > 128) { l = Math.min(l, x); r = Math.max(r, x); } return (r - l) / k; }); ok('words on a tiny film are spread out, not on one spot', w > 2, w);
});

await test('every effect', async () => {
  const a = await app(), { js } = a; await a.open(900, 700, PLAN); const n = await js(() => T.EFFECTS.length), weak = []; for (let i = 0; i < n; i++) { const r = await js(async i => { const e = T.EFFECTS[i], d = { adj: T.ZERO, film: T.FILM0, layers: [T.newFx(e.id)] }, x = await T.beam(d, 180, 140), y = window.none ||= await T.beam({ ...d, layers: [] }, 180, 140); T.eng.trim(new Set(), 0); return [e.id, APART(x, y)]; }, i); if (r[1] < .5) weak.push(r); } ok(`all ${n} effects load and show`, !weak.length, weak); ok('no errors', !a.errs.length, a.errs);
});

await test('a very old phone', async () => { web.over['/js/app.js'] = 'let let = 1;'; const a = await app(); ok('says what to update', /WebView/.test(await a.js(() => document.getElementById('none').textContent))); delete web.over['/js/app.js']; });

await browser.close(); web.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
