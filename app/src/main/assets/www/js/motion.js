// Movement. Everything here moves by transform or opacity, which the phone animates smoothly even while the app is busy.
const EASE = 'cubic-bezier(.2,.8,.2,1)', calm = matchMedia('(prefers-reduced-motion:reduce)');
export const play = (el, frames, ms = 260, more = {}) => calm.matches || !el?.animate ? null : el.animate(frames, { duration: ms, easing: EASE, ...more });

// Changes only what is different, so pictures don't blink, lists keep their place and colours can fade.
export function morph(to, html) { const t = document.createElement('template'); t.innerHTML = html; kids(to, t.content); }
function kids(a, b) {
  let x = a.firstChild, y = b.firstChild;
  while (y) {
    const nx = x?.nextSibling, ny = y.nextSibling;
    if (!x) { a.append(y); if (y instanceof HTMLElement) play(y, [{ opacity: 0 }, { opacity: 1 }], 200); } else if (x.nodeName !== y.nodeName) x.replaceWith(y);
    else if (x.nodeType !== 1) { if (x.data !== y.data) x.data = y.data; }
    else {
      for (const { name, value } of [...y.attributes]) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
      for (const { name } of [...x.attributes]) if (!y.hasAttribute(name)) x.removeAttribute(name);
      if (x.nodeName === 'INPUT') x.value = y.getAttribute('value'); kids(x, y);
    }
    x = nx; y = ny;
  }
  while (x) { const n = x.nextSibling; x.remove(); x = n; }
}

// The picture is drawn once in its new place, then glides there from where it was. A move under way carries on from its current spot.
let run = null;
export function glide(el, r, x, y, ms = 320) {
  const m = run ? getComputedStyle(el).transform : 'none', now = m === 'none' ? new DOMMatrix() : new DOMMatrix(m); run?.cancel();
  run = play(el, [{ transform: String(now.multiply(new DOMMatrix([r, 0, 0, r, x, y]))) }, { transform: 'matrix(1,0,0,1,0,0)' }], ms); if (run) run.onfinish = run.oncancel = () => run = null;
}
// Turns, flips and scales around a point.
export function spin(el, [x0, y0], [x1, y1], turn, sx, sy, ms = 380, fade = 1) {
  run?.cancel(); const f = (x, y, a, b, c) => `translate(${x}px,${y}px) rotate(${a}deg) scale(${b},${c}) translate(${-x1}px,${-y1}px)`;
  run = play(el, [{ opacity: fade, transform: f(x0, y0, turn, sx, sy) }, { opacity: 1, transform: f(x1, y1, 0, 1, 1) }], ms); if (run) run.onfinish = run.oncancel = () => run = null;
}
// A panel that rises from the bottom changes height by sliding, not jumping.
export function resheet(d, before) { const by = d.offsetHeight - before; if (by && d.classList.contains('sheet')) play(d, [{ transform: `translateY(${by}px)` }, { transform: 'translateY(0)' }], 300); }

// One highlight for every group of choices. It slides from the old choice to the new one. Call before a change, then call what it returns.
const GROUP = '.seg,.row,.tones,.bands,.chs,.pick', ON = '[aria-pressed=true]';
const put = b => { const m = new DOMMatrix(getComputedStyle(b, '::before').transform); return { x: b.offsetLeft + m.e, y: b.offsetTop + m.f, w: b.offsetWidth * m.a, h: b.offsetHeight * m.d }; };
export function chosen(root) {
  const was = new Map([...root.querySelectorAll(GROUP)].map(g => { const b = g.querySelector(ON); return [g, b && [b, put(b)]]; }));
  return () => { for (const [g, w] of was) { const b = g.isConnected && root.contains(g) && g.querySelector(ON); if (!b || w?.[0] === b || b.classList.contains('o')) continue; const n = put(b), a = w?.[1];
    play(b, a ? [{ transformOrigin: '0 0', transform: `translate(${a.x - n.x}px,${a.y - n.y}px) scale(${a.w / n.w},${a.h / n.h})` }, { transformOrigin: '0 0', transform: 'translate(0,0) scale(1,1)' }] : [{ opacity: 0 }, { opacity: 1 }], 300, { pseudoElement: '::before' }); } };
}
// What was there stays on top and fades away over the new. Anything the two have in common never flickers.
export function away(over, node, from = null) {
  const first = from || node.firstElementChild; if (calm.matches || !first || !node.offsetHeight) { while (from ? from : node.firstChild) { const n = from || node.firstChild; from = from && from.nextSibling; n.remove(); } return; }
  const r = node.getBoundingClientRect(), top = from ? from.getBoundingClientRect().top : r.top, g = node.cloneNode(false), at = [];
  for (const n of node.querySelectorAll('.row,.list,.stack')) if (n.scrollLeft || n.scrollTop) at.push([n, n.scrollLeft, n.scrollTop]);
  Object.assign(g.style, { position: 'absolute', margin: 0, left: r.left + 'px', top: top + 'px', width: r.width + 'px', height: r.bottom - top + 'px' }); g.inert = true; g.setAttribute('aria-hidden', 'true');
  for (let n = from || node.firstChild; n;) { const x = n.nextSibling; g.append(n); n = x; }
  over.prepend(g); for (const [n, x, y] of at) if (g.contains(n)) { n.scrollLeft = x; n.scrollTop = y; }
  const a = play(g, [{ opacity: 1 }, { opacity: 0 }], 220, { easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }); a.onfinish = a.oncancel = () => g.remove();
}
// Rows that move up or down because something above them opened or closed.
export function rows(root) {
  const all = () => { const n = {}; return [...root.querySelectorAll('.ln,.box h4,.box p,.list>.row,.box .row,.wide,.tones')].map(e => { const k = e.className + (e.querySelector('input')?.dataset.v || e.dataset.k || e.textContent); n[k] = (n[k] || 0) + 1; return [k + n[k], e]; }); };
  const was = new Map(all().map(([k, e]) => [k, e.getBoundingClientRect().top])), open = root.querySelector('.finer')?.dataset.of;
  return () => { const f = root.querySelector('.finer'), opened = f && f.dataset.of !== open;
    if (opened) play(f, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], 280);
    for (const [k, e] of all()) { const y = was.get(k), d = y - e.getBoundingClientRect().top; if (y === undefined) { if (!e.closest('.finer')) play(e, [{ opacity: 0 }, { opacity: 1 }], 240); } else if (Math.abs(d) > 1 && !(opened && f.contains(e))) play(e, [{ transform: `translateY(${d}px)` }, { transform: 'translateY(0)' }], 280); } };
}
