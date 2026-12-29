// Uses the real app on a virtual phone, and prints small pictures of the home screen into the log.
import { execFileSync as x, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const adb = (...a) => x('adb', a, { maxBuffer: 1e8 }), sh = (...a) => adb('shell', ...a).toString().trim(), nap = ms => new Promise(r => setTimeout(r, ms));
const APP = 'io.github.jemishmayani.beamly'; let ID, ws, n = 0, bad = 0; const wait = new Map(), errs = [];
const ok = (t, c, more = '') => { console.log((c ? 'PASS ' : 'FAIL ') + t + (more !== '' ? '  [' + more + ']' : '')); if (!c) bad++; };
async function join() {
  for (let i = 0; i < 60; i++) { try {
    const pid = sh('pidof', ID); adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid.split(' ')[0]);
    const t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(t => t.type === 'page'); ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); break;
  } catch { await nap(1000); } }
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(d.params.args.map(a => a.description || a.value).join(' ')); };
  ws.onclose = () => { for (const r of wait.values()) r({ result: { exceptionDetails: { exception: { description: 'the app went away' } } } }); wait.clear(); };
  await send('Runtime.enable');
}
const gone = () => ({ result: { exceptionDetails: { exception: { description: 'the app went away' } } } });
const send = (method, params = {}) => new Promise(r => { if (ws.readyState !== 1) return r(gone()); const id = ++n; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async e => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 90) + ' :: ' + r.result.exceptionDetails.exception?.description); return r.result.result.value; };
const until = async (e, t = 30000) => { for (const s = Date.now(); Date.now() - s < t; await nap(200)) if (await js('return !!(' + e + ')')) return true; console.log('waited in vain: ' + e); return false; };
function shot(name) {
  writeFileSync('/tmp/s.png', adb('exec-out', 'screencap', '-p'));
  const b = spawnSync('python3', ['-c', "from PIL import Image;import base64,io;i=Image.open('/tmp/s.png').convert('RGB');k=576/min(i.size);i=i.resize((round(i.width*k),round(i.height*k)),1);b=io.BytesIO();i.save(b,'WEBP',quality=74);print(base64.b64encode(b.getvalue()).decode())"]).stdout.toString().trim();
  const p = b.match(/.{1,6000}/g) || []; p.forEach((s, i) => console.log(`PICTURE ${name} ${i + 1}/${p.length} ${s}`));
}
const tap = async sel => { const b = await js(`const q=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(),d=devicePixelRatio;return [(q.x+q.width/2)*d,(q.y+Math.min(q.height,300)/2)*d]`); sh('input', 'tap', ...b.map(v => String(Math.round(v)))); };
const full = async name => { await nap(600); shot(name); };
const state = () => js(`const g=document.getElementById('grid'),o=document.getElementById('open').getBoundingClientRect(),s=document.getElementById('scroll'),p=[...g.querySelectorAll('.past')].map(e=>{const r=e.getBoundingClientRect(),i=e.querySelector('img');return{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),nat:i&&(i.naturalHeight/i.naturalWidth).toFixed(3),got:(r.height/r.width).toFixed(3),px:i&&i.naturalWidth}});return {W:innerWidth,H:innerHeight,dpr:devicePixelRatio,edits:document.body.dataset.edits,cols:g.children.length,p,button:Math.round(o.y),over:s.scrollHeight-s.clientHeight,wide:s.scrollWidth-s.clientWidth}`);
async function edit(photo, how) {
  const t0 = Date.now();
  const d = readFileSync(`trial/ph/${photo}.jpg`).toString('base64');
  await js(`const b=Uint8Array.from(atob(${JSON.stringify(d)}),c=>c.charCodeAt(0)),t=new DataTransfer();t.items.add(new File([b],'a.jpg',{type:'image/jpeg'}));const f=document.getElementById('file');f.files=t.files;f.dispatchEvent(new Event('change'))`);
  await until(`document.body.dataset.screen==='edit'`); await nap(900);
  for (const s of how) { if (!await until(`document.querySelector(${JSON.stringify(s)})`, 15000)) { console.log(await js(`return document.getElementById('bar').innerText.slice(0,300)`)); throw new Error('no ' + s); } await js(`document.querySelector(${JSON.stringify(s)}).click()`); await nap(700); }
  const s = Date.now(); for (let i = 0; i < 4 && await js(`return document.body.dataset.screen`) === 'edit'; i++) { sh('input', 'keyevent', '4'); await until(`document.body.dataset.screen==='home'`, 5000); } console.log('back home, ms:', Date.now() - s, 'whole edit, ms:', Date.now() - t0); await nap(1500);
}
const look = v => ['[data-tab=looks]', `[data-a=look][data-v="${v}"]`], frame = v => ['[data-tab=film]', '[data-a=tool][data-v=frame]', `[data-a=frame][data-v="${v}"]`];
const check = async (name, count) => { const s = await state(); console.log(name, JSON.stringify(s)); ok(name + ': number of edits', s.p.length === count, s.p.length); ok(name + ': every edit shows whole', s.p.every(p => Math.abs(p.nat - p.got) < .02 * p.nat)); ok(name + ': nothing wider than the screen', s.wide <= 0 && s.p.every(p => p.x >= 0 && p.x + p.w <= s.W)); return s; };

if (process.env.SOAK) {
  adb('install', '-r', 'app/build/outputs/apk/debug/app-debug.apk'); ID = sh('pm', 'list', 'packages', APP).split('\n')[0].replace('package:', '').trim(); sh('settings', 'put', 'global', 'hide_error_dialogs', '1'); sh('wm', 'size', '768x1717'); sh('wm', 'density', '292'); await nap(3000);
  sh('monkey', '-p', ID, '-c', 'android.intent.category.LAUNCHER', '1'); await nap(6000); await join(); let i = 0;
  try { for (; i < 14; i++) { await edit(['dunes', 'forest0', 'sea', 'lake0', 'still', 'city'][i % 6], look(['Golden', 'Faded', 'Dusk', 'Vivid'][i % 4])); console.log('soak edit', i + 1); } ok('soak: 14 edits', !errs.length, errs.slice(0, 3).join('|')); }
  catch (e) { ok('soak stopped at edit ' + (i + 1), false, e.message); console.log('app process now:', spawnSync('adb', ['shell', 'pidof', ID]).stdout.toString()); const l = adb('logcat', '-d', '-t', '6000').toString().split('\n').filter(l => /beamly|chromium|WebView|lowmemory|lmkd|Fatal|DEBUG  |cr_|died/i.test(l)); console.log(l.slice(-70).map(l => 'LOG ' + l.slice(0, 260)).join('\n')); }
  process.exit(bad ? 1 : 0);
}
try {
  adb('install', '-r', 'app/build/outputs/apk/debug/app-debug.apk'); ID = sh('pm', 'list', 'packages', APP).split('\n')[0].replace('package:', '').trim() || APP; console.log('app', ID);
  sh('settings', 'put', 'global', 'hide_error_dialogs', '1'); sh('wm', 'size', '768x1717'); sh('wm', 'density', '292'); sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); await nap(3000);
  const start = () => sh('monkey', '-p', ID, '-c', 'android.intent.category.LAUNCHER', '1'); start(); await nap(6000); await join(); console.log(sh('dumpsys', 'package', 'com.google.android.webview').match(/versionName=.*/)?.[0]);
  await js(`localStorage.setItem('beamly.looked', JSON.stringify(Date.now()))`);
  await nap(1000); let s = await state(); ok('first time: message shows', s.edits === 'none' && await js(`return document.getElementById('none').offsetHeight>0&&document.getElementById('hello').offsetHeight===0`)); await full('0-first');
  const hinted = js(`return new Promise(r=>{const n=document.getElementById('note'),o=new MutationObserver(()=>{if(/Hold an edit/.test(n.textContent)&&n.classList.contains('on')){o.disconnect();r(document.body.dataset.screen)}});o.observe(n,{attributes:true,childList:true});setTimeout(()=>r(''),400000)})`);
  await edit('dunes', look('Golden')); s = await check('one wide', 1); const p = s.p[0]; ok('one wide: in the middle', Math.abs((p.y - 183) - (s.H - 24 - 104 - p.y - p.h)) < 40, p.y); await full('w1-one-wide');
  ok('tip about holding shows on the home screen', await hinted === 'home');
  await edit('forest0', look('Faded')); await edit('sea', look('Dusk')); await edit('lake0', look('Vivid')); await edit('still', look('Mono')); await check('five', 5);
  const at = await js(`const s=document.getElementById('scroll');s.scrollTop=300;return s.scrollTop`); await tap('.past:last-child button'); await until(`document.body.dataset.screen==='edit'`, 8000); await nap(1200); sh('input', 'keyevent', '4'); await until(`document.body.dataset.screen==='home'`); await nap(800);
  ok('only looking keeps the place in the gallery', at > 20 && Math.abs(at - await js(`return document.getElementById('scroll').scrollTop`)) < 3, at); ok('the tip stays quiet after two times', await js(`return JSON.parse(localStorage.getItem('beamly.hint.hold'))===2&&!document.getElementById('note').classList.contains('on')`));
  ok('no errors in the app', !errs.length, errs.slice(0, 5).join(' | '));
} catch (e) { console.log('FAIL stopped: ' + e.stack); bad++; try { console.log('app process now:', spawnSync('adb', ['shell', 'pidof', ID]).stdout.toString()); const l = adb('logcat', '-d', '-t', '6000').toString().split('\n').filter(l => /beamly|chromium|WebView|lowmemory|lmkd|am_kill|am_crash|Fatal|FATAL|DEBUG  |cr_|tombstone|died/i.test(l)); console.log(l.slice(-70).map(l => 'LOG ' + l.slice(0, 260)).join('\n')); } catch {} try { shot('x-stopped'); } catch {} console.log(errs.slice(0, 5).join(' | ')); }
console.log(bad ? `RESULT ${bad} failed` : 'RESULT all passed'); process.exit(bad ? 1 : 0);
