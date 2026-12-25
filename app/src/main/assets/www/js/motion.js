// Movement. Everything here moves by transform or opacity, which the phone animates smoothly even while the app is busy.
const EASE = 'cubic-bezier(.2,.8,.2,1)', calm = matchMedia('(prefers-reduced-motion:reduce)');
export const play = (el, frames, ms = 260, more = {}) => calm.matches || !el?.animate ? null : el.animate(frames, { duration: ms, easing: EASE, ...more });

// Changes only what is different, so pictures don't blink, lists keep their place and colours can fade.
export function morph(to, html) { const t = document.createElement('template'); t.innerHTML = html; kids(to, t.content); }
function kids(a, b) {
  let x = a.firstChild, y = b.firstChild;
  while (y) {
    const nx = x?.nextSibling, ny = y.nextSibling;
    if (!x) a.append(y); else if (x.nodeName !== y.nodeName) x.replaceWith(y);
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
