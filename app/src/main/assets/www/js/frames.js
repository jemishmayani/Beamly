// Frames the finished picture can sit in. Sizes are in millimetres, or in hundredths of the short side for borders that follow the photo.
// The frame lies around the photo, and only the part that shows through the opening is cut. Film runs along x and is turned to suit the photo.
// kind: 1 film, 2 paper, 3 darkroom line, 4 brushed, 5 torn edge, 6 mat, 7 slide mount, 9 plain, 10 peel apart
// holes: [sides, step, along, across, distance from the edge, shift]
const H35 = [2, 4.75, 1.98, 2.79, 3.41, 0], around = (a, b, more = 0) => { const w = a >= 1 ? 100 * a : 100, h = a >= 1 ? 100 : 100 / a; return { outer: [w + 2 * b, h + 2 * b + more], open: [b, b, w, h] }; };
export const FRAMES = {
  f35: { n: '35 mm', g: 'film', kind: 1, outer: [42, 35], open: [3, 5.5, 36, 24], holes: H35, gap: 2, marks: 1 },
  wide35: { n: 'Panorama', g: 'film', kind: 1, outer: [71, 35], open: [3, 5.5, 65, 24], holes: H35, gap: 2, marks: 1 },
  half35: { n: 'Half frame', g: 'film', kind: 1, outer: [23, 35], open: [2.5, 5.5, 18, 24], holes: H35, gap: 1, marks: 1 },
  cine35: { n: 'Cinema 35', g: 'film', kind: 1, outer: [19.4, 35], open: [1.7, 6.5, 16, 22], holes: [2, 4.75, 1.98, 2.79, 3.41, 2.375], gap: 3 },
  f16: { n: '16 mm', g: 'film', kind: 1, outer: [9.8, 16], open: [1.15, 3.1, 7.49, 10.26], holes: [1, 7.62, 1.27, 1.83, 1.6, 3.81], gap: .13 },
  super16: { n: 'Super 16', g: 'film', kind: 1, outer: [9.8, 16], open: [1.2, 3, 7.4, 12.5], holes: [1, 7.62, 1.27, 1.83, 1.55, 3.81], gap: .2 },
  super8: { n: 'Super 8', g: 'film', kind: 1, outer: [5.4, 8], open: [.7, 1.75, 4.01, 5.79], holes: [1, 4.23, 1.14, .91, .97, 0], gap: .22 },
  std8: { n: '8 mm', g: 'film', kind: 1, outer: [4.9, 8], open: [.8, 3, 3.3, 4.5], holes: [1, 3.81, 1.23, 1.83, 1.6, 1.905], gap: .5 },
  m645: { n: '6 × 4.5', g: 'film', kind: 1, outer: [48.5, 61.5], open: [3.5, 2.75, 41.5, 56], gap: 5, marks: 2 },
  m66: { n: '6 × 6', g: 'film', kind: 1, outer: [63, 61.5], open: [3.5, 2.75, 56, 56], gap: 5, marks: 2 },
  m67: { n: '6 × 7', g: 'film', kind: 1, outer: [77, 61.5], open: [3.5, 2.75, 70, 56], gap: 5, marks: 2 },
  m69: { n: '6 × 9', g: 'film', kind: 1, outer: [91, 61.5], open: [3.5, 2.75, 84, 56], gap: 5, marks: 2 },
  sheet: { n: 'Sheet film', g: 'film', kind: 1, outer: [127, 102], open: [3.5, 3.5, 120, 95], marks: 3 },
  gate: { n: 'Film gate', g: 'film', kind: 1, r: .02, fit: (a, s) => around(a, 2 + s * 14) },
  slide: { n: 'Slide mount', g: 'film', kind: 7, outer: [50, 50], open: [7.4, 13, 35.2, 23.6], r: .06 },
  instant: { n: 'Instant', g: 'instant', kind: 2, up: 1, outer: [88, 107], open: [4.6, 7.4, 78.8, 78.8] },
  mini: { n: 'Instant mini', g: 'instant', kind: 2, up: 1, outer: [54, 86], open: [4, 8, 46, 62] },
  iwide: { n: 'Instant wide', g: 'instant', kind: 2, up: 1, outer: [108, 86], open: [4.5, 8, 99, 62] },
  peel: { n: 'Peel apart', g: 'instant', kind: 10, outer: [108, 85], open: [6.5, 6, 95, 73] },
  white: { n: 'Border', g: 'paper', kind: 2, fit: (a, s) => around(a, 1 + s * 22) },
  poster: { n: 'Poster', g: 'paper', kind: 2, fit: (a, s) => around(a, 3 + s * 14, 8 + s * 32) },
  square: { n: 'Square', g: 'paper', kind: 2, fit: (a, s) => { const w = a >= 1 ? 100 * a : 100, h = a >= 1 ? 100 : 100 / a, o = Math.max(w, h) + 1 + s * 30; return { outer: [o, o], open: [(o - w) / 2, (o - h) / 2, w, h] }; } },
  line: { n: 'Darkroom line', g: 'paper', kind: 3, fit: (a, s) => around(a, 4 + s * 22) },
  brush: { n: 'Brushed', g: 'paper', kind: 4, fit: (a, s) => around(a, 5 + s * 20) },
  deckle: { n: 'Old print', g: 'paper', kind: 5, fit: (a, s) => around(a, 5 + s * 14) },
  mat: { n: 'Gallery mat', g: 'paper', kind: 6, fit: (a, s) => around(a, 9 + s * 40) },
  round: { n: 'Rounded', g: 'paper', kind: 2, r: .07, fit: (a, s) => around(a, 1 + s * 16) },
  bars: { n: 'Cinema bars', g: 'paper', kind: 9, dark: 1, outer: [177.8, 100], open: [0, 12.8, 177.8, 74.4], up: 1 },
};
export const GROUPS = [['film', 'Film'], ['instant', 'Instant'], ['paper', 'Paper']];
export const TONES = { film: [['Black', [.02, .018, .017], [.93, .92, .89]], ['Amber', [.72, .37, .2], [.97, .95, .91]], ['Smoke', [.25, .235, .26], [.95, .94, .92]]], paper: [['White', [.957, .952, .938], [.1, .105, .11]], ['Cream', [.925, .882, .79], [.1, .105, .11]], ['Grey', [.46, .465, .47], [.08, .085, .09]], ['Black', [.045, .045, .048], [.9, .89, .87]]] };
export const tonesOf = id => TONES[FRAMES[id]?.kind === 1 ? 'film' : 'paper'];
export const OLD = ['', 'gate', 'f35', 'f16', 'instant']; // how earlier versions stored them
export const WHOLE = [0, 0, 1, 1];
// Where the frame lies, in photo units: the opening shows part of the photo, and the sheet reaches out around it.
export function mount(f, pw, ph) {
  const d = f && FRAMES[f.frame]; if (!d) return null; const a = pw / ph, { outer, open } = d.fit ? d.fit(a, f.frSize) : d;
  const turn = d.fit || d.up ? 0 : ((a >= 1) !== (open[2] >= open[3]) ? 1 : 0) ^ (f.frTurn ? 1 : 0), T = v => turn ? [v[1], v[0]] : v, [W, H] = T(outer), [x, y] = T([open[0], open[1]]), [w, h] = T([open[2], open[3]]);
  const o = w / h, z = Math.max(1, f.frZoom), vw = Math.min(1, o / a) / z, vh = Math.min(1, a / o) / z, x0 = .5 - vw / 2 + f.frX * (1 - vw) / 2, y0 = .5 - vh / 2 + f.frY * (1 - vh) / 2, sx = vw / w, sy = vh / h, tone = tonesOf(f.frame)[f.frTone] || tonesOf(f.frame)[d.dark ? 3 : 0], hs = d.holes || [0, 1, 0, 0, 0, 0];
  return { sheet: [x0 - x * sx, y0 - y * sy, W * sx, H * sy], room: [1 - vw, 1 - vh],
    uni: { frame: d.kind, turned: turn, outer, opening: open, base: d.dark && !f.frTone ? tonesOf(f.frame)[3][1] : tone[1], back: tone[2], radius: d.r || (d.kind === 1 ? .008 : 0), sides: hs[0], holes: hs.slice(1, 5), shift: hs[5], gap: d.gap || 0, marks: d.marks || 0 } };
}
