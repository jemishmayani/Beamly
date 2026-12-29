import { words, isMono } from './names.js';
// Frames the finished picture can sit in. Sizes are in millimetres, or in hundredths of the short side for borders that follow the photo.
// The frame lies around the photo, and only the part that shows through the opening is cut. Film runs along x and is turned to suit the photo.
// kind: 1 film, 2 paper, 3 darkroom line, 4 brushed, 5 torn edge, 6 mat, 7 slide mount, 9 plain, 10 peel apart
// holes: [sides, step, along, across, distance from the edge, shift]
const H35 = [2, 4.75, 1.98, 2.79, 3.41, 0], around = (a, b, more = 0) => { const w = a >= 1 ? 100 * a : 100, h = a >= 1 ? 100 : 100 / a; return { outer: [w + 2 * b, h + 2 * b + more], open: [b, b, w, h] }; };
// edge: what is printed beside the pictures. gate: 1 two notches, 2 a loose plastic mask, 3 bent sides, 4 dents in two corners. over: the picture runs across the whole strip. say: one line about where it comes from.
export const FRAMES = {
  f35: { n: '35 mm', g: 'small', kind: 1, outer: [42, 35], open: [3, 5.5, 36, 24], holes: H35, gap: 2, edge: 'neg', say: 'Black strip with frame numbers and the bar code that photo labs read.' },
  neg35: { n: 'Colour negative', g: 'small', kind: 1, tone: 1, film: 'BEAMLY 200', outer: [42, 35], open: [3, 5.5, 36, 24], holes: H35, gap: 2, edge: 'neg', say: 'The orange film that came back from the lab with your prints.' },
  slide35: { n: 'Slide strip', g: 'small', kind: 1, film: 'BEAMLY CHROME 64', outer: [42, 35], open: [3, 5.5, 36, 24], holes: H35, gap: 2, edge: 'chrome', ink: [.96, .8, .34], say: 'Uncut slide film, with yellow dotted numbers.' },
  mono35: { n: 'Black and white', g: 'small', kind: 1, tone: 2, film: 'BEAMLY PAN 400', outer: [42, 35], open: [3, 5.5, 36, 24], holes: H35, gap: 2, edge: 'mono', say: 'A grey strip, as the great street photographers carried it.' },
  sprocket: { n: 'Edge to edge', g: 'small', kind: 1, film: 'BEAMLY 400', outer: [66, 35], open: [2, 0, 62, 35], holes: H35, gap: 4, edge: 'neg', over: 1, say: 'The picture runs over the holes, as when 35 mm film is loaded in a bigger camera.' },
  wide35: { n: 'Panorama', g: 'small', kind: 1, outer: [71, 35], open: [3, 5.5, 65, 24], holes: H35, gap: 2, edge: 'neg', say: '24 × 65 mm, from the famous twin panoramas of Japan and Sweden.' },
  half35: { n: 'Half frame', g: 'small', kind: 1, outer: [23, 35], open: [2.5, 5.5, 18, 24], holes: H35, gap: 1, edge: 'neg', say: 'Upright pictures, 72 to a roll, from the small Japanese cameras of the sixties.' },
  sq35: { n: 'Square 35', g: 'small', kind: 1, film: 'BEAMLY PAN 100', outer: [28.5, 35], open: [2.25, 5.5, 24, 24], holes: H35, gap: 1.5, edge: 'mono', say: '24 × 24 mm, from the clockwork cameras of the thirties.' },
  c126: { n: 'Cartridge', g: 'small', kind: 1, tone: 1, r: .03, outer: [33, 35], open: [3.2, 3.4, 26.6, 26.6], holes: [1, 33, 1.98, 2.6, 1.75, 12], gap: 6.4, edge: 'cart', say: 'Square pictures from the drop-in snapshot cameras of the sixties. One hole each.' },
  c110: { n: 'Pocket', g: 'small', kind: 1, tone: 1, r: .04, film: 'BEAMLY 200', outer: [21, 16], open: [2, 1.5, 17, 12.4], holes: [1, 21, 1.3, .8, .75, 7.5], gap: 4, edge: 'cart', say: 'A tiny 13 × 17 mm negative from flat pocket cameras.' },
  spy: { n: 'Spy camera', g: 'small', kind: 1, film: 'BEAMLY 50', outer: [12.8, 9.5], open: [.9, .5, 11, 8], gap: 1, edge: 'cart', say: '8 × 11 mm, from the miniature camera of every spy film.' },
  slide: { n: 'Slide mount', g: 'small', kind: 7, outer: [50, 50], open: [7.4, 13, 35.2, 23.6], r: .06 },
  gate: { n: 'Filed edge', g: 'small', kind: 1, r: .02, fit: (a, s) => around(a, 2 + s * 14), say: 'The rough black line of a negative holder filed wider by hand.' },
  hass: { n: 'Swedish square', g: 'large', kind: 1, up: 1, film: 'BEAMLY PAN 400', outer: [63, 61.5], open: [3.8, 2.75, 56, 56], gap: 5, edge: 'roll', gate: 1, say: 'The two small notches that mark every picture from the most famous square camera.' },
  m66: { n: '6 × 6', g: 'large', kind: 1, outer: [63, 61.5], open: [3.5, 2.75, 56, 56], gap: 5, edge: 'roll', say: 'Square roll film, as from the classic twin lens cameras.' },
  toy: { n: 'Toy camera', g: 'large', kind: 1, r: .035, soft: .7, film: 'BEAMLY 400', outer: [64, 61.5], open: [4, 2.9, 56, 55.7], gap: 5, edge: 'roll', gate: 2, say: 'A loose plastic mask and dark corners.' },
  c127: { n: '4 × 4', g: 'large', kind: 1, tone: 2, film: 'BEAMLY PAN 100', outer: [46, 46], open: [3, 3, 40, 40], gap: 4, edge: 'roll', gate: 4, say: 'Small roll film of the thirties to fifties, with dents pressed into the camera.' },
  m645: { n: '6 × 4.5', g: 'large', kind: 1, outer: [48.5, 61.5], open: [3.5, 2.75, 41.5, 56], gap: 5, edge: 'roll', say: 'Sixteen pictures on a roll. The wedding photographer’s format.' },
  m67: { n: '6 × 7', g: 'large', kind: 1, tone: 1, film: 'BEAMLY 160', outer: [77, 61.5], open: [3.5, 2.75, 70, 56], gap: 5, edge: 'roll', say: 'The big Japanese studio cameras.' },
  m69: { n: '6 × 9', g: 'large', kind: 1, outer: [91, 61.5], open: [3.5, 2.75, 84, 56], gap: 5, edge: 'roll', say: 'Eight large pictures on a roll.' },
  box: { n: 'Box camera', g: 'large', kind: 1, tone: 2, r: .03, soft: .5, film: 'BEAMLY ORTHO', outer: [92, 61.5], open: [4, 3.4, 84, 54.7], gap: 5, edge: 'roll', gate: 3, say: 'Bent sides and round corners, from the first cameras everyone could afford.' },
  m612: { n: '6 × 12', g: 'large', kind: 1, outer: [119, 61.5], open: [3.5, 2.75, 112, 56], gap: 5, edge: 'roll', say: 'Two squares side by side, for landscapes.' },
  m617: { n: '6 × 17', g: 'large', kind: 1, film: 'BEAMLY CHROME 50', outer: [175, 61.5], open: [3.5, 2.75, 168, 56], gap: 5, edge: 'roll', ink: [.96, .8, .34], say: 'Four pictures on a roll. The landscape photographer’s panorama.' },
  sheet: { n: '4 × 5', g: 'large', kind: 1, outer: [127, 102], open: [4, 3.5, 119, 94], marks: 3, edge: 'sheet', say: 'Sheet film, from press and view cameras. The notches tell you the film in the dark.' },
  s810: { n: '8 × 10', g: 'large', kind: 1, film: 'BEAMLY PAN 100', outer: [254, 203], open: [6, 5.5, 242, 191], marks: 4, edge: 'sheet', say: 'The largest common sheet film, from wooden field cameras.' },
  cine35: { n: 'Cinema 35', g: 'cinema', kind: 1, film: 'BEAMLY 500T', outer: [19.4, 35], open: [1.7, 6.5, 16, 22], holes: [2, 4.75, 1.98, 2.79, 3.41, 2.375], gap: 3, edge: 'cine', say: 'Four holes to a picture, with key numbers for the editor.' },
  track: { n: 'Cinema print', g: 'cinema', kind: 1, film: 'BEAMLY PRINT', outer: [19, 35], open: [3.83, 8.3, 11.34, 20.96], holes: [2, 4.75, 1.98, 2.79, 3.41, 2.375], gap: 7.66, edge: 'track', ink: [.72, .74, .72], say: 'What the projector ran, with the sound beside the picture.' },
  vista: { n: 'Eight hole', g: 'cinema', kind: 1, film: 'BEAMLY 250D', outer: [40, 35], open: [1.14, 5.04, 37.72, 24.92], holes: H35, gap: .28, edge: 'cine', say: '35 mm run sideways for a bigger picture. Used for fifties epics and space battles.' },
  f65: { n: '65 mm', g: 'cinema', kind: 1, film: 'BEAMLY 200T', outer: [24.6, 65], open: [.8, 6.25, 23, 52.5], holes: [2, 4.75, 1.98, 2.79, 3.41, 0], gap: .75, edge: 'cine', say: 'Five holes to a picture. The format of desert epics.' },
  f70: { n: '70 mm print', g: 'cinema', kind: 1, film: 'BEAMLY PRINT', outer: [24.6, 70], open: [1.25, 10.7, 22.1, 48.6], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.6, edge: 'cine', ink: [.72, .74, .72], say: 'Five holes to a picture, printed for the big palaces.' },
  super16: { n: 'Super 16', g: 'cinema', kind: 1, film: '250D', outer: [9.8, 16], open: [1.2, 3, 7.4, 12.5], holes: [1, 7.62, 1.27, 1.83, 1.55, 3.81], gap: .2, say: 'Independent films and nature documentaries.' },
  f16: { n: '16 mm', g: 'cinema', kind: 1, film: 'BEAMLY', outer: [9.8, 16], open: [1.15, 3.1, 7.49, 10.26], holes: [1, 7.62, 1.27, 1.83, 1.6, 3.81], gap: .13, edge: 'cine', small: .8, lane: 14.75, key: 19, off: .6, say: 'Newsreels, schools and student films.' },
  f95: { n: '9.5 mm', g: 'cinema', kind: 1, tone: 2, r: .03, outer: [9, 9.5], open: [1.25, .5, 6.5, 8.5], holes: [1, 7.54, .86, 2.4, 4.75, 3.77], gap: 1.04, say: 'French home movies of the twenties, with the hole in the middle.' },
  super8: { n: 'Super 8', g: 'cinema', kind: 1, r: .05, outer: [5.4, 8], open: [.7, 1.75, 4.01, 5.79], holes: [1, 4.23, 1.14, .91, .97, 0], gap: .22, say: 'The home movies of the seventies.' },
  std8: { n: '8 mm', g: 'cinema', kind: 1, r: .04, outer: [4.9, 8], open: [.8, 3, 3.3, 4.5], holes: [1, 3.81, 1.23, 1.83, 1.6, 1.905], gap: .5, say: 'Home movies before Super 8, with bigger holes.' },
  imax: { n: 'Giant print', g: 'giant', kind: 1, film: 'BEAMLY PRINT', outer: [72.4, 70], open: [1.4, 10.75, 69.6, 48.5], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.65, edge: 'cine', say: '15/70. Fifteen holes to a picture on 70 mm film, run sideways. 1.43 to 1, floor to ceiling.' },
  giant: { n: 'Giant negative', g: 'giant', kind: 1, tone: 1, film: 'BEAMLY 500T', outer: [73, 65], open: [1.3, 6.2, 70.4, 52.6], holes: [2, 4.75, 1.98, 2.79, 3.41, 0], gap: .85, edge: 'cine', say: 'The 65 mm film inside the camera. The picture is 70 × 53 mm.' },
  imaxbw: { n: 'Giant mono', g: 'giant', kind: 1, tone: 2, film: 'BEAMLY MONO 200', outer: [73, 65], open: [1.3, 6.2, 70.4, 52.6], holes: [2, 4.75, 1.98, 2.79, 3.41, 0], gap: .85, edge: 'cine', say: 'Black and white in this size was first made for a film in 2023.' },
  dome: { n: 'Dome', g: 'giant', kind: 1, film: 'BEAMLY PRINT', outer: [72.4, 70], open: [1.4, 10.75, 69.6, 48.5], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.65, edge: 'cine', gate: 5, say: 'A fisheye picture for a round ceiling. The bottom of the circle falls off the film.' },
  imax3d: { n: 'Giant 3D', g: 'giant', kind: 1, film: 'BEAMLY PRINT', eye: 'LEFT EYE', outer: [72.4, 70], open: [1.4, 10.75, 69.6, 48.5], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.65, edge: 'cine', say: 'One strip for each eye, run side by side. This is the left one.' },
  mpx: { n: 'Giant 1.8', g: 'giant', kind: 1, film: 'BEAMLY PRINT', outer: [72.4, 70], open: [1.4, 15.7, 69.6, 38.6], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.65, edge: 'cine', say: 'A less tall picture, for giant screens fitted into ordinary cinemas.' },
  big220: { n: 'Giant 2.20', g: 'giant', kind: 1, film: 'BEAMLY PRINT', outer: [72.4, 70], open: [1.4, 19.2, 69.6, 31.6], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.65, edge: 'cine', say: 'How ordinary 70 mm scenes sit on the giant print, with black above and below.' },
  big239: { n: 'Giant 2.39', g: 'giant', kind: 1, film: 'BEAMLY PRINT', outer: [72.4, 70], open: [1.4, 20.45, 69.6, 29.1], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.65, edge: 'cine', say: 'A widescreen feature remastered for the giant print.' },
  g1070: { n: '10/70', g: 'giant', kind: 1, film: 'BEAMLY PRINT', outer: [49.2, 70], open: [1.4, 10.75, 46.4, 48.5], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: 1.1, edge: 'cine', say: 'Ten holes to a picture. Made for planetarium domes in Asia.' },
  g870: { n: '8/70', g: 'giant', kind: 1, film: 'BEAMLY PRINT', outer: [39.8, 70], open: [1, 9.4, 37.8, 51.2], holes: [2, 4.75, 1.98, 2.79, 5.9, 0], gap: .2, edge: 'cine', say: 'Eight holes to a picture, run upright. Half the film for nearly the same thrill.' },
  instant: { n: 'Instant', g: 'instant', kind: 2, up: 1, outer: [88, 107], open: [4.6, 7.4, 78.8, 78.8] },
  mini: { n: 'Instant mini', g: 'instant', kind: 2, up: 1, outer: [54, 86], open: [4, 8, 46, 62] },
  isquare: { n: 'Instant square', g: 'instant', kind: 2, up: 1, outer: [72, 86], open: [5, 8, 62, 62] },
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
  date: { n: 'Dated print', g: 'paper', kind: 2, words: 1, film: 'JUL 1967', edge: 'date', fit: (a, s) => around(a, 4.5 + s * 14), say: 'Family prints of the sixties had the month they were made in the border.' },
  album: { n: 'Photo corners', g: 'paper', kind: 12, tone: 3, fit: (a, s) => around(a, 7 + s * 26), say: 'Held by four corners on a black album page.' },
  taped: { n: 'Taped', g: 'paper', kind: 15, tone: 1, fit: (a, s) => around(a, 13 + s * 24), say: 'A small print stuck in a notebook.' },
  torn: { n: 'Torn paper', g: 'paper', kind: 14, soft: .5, fit: (a, s) => around(a, 8 + s * 18), say: 'Heavy cotton paper torn by hand.' },
  stamp: { n: 'Postage stamp', g: 'paper', kind: 11, words: 1, film: 'BEAMLY POST', edge: 'stamp', fit: (a, s) => around(a, 9 + s * 14), say: 'The picture number becomes the price.' },
  cabinet: { n: 'Studio card', g: 'paper', kind: 13, tone: 1, words: 1, film: 'BEAMLY STUDIO', edge: 'studio', ink: [.62, .46, .2], fit: (a, s) => around(a, 6 + s * 12, 12 + s * 10), say: 'A portrait mounted on card with gold lines, as studios sold them in the 1890s.' },
  dmat: { n: 'Double mat', g: 'paper', kind: 6, gate: 1, fit: (a, s) => around(a, 12 + s * 40), say: 'A thin dark mat inside a wide light one.' },
  float: { n: 'On the wall', g: 'paper', kind: 16, fit: (a, s) => around(a, 12 + s * 40), say: 'A print standing a little off the wall.' },
  label: { n: 'Museum label', g: 'paper', kind: 2, words: 1, film: 'UNTITLED', edge: 'label', fit: (a, s) => around(a, 7 + s * 18, 12 + s * 8), say: 'A title and a number under the picture.' },
  picked: { n: 'Picked', g: 'paper', kind: 18, words: 1, film: 'BEAMLY PAN 400', edge: 'contact', fit: (a, s) => around(a, 8 + s * 16), say: 'The chosen picture on a contact sheet, ringed in red wax pencil.' },
  tintype: { n: 'Tintype', g: 'paper', kind: 17, soft: .5, fit: (a, s) => around(a, 4 + s * 10), say: 'A picture made straight onto a thin black iron plate, with cut corners.' },
  bars: { n: 'Cinema bars', g: 'paper', kind: 9, dark: 1, outer: [177.8, 100], open: [0, 12.8, 177.8, 74.4], up: 1 },
};
export const GROUPS = [['small', 'Small'], ['large', 'Large'], ['cinema', 'Cinema'], ['giant', 'Giant'], ['instant', 'Instant'], ['paper', 'Paper']];
export const TONES = { film: [['Black', [.02, .018, .017], [.93, .92, .89]], ['Amber', [.72, .37, .2], [.97, .95, .91]], ['Smoke', [.25, .235, .26], [.95, .94, .92]]], paper: [['White', [.957, .952, .938], [.1, .105, .11]], ['Cream', [.925, .882, .79], [.1, .105, .11]], ['Grey', [.46, .465, .47], [.08, .085, .09]], ['Black', [.045, .045, .048], [.9, .89, .87]]] };
export const tonesOf = id => TONES[FRAMES[id]?.kind === 1 ? 'film' : 'paper'];
export const OLD = ['', 'gate', 'f35', 'f16', 'instant']; // how earlier versions stored them
export const WHOLE = [0, 0, 1, 1];
// Where the frame lies, in photo units: the opening shows part of the photo, and the sheet reaches out around it.
// How far the strip runs on past the picture, so the ones next to it can be seen. In the frame's own units.
export const beyond = f => { const d = FRAMES[f.frame]; return d?.kind === 1 && d.gap && f.frRep ? f.frNext * d.open[2] : 0; };
const longer = (d, x) => x ? { outer: [d.outer[0] + x * 2, d.outer[1]], open: [d.open[0] + x, ...d.open.slice(1)], ext: x } : { outer: d.outer, open: d.open, ext: 0 };
export const spread = (f, a) => { const d = FRAMES[f.frame]; return { ...d, ...(d.fit ? d.fit(a, f.frSize) : longer(d, beyond(f))) }; };
export function mount(f, pw, ph) {
  const d = f && FRAMES[f.frame]; if (!d) return null; const a = pw / ph, { outer, open } = spread(f, a);
  const turn = d.fit || d.up ? 0 : ((a >= 1) !== (open[2] >= open[3]) ? 1 : 0) ^ (f.frTurn ? 1 : 0), T = v => turn ? [v[1], v[0]] : v, [W, H] = T(outer), [x, y] = turn ? [open[1], outer[0] - open[0] - open[2]] : [open[0], open[1]], [w, h] = T([open[2], open[3]]);
  const o = w / h, z = Math.max(1, f.frZoom), vw = Math.min(1, o / a) / z, vh = Math.min(1, a / o) / z, x0 = .5 - vw / 2 + f.frX * (1 - vw) / 2, y0 = .5 - vh / 2 + f.frY * (1 - vh) / 2, sx = vw / w, sy = vh / h, tone = tonesOf(f.frame)[f.frTone] || tonesOf(f.frame)[d.dark ? 3 : 0], hs = d.holes || [0, 1, 0, 0, 0, 0], dark = tone[1][0] < .4;
  return { sheet: [x0 - x * sx, y0 - y * sy, W * sx, H * sy], room: [1 - vw, 1 - vh],
    uni: { frame: d.kind, turned: turn, outer, opening: open, base: d.dark && !f.frTone ? tonesOf(f.frame)[3][1] : tone[1], back: tone[2], radius: d.r || (d.kind === 1 ? .008 : 0), sides: hs[0], holes: hs.slice(1, 5), shift: hs[5], gap: d.gap || 0, pitch: d.kind === 1 && d.gap && f.frRep ? open[2] + d.gap : 0, marks: d.marks || 0, gate: d.gate || 0, over: d.over || 0, printed: d.edge && f.frPrint !== 0 ? 1 : 0, ink: dark ? d.ink || (d.kind > 1 || f.frTone === 2 || isMono(words(f, d)) ? [.86, .85, .83] : [.93, .55, .2]) : d.kind > 1 && d.ink ? d.ink : tone[1].map(v => v * .2) } };
}
