// What frames and films are called: Beamly's own plain names, or the real ones where this version has them and the person wants them.
import { BRANDS } from './brands.js';
const KEY = 'beamly.brands'; let on = !!BRANDS; try { if (localStorage.getItem(KEY) === 'false') on = false; } catch { /* the plain default is fine */ }
export const names = {
  can: !!BRANDS, get on() { return on; }, set on(v) { on = v && !!BRANDS; try { localStorage.setItem(KEY, String(on)); } catch { /* kept until the app closes */ } },
  frame: (id, d) => (on && BRANDS.frames[id]?.[0]) || d.n, film: (id, d) => (on && BRANDS.frames[id]?.[1]) || d.film || 'BEAMLY 400', group: (id, n) => (on && BRANDS.groups[id]) || n, get films() { return on ? BRANDS.films : []; },
};
export const words = (f, d) => f.frText || names.film(f.frame, d);
export const isMono = t => /PAN|ORTHO|TX|T-MAX|HP5|FP4|DELTA|DOUBLE-X|5222|7222|ACROS|MONO/i.test(t);
