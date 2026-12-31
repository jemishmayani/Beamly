// Every pass covers the part of the photo that is on screen, so zooming in always
// redraws at full detail instead of stretching a finished picture.

export const VERT = `#version 300 es
in vec2 a;
uniform vec4 region;      // x, y, width, height of the visible part, in photo units 0..1
uniform float flip;       // 1 for the screen, -1 when saving
out vec2 uv;
void main(){ uv = region.xy + a * region.zw; gl_Position = vec4(a.x * 2. - 1., (1. - a.y * 2.) * flip, 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;     // phones may use 16 bits otherwise, and every random pattern falls apart
precision highp sampler2D;
in vec2 uv; out vec4 o;
uniform vec2 size;        // photo size in pixels
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
`;

// Rays that come out of the photo itself. From each point, look back towards the source and gather
// only what is bright enough on the way. Dark parts give no light at all.
const EMIT = `
uniform int steps;                                                                       // fewer while a finger is moving
uniform float unit, spill;    // unit: a light keeps its size when the photo is turned or cut. spill: less from each spot when most of the photo is bright
vec3 emitted(sampler2D pic, vec2 from, vec2 source, float level, float far, float softness){
  vec2 k = vec2(size.x / size.y, 1.) * unit; float path = length((source - from) * k), sum = 0.; vec3 s = vec3(0.);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));   // even, fine-grained offset
  float lod = log2(max(size.x, size.y) / 900.) + mix(.6, 2.6, softness);
  for (int i = 0; i < steps; i++) {
    float t = (float(i) + j) / float(steps); t *= t;                                              // closer samples near the point
    vec2 q = mix(from, source, t); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) continue;
    vec3 c = textureLod(pic, q, lod).rgb;
    float w = exp(-t * path / far) * 2. * sqrt(t) * path;
    s += c * smoothstep(level - .05, level + .09, luma(c)) * w;
  }
  s = s / float(steps) * spill;
  if (source.x > 0. && source.y > 0. && source.x < 1. && source.y < 1.) { // a sun in the photo glows itself, so it is never the dullest spot among its own rays
    vec3 c = textureLod(pic, source, lod + 1.).rgb; s += c * smoothstep(level - .05, level + .09, luma(c)) * exp(-path * path / .006) * .13;
  }
  return s;
}
`;

// Cleaning up: noise, sharpening, colour fringes. Apart from the rest, so that other sliders can reuse it.
export const CLEAN = HEAD + `
uniform sampler2D photo; uniform float sharpen, sRadius, sDetail, sMask, noise, nDetail, cnoise, defringe, few;
vec3 P(vec2 p){ return texture(photo, p).rgb; }
void main(){
  vec3 c = P(uv); vec2 px = 1. / size;
  if (noise > 0. || cnoise > 0.) {
    float l0 = luma(c), wide = max(size.x, size.y) / 2400.; vec3 near = c, tone = c; float a = 1., b = 1., t = mix(.16, .035, nDetail) * (.35 + noise);
    for (int i = 0; i < 16; i++) {
      if (few > .5 && i > 6) break;
      float g = float(i) * 2.39996, r = sqrt(float(i) + .6); vec2 d = vec2(cos(g), sin(g)) * r * px;
      vec3 n = P(uv + d * max(1., wide)); float e = (luma(n) - l0) / t, w = exp(-e * e * .5 - r * .1); near += n * w; a += w;
      n = textureLod(photo, uv + d * 3.5 * max(1., wide), 1.5).rgb; e = (luma(n) - l0) / .14; w = exp(-e * e * .5); tone += n * w; b += w;
    }
    near /= a; tone /= b; c = mix(c, near, noise); float y = luma(c); vec3 k = tone - luma(tone); c = y + mix(c - y, k, cnoise);
  }
  vec3 n4 = vec3(0.); float edge = 0.;
  if (sharpen > 0. || defringe > 0.) {
    vec2 d = sRadius * px; vec3 e = P(uv + vec2(d.x, 0.)), w = P(uv - vec2(d.x, 0.)), n = P(uv + vec2(0., d.y)), s = P(uv - vec2(0., d.y));
    n4 = (e + w + n + s) * .25; edge = length(vec2(luma(e) - luma(w), luma(n) - luma(s)));
    vec3 h = P(uv) - n4; float lim = mix(.03, .3, sDetail); h = clamp(h, -lim, lim);
    c += h * sharpen * 1.6 * mix(1., smoothstep(sMask * .06, sMask * .22 + .01, edge), min(1., sMask * 4.));
  }
  if (defringe > 0.) { // purple and green lines beside hard edges
    vec2 d = 3. * px * max(1., max(size.x, size.y) / 3000.); float g = max(abs(luma(P(uv + vec2(d.x, 0.))) - luma(P(uv - vec2(d.x, 0.)))), abs(luma(P(uv + vec2(0., d.y))) - luma(P(uv - vec2(0., d.y)))));
    float l = luma(c), f = max(min(c.r, c.b) - c.g, (c.g - max(c.r, c.b)) * .8); c = mix(c, vec3(l), defringe * smoothstep(.02, .1, f) * smoothstep(.12, .35, g));
  }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
export const BASE = HEAD + `
uniform sampler2D photo, guide, curves, under; uniform float cleaned, few;
uniform float exposure, contrast, highlights, shadows, whites, blacks, warmth, tint, vibrance, saturation;
uniform float texture_, clarity, dehaze;
uniform float fade, vignette, vMid, vRound, vFeather, vLights, grain, gSize, gRough, curved, mixed, graded, wBlend, wBal;
uniform vec3 air, bands[8], wheel[4]; // bands: hue, saturation, luminance. wheel: shadows, midtones, highlights, everything
uniform vec3 wheelTint[4];
vec3 P(vec2 p){ return texture(photo, p).rgb; }
float soft(float x){ return x < .8 ? x : .8 + .2 * (1. - exp((.8 - x) / .2)); }
float cloud(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 c = P(uv); vec2 px = 1. / size;
  if (cleaned > 0.) c = texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb; // noise, sharpening and fringes were done in a step of their own
  float l0 = luma(c); vec4 gd = texture(guide, uv); float around = clamp(gd.r * l0 + gd.g, 0., 1.);
  if (texture_ != 0.) {
    float r = max(size.x, size.y) / 700., m = 0.; for (int i = 0; i < 8; i++) { float g = float(i) * .785398; m += luma(textureLod(photo, uv + vec2(cos(g), sin(g)) * r * (i % 2 == 0 ? 1. : .5) * px, max(0., log2(r * .5))).rgb); }
    float h = l0 - m * .125; h = h / (1. + abs(h) * 9.); c += h * texture_ * (texture_ > 0. ? 1.7 : .85);
  }
  if (clarity != 0.) { float h = l0 - around; h /= 1. + abs(h) * 2.5; c += h * clarity * (clarity > 0. ? 1.15 : .6) * (.35 + 2.6 * l0 * (1. - l0)); }
  if (dehaze != 0.) {
    float k = clamp((gd.b * l0 + gd.a) / max(max(air.r, air.g), air.b), 0., 1.);
    if (dehaze > 0.) { float t = max(.22, 1. - dehaze * .92 * k); c = (c - air) / t + air; c = mix(vec3(luma(c)), c, 1. + dehaze * .12); } else c = mix(c, vec3(luma(air)) * .97, -dehaze * (.22 + .55 * k));
  }
  // 2. Light
  float gain = exp2(exposure * 1.6); c = max(c, 0.) * gain; if (exposure > 0.) { vec3 s = vec3(soft(c.r), soft(c.g), soft(c.b)); c = mix(c, s, min(1., exposure * 4.)); }
  c *= vec3(1. + warmth * (1. + .9 * warmth * warmth) * .16, 1. - tint * (1. + .9 * tint * tint) * .10, 1. - warmth * (1. + .9 * warmth * warmth) * .18);
  float l = luma(c), lb = mix(l, around * gain, .6);
  if (highlights > 0.) c += c * (highlights * .55) * smoothstep(.35, 1., lb);
  else if (lb > .35) { float x = min((lb - .35) / .65, 1.), t = x * (1. + highlights * .62 * (1. - x * x * x)); c *= mix(1., (.35 + .65 * t) / (.35 + .65 * x), 1.); } // draws bright parts down, but white stays white
  c += (shadows * .32) * (1. - smoothstep(0., .55, lb)) * (.25 + c);
  c *= 1. + whites * .3 * smoothstep(.25, 1., l);
  if (blacks < 0.) c = (c + blacks * .16 * (1. - smoothstep(.0, .75, l))) ; else c += blacks * .14 * (1. - smoothstep(0., .5, l));
  c = max(c, 0.);
  if (contrast > 0.) { float a = 3.1 * sqrt(contrast), t = tanh(a * .5); c = tanh(a * (min(c, 1.2) - .5)) / t * .5 + .5; } else c = mix(vec3(.5), c, 1. + contrast * .6);
  c = clamp(c, 0., 1.);
  if (curved > 0.) c = vec3(texture(curves, vec2((c.r * 255. + .5) / 256., .5)).r, texture(curves, vec2((c.g * 255. + .5) / 256., .5)).g, texture(curves, vec2((c.b * 255. + .5) / 256., .5)).b);
  // 3. Colour
  if (mixed > 0.) {
    // Which colour a spot belongs to is judged from its surroundings, so the blocks of a compressed photo never show.
    float lp = luma(P(uv)), sum = 1., wide = max(size.x, size.y) / 2200.; vec3 near = textureLod(photo, uv, 2.).rgb;
    for (int i = 0; i < 14; i++) { if (few > .5 && i > 6) break; float g = float(i) * 2.39996; vec3 n = textureLod(photo, uv + vec2(cos(g), sin(g)) * sqrt(float(i) + .6) * 7.5 * max(1., wide) * px, 3.).rgb; float e = (luma(n) - lp) / .11, w = exp(-e * e); near += n * w; sum += w; }
    near = near / sum * vec3(1. + warmth * .2, 1. - tint * .12, 1. - warmth * .22);
    float hn = max(near.r, max(near.g, near.b)), dn = max(hn - min(near.r, min(near.g, near.b)), 1e-4), hb = (hn == near.r ? mod((near.g - near.b) / dn, 6.) : hn == near.g ? 2. + (near.b - near.r) / dn : 4. + (near.r - near.g) / dn) * 60., sb = dn / max(hn, .001);
    float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), d = hi - lo;
    if (d > .002) {
      float h = hi == c.r ? mod((c.g - c.b) / d, 6.) : hi == c.g ? 2. + (c.b - c.r) / d : 4. + (c.r - c.g) / d; h *= 60.;
      float at[9] = float[9](0., 30., 60., 120., 180., 230., 272., 320., 360.); vec3 m = vec3(0.);
      for (int i = 0; i < 8; i++) if (hb >= at[i] && hb <= at[i + 1]) { float t = smoothstep(0., 1., (hb - at[i]) / (at[i + 1] - at[i])); m = mix(bands[i], bands[(i + 1) % 8], t); }
      float s = d / max(hi, .001), w = smoothstep(.03, .38, sb), y = luma(c); h = mod(h + m.x * 32. * w + 360., 360.) / 60.;
      vec3 q = clamp(vec3(abs(h - 3.) - 1., 2. - abs(h - 2.), 2. - abs(h - 4.)), 0., 1.); float g = d * (1. + m.y * (m.y > 0. ? 1. - .5 * s : 1.));
      c = y + (q - luma(q)) * g; c *= 1. + m.z * .58 * w * (m.z > 0. ? 1.25 - y * .8 : 1. - .35 * smoothstep(.75, 1., y)); c = clamp(c, 0., 1.);
    }
  }
  if (vibrance != 0.) { float hi = max(c.r, max(c.g, c.b)), s = (hi - min(c.r, min(c.g, c.b))) / max(hi, .01), skin = smoothstep(.0, .12, c.r - c.g) * smoothstep(-.02, .1, c.g - c.b); c = mix(vec3(luma(c)), c, 1. + vibrance * (1. - s) * (vibrance > 0. ? 1.15 - .55 * skin : 1.)); }
  c = mix(vec3(luma(c)), c, 1. + saturation);
  if (graded > 0.) {
    float y = clamp(luma(c) - wBal * .22, 0., 1.), o = mix(.12, .5, wBlend), s = 1. - smoothstep(.33 - o, .33 + o, y), h = smoothstep(.67 - o, .67 + o, y), m = clamp(1. - s - h, 0., 1.);
    vec4 w = vec4(s, m, h, 1.); for (int i = 0; i < 4; i++) { float y2 = luma(c); c += wheelTint[i] * w[i] * .5 * (.25 + 3. * y2 * (1. - y2)); c += wheel[i].z * w[i] * .24 * (i == 0 ? .35 + c : i == 2 ? c : 2.4 * c * (1.2 - c)); }
  }
  // 4. Finish
  c = c * (1. - fade * .28) + fade * .13;
  if (vignette != 0.) {
    vec2 q = abs(uv - .5) * 2.; q = mix(q, q * size / min(size.x, size.y) * .82, max(vRound, 0.)); float n = mix(2., 5., max(-vRound, 0.)), r = pow(pow(q.x, n) + pow(q.y, n), 2. / n);
    float a = mix(-.25, .95, vMid), v = vignette * .75 * smoothstep(a, a + mix(.12, 2.68, vFeather), r); v *= 1. - vLights * smoothstep(.55, .95, luma(c));
    c = v > 0. ? c * (1. - v) : 1. - (1. - c) * (1. + v);
  }
  if (grain > 0.) {
    vec2 g = uv * size * mix(2400., 400., sqrt(gSize) * .7 + gSize * .01) / max(size.x, size.y); vec2 f = floor(g); float fine = hash(f + .5) + hash(f * 1.7 + 9.) - 1., lump = (cloud(g * .9) + cloud(g * .43 + 31.) - 1.) * 1.5;
    c += mix(lump, fine, .35 + .5 * gRough) * grain * mix(.16, .28, gRough) * (1. - .5 * luma(c));
  }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
// ---------- film ----------
// Bright parts, on their own. Colour is for bloom, alpha for halation.
export const GLOW = HEAD + `
uniform sampler2D under; uniform float halFrom, bloomFrom;
void main(){ vec3 c = texture(under, uv).rgb; float a = mix(.25, .82, bloomFrom), b = mix(.3, .86, halFrom), l = max(luma(c), max(c.r, c.g) * .92); o = vec4(c * c * smoothstep(a, min(1., a + .35), l), smoothstep(b, min(1.02, b + .28), l)); }`;
export const BLUR = HEAD + `
uniform sampler2D under; uniform vec2 dir;
void main(){ vec4 s = texture(under, uv) * .2042; s += (texture(under, uv + dir * 1.4118) + texture(under, uv - dir * 1.4118)) * .3094; s += (texture(under, uv + dir * 3.2941) + texture(under, uv - dir * 3.2941)) * .0885; o = s; }`;
export const FILM = HEAD + `
precision highp sampler3D;
uniform sampler2D under, g0, g1, g2, g3, edge, next; uniform sampler3D lut;
uniform float hasLut, lutN, hal, halSize, halHue, halWide, bloom, bloomSize, bloomWarm, bloomKeep, fg, fgSize, fgSoft, fgShadow, fgMid, fgHigh, fgCol, fgClump, halSat, gauge, seed, pitch, dmgAll, dmgSize, dmgMid, dust, dustSize, dustFine, dustDark, hairs, hairLen, hairCurl, hairThick, hairDark, scratch, scrLen, scrThick, scrBreak, scrTilt, scrCol, finger, fingerSize, stain, stainSize, stainHue, crack, crackSize, crackPatch, fold, worn, uneven, leak, leakSide, leakWide, leakHue, burn, burnSide, burnRough, frame, frSoft, turned, radius, sides, shift, gap, marks, gate, over, printed;
uniform vec4 sheet, opening, holes; uniform vec2 outer; uniform vec3 base, back, ink;
float cell(ivec2 i){ uvec2 q = uvec2(i + 32768) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8) / 16777215.; }
float grid(vec2 p){ ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + ivec2(1, 0)), f.x), mix(cell(i + ivec2(0, 1)), cell(i + ivec2(1, 1)), f.x), f.y); }
vec4 big(sampler2D t, vec2 p){ // smooth enlarging, so a small glow never shows its squares
  vec2 s = vec2(textureSize(t, 0)); p = p * s - .5; vec2 f = fract(p); p -= f; vec2 a = f * f * f, b = (1. - f) * (1. - f) * (1. - f), w0 = b / 6., w1 = (4. - 6. * f * f + 3. * a) / 6., w3 = a / 6., w2 = 1. - w0 - w1 - w3;
  vec2 u = w0 + w1, v = w2 + w3, x = p - .5 + w1 / u, y = p + 1.5 + w3 / v; x = (x + .0) / s; y = (y + .0) / s;
  return (texture(t, vec2(x.x, x.y) + .5 / s) * u.x + texture(t, vec2(y.x, x.y) + .5 / s) * v.x) * u.y + (texture(t, vec2(x.x, y.y) + .5 / s) * u.x + texture(t, vec2(y.x, y.y) + .5 / s) * v.x) * v.y;
}
vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
float grainy(vec2 p, float s){ return (grid(p) * .5 + grid(p * 1.93 + 17.) * mix(.5, .2, s) + grid(p * .51 + 71.) * mix(.15, .4, s)) / (.5 + mix(.5, .2, s) + mix(.15, .4, s)) - .5; }
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
// Light printed these letters onto the film, so they glow a little and are never perfectly even.
vec3 lettered(vec3 t, vec2 q){ if (printed < .5) return t; vec2 p = q / outer; float m = smoothstep(.12, .82, texture(edge, p).r), g = textureLod(edge, p, 3.5).r; m *= .84 + .16 * grid(q * 5.); vec3 k = mix(t, ink, m * .94); return luma(ink) > luma(base) ? k + ink * g * .16 * (1. - m) : k; }
// q is a place on the frame, in its own units. e is the size of one screen pixel there.
vec3 framed(vec3 c, vec2 q, float e, float kk){
  float U = min(opening.z, opening.w), kind = frame, fuzz = (grid(q / U * 34.) - .5) * .022 + (grid(q / U * 130. + 9.) - .5) * .008; vec2 m = q - opening.xy - opening.zw * .5 - vec2(kk * pitch, 0.), b = opening.zw * .5; float d = box(m, b, radius * U);
  if (kind < 1.5) { // film: its base, the pictures next to it, writing along the edge, holes
    if (gate > .5 && gate < 1.5) { vec2 v = vec2(-m.x - b.x, abs(abs(m.y) - 2.4)); d = min(d, max(-v.x - .5, v.y * .8 + v.x * .62 - .78)); } // two notches cut in the left side, 3/16 inch apart
    else if (gate > 1.5 && gate < 2.5) { d += (grid(q / U * 3.1 + 5.) - .5) * .034 * U; vec2 v = m / b; c *= 1. - .62 * smoothstep(.55, 1.45, length(v)); }
    else if (gate > 2.5 && gate < 3.5) { vec2 v = m / b; d += (abs(m.x) / b.x > abs(m.y) / b.y ? 1. - v.y * v.y : (1. - v.x * v.x) * .9) * -.012 * U + .008 * U; }
    else if (gate > 4.5) { float dome = length((m - vec2(0., b.y * .38)) * vec2(1., .985)) - b.x * .985; d = max(d, dome); c *= 1. - .35 * smoothstep(-.16 * U, 0., dome); }
    else if (gate > 3.5) { vec2 v = vec2(b.x + m.x, b.y + m.y); d = max(d, 1.1 - length(v - vec2(5., -.2))); d = max(d, 1.1 - length(v - vec2(9., -.2))); }
    d += fuzz * U * frSoft * (gap > 0. ? .5 : 1.); vec3 t = base * (.96 + .08 * grid(q / U * 90.)); float f = e + .035 * U * frSoft * frSoft;
    if (gap > 0. && pitch < .01) { float n = min(box(m - vec2(opening.z + gap, 0.), b, radius * U), box(m + vec2(opening.z + gap, 0.), b, radius * U)); t = mix(mix(vec3(.13, .12, .115), base * .8, .35) * (.7 + .6 * grid(q / U * 5. + 40.)), t, smoothstep(-e, e, n)); }
    if (marks > .5) { float big = marks > 3.5 ? 1.5 : 1.; for (int n = 0; n < 4; n++) { vec2 h = vec2(q.x - outer.x + 9. + float(n) * 4.6 * big, q.y); if (n == 3 && marks < 3.5) break; t = mix(back, t, smoothstep(-e, e, n == 1 || n == 3 ? box(h, vec2(1.5, 1.6) * big, .2) : length(h) - 1.7 * big)); } }
    if (over < .5) t = lettered(t, q);
    c = mix(c, t, smoothstep(-f, f * .4, d)); if (over > .5) c = lettered(c, q);
    if (sides > .5) { float y = sides > 1.5 ? min(q.y, outer.y - q.y) : q.y, x = q.x - outer.x * .5 + shift; vec2 h = vec2(mod(x + holes.x * .5, holes.x) - holes.x * .5, y - holes.w); float o = box(h, vec2(holes.y, holes.z) * .5, min(holes.y, holes.z) * .22); c = mix(mix(c, base * .5, .5 * (1. - smoothstep(0., holes.y * .12 + e, abs(o)))), back, 1. - smoothstep(-e, e, o)); }
    return c;
  }
  float tooth = grid(q / U * 240.) * .6 + grid(q / U * 90.) * .4; vec3 t = base * (.975 + .05 * tooth);
  if (kind > 8.5 && kind < 9.5) return mix(c, base, smoothstep(-e, e, d));
  if (kind < 2.5) { t *= 1. - .1 * exp(-max(d, 0.) / (.008 * U)); return mix(c, lettered(t, q), smoothstep(-e, e, d + fuzz * U * frSoft * .25)); }
  if (kind < 3.5 || (kind > 9.5 && kind < 10.5)) { // the black edge of a negative carrier, printed with the picture
    bool peel = kind > 9.5; float w = (peel ? .02 + .05 * grid(q / U * 7. + 3.) : .012) * U * (.7 + frSoft * 1.6), r = fuzz * U * (peel ? 1.4 : .9) * (.3 + frSoft * 2.); vec3 ink = peel ? mix(vec3(.05, .035, .03), vec3(.3, .2, .13), smoothstep(.3, .8, grid(q / U * 16.)) * .6) : vec3(.035);
    float f = e + .004 * U; t = mix(ink, t, smoothstep(w - f, w + f, d + r)); return mix(c, t, smoothstep(-e, e, d + r * .25));
  }
  if (kind < 4.5) { // liquid emulsion, brushed on by hand
    vec2 a = abs(m) - b; bool side = a.x > a.y; float w = .03 + .24 * frSoft, wide = grid(vec2(q.y / U * 9., m.x > 0. ? 4. : 14.)), hair = grid(vec2(q.x / U * 2.5, q.y / U * 88.)); // strokes run from side to side
    d = side ? a.x + (wide * .75 + hair * .4 * (.4 + wide)) * w * U : a.y + ((grid(vec2(q.x / U * 2.2, m.y > 0. ? 3. : 8.)) - .3) * .4 + (grid(vec2(q.x / U * 14., q.y / U * 60.)) - .5) * .12) * w * U; if (!side) d = max(d, a.x + wide * .75 * w * U); float k = smoothstep(-.012 * U - e, .004 * U + e, d);
    c = mix(c, c * .72, smoothstep(-.05 * U, 0., d) * .55); return mix(c, t, k);
  }
  if (kind < 5.5) { // an old print with a cut, wavy edge
    vec2 a = abs(q - outer * .5) - outer * .5 + .022 * U; float along = a.x > a.y ? q.y : q.x, o = max(a.x, a.y) + (abs(fract(along / U * 13. + grid(vec2(along / U * 4., 2.))) - .5) * 2. * .026 + (grid(vec2(along / U * 60., 8.)) - .5) * .008) * U; t *= mix(vec3(1.), vec3(.9, .85, .74), .35 + .4 * smoothstep(-.09 * U, 0., o));
    c = mix(c, t * (1. - .16 * exp(-max(d, 0.) / (.005 * U))), smoothstep(-e, e, d)); return mix(c, back * (1. - .45 * exp(-max(o, 0.) / (.012 * U))), smoothstep(-e, e, o));
  }
  if (kind > 10.5) { // more papers
    vec2 a = abs(m) - b, z = abs(q - outer * .5) - outer * .5; float o = max(z.x, z.y), rim = 0.; vec3 r = mix(c, t, smoothstep(-e, e, d));
    if (kind < 11.5) { // a stamp: a row of half holes on every side, always a whole number of them
      bool v = z.x > z.y; float len = v ? outer.y : outer.x, at = v ? q.y : q.x, n = floor(len / (.066 * U) + .5), st = len / n; vec2 h = vec2(mod(at, st) - st * .5, o); float hole = .021 * U - length(h); r *= 1. - .1 * exp(-max(-hole, 0.) / (.004 * U)); return mix(r, back, smoothstep(-e, e, max(hole, o)));
    }
    if (kind < 12.5) { // four corners hold the print
      float edge = box(m, b, 0.); r = mix(r, r * .55, (1. - smoothstep(0., .02 * U, box(m - vec2(.004, .007) * U, b, 0.))) * smoothstep(-e, e, edge)); vec2 v = -a; float lip = .014 * U, k = max(v.x + v.y - .15 * U, -min(v.x, v.y) - lip);
      vec3 cc = mix(base * 1.5 + .055, base * .8, .25 * grid(q / U * 120.)); cc *= 1. + .35 * smoothstep(.012 * U, 0., abs(v.x + v.y - .137 * U)); r *= 1. - .35 * smoothstep(.02 * U, 0., k) * step(0., k) * step(edge, 0.); return mix(cc, r, smoothstep(-e, e, k));
    }
    if (kind < 13.5) { // gold lines on card
      vec3 gold = vec3(.66, .49, .22) * (.85 + .3 * grid(q / U * 26.)); float l1 = abs(d - .018 * U) - .0032 * U, l2 = abs(d - .029 * U) - .0012 * U; r = mix(gold, r, smoothstep(-e, e, min(l1, l2))); float c0 = box(q - outer * .5, outer * .5, .035 * U); r = mix(gold * 1.05, r, smoothstep(-e, e, -c0 - .008 * U)); r = lettered(r, q); return mix(r, back, smoothstep(-e, e, c0));
    }
    if (kind < 14.5) { // torn: the surface ends first, and the white fibres underneath go on a little
      float n = (grid(q / U * 9.) - .5) * .5 + (grid(q / U * 27. + 7.) - .5) * .3 + (grid(q / U * 90. + 3.) - .5) * .14, amp = (.03 + .07 * frSoft) * U, top = o + amp * .75 + n * amp * 1.5, low = top - (.006 + .03 * grid(q / U * 13. + 60.)) * U * (.6 + frSoft);
      r = mix(r, mix(vec3(1.), base, .25) * (.94 + .08 * grid(q / U * 160.)), smoothstep(-e, .004 * U + e, top)); r *= 1. - .16 * exp(-max(top, 0.) / (.003 * U)) * step(0., top); return mix(r, back, smoothstep(-e, .003 * U + e, low));
    }
    if (kind < 15.5) { // a bordered print held by two bits of tape
      float pr = box(m, b + .045 * U, .004 * U), sh = box(m - vec2(.006, .014) * U, b + .045 * U, 0.); vec3 page = t * (1. - .42 * (1. - smoothstep(-.01 * U, .04 * U, sh))); r = mix(mix(c, vec3(.965, .96, .945) * (.985 + .03 * tooth), smoothstep(-e, e, d)), page, smoothstep(-e, e, pr));
      for (int i = 0; i < 2; i++) { vec2 v = (m - (b + .045 * U) * (i == 0 ? vec2(-1., -1.) : vec2(1., 1.))) / U; float w = i == 0 ? -.72 : -.86; v = mat2(cos(w), -sin(w), sin(w), cos(w)) * v; vec2 q2 = abs(v) - vec2(.125 + .004 * (abs(fract(v.y * 90.) - .5) * 2.), .036); float k = max(q2.x, q2.y) * U; vec3 tape = mix(r, vec3(.9, .84, .66), .62) * (.94 + .1 * grid(v * vec2(18., 140.))); r *= 1. - .14 * (1. - smoothstep(0., .012 * U, k)) * step(0., k); r = mix(tape, r, smoothstep(-e, e, k)); }
      return r;
    }
    if (kind < 16.5) { // off the wall: a thin edge and a long soft shadow
      vec3 wall = base * (.97 + .05 * grid(q / U * 3.) + .02 * tooth); wall *= 1.03 - .13 * (q.y / outer.y); float s1 = box(m - vec2(.03, .055) * U, b, 0.), s2 = box(m - vec2(.006, .012) * U, b, 0.); wall *= 1. - .5 * (1. - smoothstep(-.03 * U, .085 * U, s1)); wall *= 1. - .45 * (1. - smoothstep(0., .022 * U, s2)); return mix(c, wall, smoothstep(-e, e, d));
    }
    if (kind < 17.5) { // iron plate
      float pour = d + (fuzz * 1.6 + (grid(q / U * 5. + 11.) - .5) * .05) * U * frSoft; vec3 iron = mix(vec3(.07, .06, .055), vec3(.23, .17, .12), smoothstep(.45, .9, grid(q / U * 11.)) * .55 + .12 * grid(q / U * 60.)); float cut = max(o, z.x + z.y + .07 * U); iron = mix(iron, vec3(.42, .3, .2), .5 * smoothstep(-.012 * U, 0., cut) * grid(q / U * 40.));
      c = mix(c, iron, .55 * smoothstep(-.09 * U, .01 * U, pour)); r = mix(c, iron, smoothstep(-.008 * U - e, .004 * U + e, pour)); return mix(r, back, smoothstep(-e, e, cut));
    }
    float neg = box(m, b + .02 * U, .004 * U); r = mix(mix(c, vec3(.03), smoothstep(-e, e, d + fuzz * U * frSoft * .4)), t, smoothstep(-e, e, neg)); r = mix(r, lettered(t, q), smoothstep(-e, e, neg)); // ringed in wax pencil
    vec2 wob = vec2(grid(vec2(m.y / U * 2.2, 3.)) - .5, grid(vec2(m.x / U * 2.2, 8.)) - .5) * .035 * U; float ring = abs(box(m + wob, b + .036 * U, .05 * U)) - (.0075 + .004 * grid(q / U * 6.)) * U, wax = smoothstep(.12, .42, grid(q / U * vec2(95., 95.)) + .25 * grid(q / U * 40.));
    return mix(vec3(.82, .11, .09), r, 1. - (1. - smoothstep(-e, .003 * U + e, ring)) * (.5 + .42 * wax));
  }
  float bevel = (kind < 6.5 ? .014 : .02) * U, shade = 1. - .5 * (1. - smoothstep(0., .045 * U, -box(m - vec2(.012, .016) * U, b, radius * U))) * smoothstep(-e, -e - .001 * U, d); c *= mix(1., shade, .8); vec2 a = abs(m) - b; bool dark = a.x > a.y ? m.x < 0. : m.y < 0.; // the opening is cut at an angle, so it catches light
  vec3 cut = (kind < 6.5 ? vec3(.97) : base) * (dark ? .78 : 1.02); vec3 r = mix(cut, t, smoothstep(bevel - e, bevel + e, d));
  if (kind < 6.5 && gate > .5) { float w = .05 * U; vec3 inner = mix(cut, luma(base) > .3 ? vec3(.13, .135, .145) : vec3(.8, .78, .73), smoothstep(bevel - e, bevel + e, d)); float d2 = d - w; vec3 wide = mix(cut, t, smoothstep(bevel * 1.4 - e, bevel * 1.4 + e, d2)); inner *= 1. - .4 * (1. - smoothstep(0., .03 * U, -box(m - vec2(.008, .012) * U, b + w, 0.))); r = mix(inner, wide, smoothstep(-e, e, d2)); }
  if (kind > 6.5) { float g = abs(box(m, b + .09 * U, radius * U * 1.6)); r *= 1. - .1 * (1. - smoothstep(.004 * U, .012 * U, g)); float o = box(q - outer * .5, outer * .5 - .02 * U, .1 * U); r = mix(r, back, smoothstep(-e, e, o)); }
  return mix(c, r, smoothstep(-e, e, d));
}
float line(float d, float w, float px){ return (1. - smoothstep(w, w + px * 1.15 + .00015, d)) * min(1., (w * 2. + px * .5) / px); } // thinner than a pixel means fainter, not broken
// Everything that can happen to film and prints. p: place, the long side is 1. at: the same, both sides 1. sd: which arrangement.
vec3 marked(vec3 c, vec2 p, vec2 at, float px, float sd){
  if (dmgAll <= 0.) return c; vec3 c0 = c; vec2 S = size / max(size.x, size.y); float big = mix(.55, 1.95, dmgSize); int sn = int(sd);
  if (uneven > 0.) { float n = grid(p * 2.1 / big + sd) * .62 + grid(p * 5.3 / big + sd * 1.7) * .38 - .5; c *= 1. + n * uneven * .75; c += vec3(.075, -.012, .055) * n * uneven + vec3(.07, .055, .035) * uneven * (.4 + n); }
  if (stain > 0.) for (int k = 0; k < 6; k++) if (float(k) < stain * 6. + .5) { // water dries from the middle and leaves its dirt at the edge
    ivec2 z = ivec2(k * 23 + sn * 41, 311 + k); vec2 d = p - vec2(cell(z), cell(z + 3)) * S; float R = mix(.05, .24, cell(z + 9)) * mix(.4, 1.7, stainSize) * mix(.7, 1.3, dmgSize), r = length(d) + (grid(p * 9. / big + float(k) * 7.) - .5) * R * .55 + (grid(p * 31. + float(k)) - .5) * R * .12, in1 = 1. - smoothstep(R - px, R + px * 2., r);
    if (in1 > 0.) { float rim = exp(-(R - r) / (R * .035 + .0006)) + .4 * exp(-abs(R * .8 - r) / (R * .03 + .0006)); vec3 dirt = mix(vec3(1.), hue(mix(.02, .8, stainHue)) * .55 + .22, .75); c = mix(c, c * dirt + vec3(.05, .04, .025), in1 * .3 * (.5 + .5 * stain)); c *= 1. - (1. - dirt * .55) * min(rim, 1.) * in1 * (.3 + .55 * stain); }
  }
  if (crack > 0.) { // the picture layer has dried out and split
    float n = mix(58., 12., crackSize) / mix(.8, 1.3, dmgSize); vec2 g = p * n + sd * 3.7 + (vec2(grid(p * n * 1.7), grid(p * n * 1.7 + 40.)) - .5) * .5, b = floor(g); float f1 = 9., f2 = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 i = ivec2(b) + ivec2(x, y); vec2 v = b + vec2(x, y) + vec2(cell(i), cell(i + 77)) - g; float d = dot(v, v); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
    float d = (sqrt(f2) - sqrt(f1)) / n * 1.15, here = smoothstep(1. - crack * 1.15, 1.25 - crack, mix(1., grid(p * 3.1 + sd * 2.), crackPatch)), w = .0009 * here * mix(.6, 1.6, dmgSize);
    c *= 1. - .3 * here * exp(-d / (.0025 + px)); c = mix(c, vec3(.9, .87, .8), line(d, w * (.1 + 1.5 * pow(grid(p * n * .7 + 9.), 2.)), px) * here * .85);
  }
  if (fold > 0.) for (int k = 0; k < 4; k++) if (float(k) < fold * 4. - .01) { // paper fibres show where it was bent
    ivec2 z = ivec2(k * 31 + sn * 53, 701 + k); float t = (k % 2 == 0 ? 0. : 1.5708) + (cell(z) - .5) * .34; vec2 dir = vec2(cos(t), sin(t)), nn = vec2(-dir.y, dir.x), o0 = S * (.5 + (vec2(cell(z + 5), cell(z + 8)) - .5) * .62); float d = dot(p - o0, nn) + (grid(vec2(dot(p, dir) * 14., float(k) * 9.)) - .5) * .004, al = dot(p, dir);
    c *= 1. + sign(d) * .13 * exp(-abs(d) / .02); float wear = smoothstep(.3, .75, grid(vec2(al * 60., float(k) * 5. + 2.)) * .6 + grid(p * 160.) * .4); c = mix(c, vec3(.93, .91, .86), line(abs(d), .0011 * big * (.3 + wear), px) * mix(.35, .95, wear));
    c = mix(c, vec3(.93, .91, .86), exp(-abs(d) / (.0045 * big)) * step(.66, grid(p * 210.)) * .55);
  }
  if (worn > 0.) { vec2 b = min(at, 1. - at) * S; float d = min(b.x, b.y), co = length(max(.09 - b, 0.)), n = grid(p * 11. + sd) * .5 + grid(p * 37. + sd) * .2 + grid(p * 120.) * .16 + grid(p * 330.) * .14, k = (worn * .034 * big + co * worn * .8) * (n * 1.7 - .25) - d; float m = smoothstep(-px, px * 2. + .0012, k); c = mix(c, c * .82 + .13, smoothstep(-.02, 0., k) * worn * .6); c = mix(c, vec3(.93, .9, .84) * (.94 + .09 * grid(p * 180.)), m); }
  if (finger > 0.) for (int k = 0; k < 4; k++) if (float(k) < finger * 4. - .01) {
    ivec2 z = ivec2(k * 47 + sn * 19, 907 + k); vec2 d = p - (vec2(cell(z), cell(z + 4)) * .8 + .1) * S; float t = (cell(z + 6) - .5) * 1.8, R = mix(.045, .15, fingerSize) * mix(.8, 1.25, dmgSize); d = mat2(cos(t), -sin(t), sin(t), cos(t)) * d / R; if (abs(d.x) < 1.2 && abs(d.y) < 1.5) {
      vec2 u = vec2(d.x, d.y * .72 + d.x * d.x * .28); float body = 1. - smoothstep(.62, .98, length(vec2(d.x * 1.12, d.y * .82)) + (grid(d * 3. + float(k) * 5.) - .5) * .35), r = length(u - vec2(.04, .12)) + (grid(d * 2.2 + float(k) * 3.) - .5) * .16; float seen = smoothstep(2.4, .8, px / R * 13. * 3.1), ridge = mix(.45, smoothstep(.2, .75, .5 + .5 * sin(r * 13. * 6.283)), seen); float print = body * ridge * (.35 + .65 * grid(d * 7. + 20.)); c = mix(c, c * .86 + .17, print * .75); }
  }
  if (leak > 0.) { // light got in at the side of the camera
    float t = leakSide * 6.28318; vec2 dir = vec2(cos(t), sin(t)), q = at - .5; float edge = .5 * (abs(dir.x) + abs(dir.y)), d = edge + dot(q, dir), al = dot(q, vec2(-dir.y, dir.x)); float w = mix(.08, .75, leakWide) * (.55 + .9 * grid(vec2(al * 3.1, sd * 1.3)) * .8 + .25 * grid(vec2(al * 9., sd)));
    float k = exp(-d / (w * .42)) * (1. - smoothstep(w * .8, w * 1.5, d)); vec3 g = hue(leakHue) * k * 1.5 + hue(leakHue + .045) * k * k * 1.1 + vec3(1., .93, .75) * pow(k, 5.) * .9; c = 1. - (1. - c) * exp(-g * leak * 1.7);
  }
  if (burn > 0.) { // the first or last picture on the roll, half lit while loading
    float t = burnSide * 6.28318; vec2 dir = vec2(cos(t), sin(t)), q = at - .5; float edge = .5 * (abs(dir.x) + abs(dir.y)), d = edge + dot(q, dir), al = dot(q, vec2(-dir.y, dir.x)), w = burn * .72 + ((grid(vec2(al * 4., sd)) - .5) * .5 + (grid(vec2(al * 17., sd + 4.)) - .5) * .22 + (grid(vec2(al * 60., sd + 9.)) - .5) * .03) * burnRough * .5 * min(1., burn * 4.);
    c = 1. - (1. - c) * (1. - vec3(1., .42, .1) * .9 * exp(-max(d - w, 0.) / .045)); c = mix(c, vec3(1., .8, .45), smoothstep(.02, -.03, d - w)); c = mix(c, vec3(1., .975, .92), smoothstep(-.015, -.09, d - w));
  }
  if (dust > 0.) for (int k = 0; k < 4; k++) { // specks have corners, and small ones are far more common
    float n = k == 0 ? 8. : k == 1 ? 19. : k == 2 ? 43. : 96.; vec2 g = p * n + float(k) * 13. + sd * 7.13; ivec2 z = ivec2(floor(g)) + sn * 131; float h = cell(z), much = k == 0 ? .12 : k == 1 ? .22 : k == 2 ? .15 + .3 * dustFine : .55 * dustFine;
    if (h > 1. - dust * much) { vec2 q = fract(g) - vec2(cell(z + 57), cell(z + 91)) * .6 - .2; float a = atan(q.y, q.x), r = mix(.018, .11, pow(cell(z + 23), 2.5)) * big * mix(.6, 1.8, dustSize) * (.5 + grid(vec2(cos(a), sin(a)) * 2.6 + h * 90.)), t = cell(z + 7) * 3.14; q = mat2(cos(t), -sin(t), sin(t), cos(t)) * q; float d = length(q * vec2(1., mix(1., 2.4, cell(z + 9)))), v = (1. - smoothstep(r - px * n * .5, r + px * n * .8 + .006, d)) * min(1., r / (px * n) + .15); bool dark = cell(z + 3) < dustDark; c = mix(c, dark ? c * .12 : vec3(.95, .945, .92), v * mix(.45, .97, cell(z + 11))); }
  }
  if (hairs > 0.) for (int k = 0; k < 14; k++) if (float(k) < hairs * 14. - .01) { // a hair is one long, easy bend, thinner at its ends
    ivec2 z = ivec2(k * 17 + sn * 71, 5 + k); float len = mix(.03, .34, hairLen) * mix(.55, 1.45, cell(z + 13)) * mix(.75, 1.35, dmgSize), hlf = clamp(mix(.12, 3.4, hairCurl) * mix(.3, 1.2, cell(z + 21)), .08, 3.05), R = len / (2. * hlf), t = cell(z + 9) * 6.283; vec2 o0 = vec2(cell(z), cell(z + 3)) * S - vec2(cos(t), sin(t)) * R, d = p - o0; float rr = length(d);
    if (abs(rr - R) < len * .3 + .004) { float a = mod(atan(d.y, d.x) - t + 9.42478, 6.28318) - 3.14159, u = a / hlf, wob = (sin(u * 1.9 + cell(z + 41) * 6.3) * .075 + sin(u * 3.7 + cell(z + 43) * 6.3) * .03 * cell(z + 47) + sin(u * 8.3 + cell(z + 53) * 6.3) * .006) * len, w = mix(.00028, .0016, hairThick) * mix(.7, 1.3, cell(z + 29)) * (1. - .75 * u * u), e = abs(rr - R - wob * (1. - u * u * .3));
      if (abs(u) < 1.) { bool dark = cell(z + 33) < hairDark; float v = line(e, w, px); c = mix(c, dark ? c * .1 : vec3(.95, .94, .91), v * mix(.6, .95, cell(z + 37))); } }
  }
  if (scratch > 0.) for (int k = 0; k < 18; k++) if (float(k) < scratch * 18. - .01) { // some are deep, most only touch the surface. They wander a little and often come in pairs
    ivec2 z = ivec2(k * 29 + sn * 37, 77 + k); float t = scrTilt * .9 + (cell(z + 2) - .5) * .03; vec2 q = p - S * .5; q = vec2(q.x * cos(t) + q.y * sin(t), q.y * cos(t) - q.x * sin(t)); float x = (cell(z) - .5) * (S.x + abs(scrTilt) * .5), y0 = (cell(z + 5) - .5) * S.y, len = mix(.08, 2.2, scrLen * scrLen) * mix(.4, 1.3, cell(z + 8)), deep = pow(cell(z + 15), 2.2), w = mix(.0002, .0012, scrThick) * mix(.5, 1.5, deep) * mix(.7, 1.4, dmgSize);
    float dx = abs(q.x - x - (grid(vec2(q.y * 3.2, float(k) * 7.)) - .5) * .007 - (grid(vec2(q.y * 19., float(k) * 3.)) - .5) * .0009); if (cell(z + 25) > .62) dx = min(dx, abs(dx - .0045 * (.5 + cell(z + 27)))); if (dx < .004) { float al = abs(q.y - y0) / (len * .5), run = grid(vec2(q.y * 13. + 5., float(k) * 11.)) * .65 + grid(vec2(q.y * 47., float(k) * 5.)) * .35, on = mix(1., smoothstep(scrBreak * .62, scrBreak * .62 + .16, run), step(.01, scrBreak)); // breaks have soft ends and uneven lengths
      float v = line(dx, w * (.6 + .8 * run), px) * (1. - smoothstep(.7, 1., al)) * on; c = mix(c, cell(z + 19) < scrCol ? (deep > .4 ? vec3(.55, .9, .6) : vec3(.45, .72, .95)) : vec3(.95, .955, .92), v * mix(.28, .95, deep)); }
  }
  float keep = dmgMid * (1. - smoothstep(.35, .95, length((at - .5) * 2.))); return mix(c0, c, dmgAll * (1. - keep));
}
void main(){
  float L = max(size.x, size.y); vec2 p = uv * size / L; float px = max(length(dFdx(p)), length(dFdy(p))), kk = 0.; // the long side is 1
  vec2 q = (uv - sheet.xy) / sheet.zw; if (turned > .5) q = vec2(1. - q.y, q.x); q *= outer; float fq = max(length(dFdx(q)), length(dFdy(q))); vec2 at = uv;
  if (pitch > 0.) { kk = floor((q.x - opening.x - opening.z * .5) / pitch + .5); if (turned > .5) at.y += kk * pitch / outer.x * sheet.w; else at.x -= kk * pitch / outer.x * sheet.z; p = at * size / L; } // the same picture again, on both sides
  vec3 c = kk == 0. ? texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb : textureLod(next, at, 0.).rgb; o = vec4(c, 1.); bool in_ = at.x >= 0. && at.y >= 0. && at.x <= 1. && at.y <= 1.; if (!in_ && frame < .5) return;
  if (in_) {
  if (hal > 0. || bloom > 0.) {
    vec4 a = big(g0, at), b = big(g1, at), d = big(g2, at), e = big(g3, at);
    if (hal > 0.) { // light bounces off the back of the film and comes back red around bright edges, not on them
      float s = halSize * 2., n = s < 1. ? mix(a.a, b.a, s) : mix(b.a, d.a, s - 1.), here = smoothstep(.3, .95, luma(c)); vec3 t = mix(vec3(1.), hue(halHue), halSat);
      n = 1. - exp(-n * 3.2); vec3 h = t * n * (1. - here * .85) * .95 + t * (1. - exp(-mix(d.a, e.a, .6) * 4.)) * halWide * .42 * (1. - here * .5); c = 1. - (1. - c) * (1. - clamp(h * hal * .85, 0., .95));
    }
    if (bloom > 0.) {
      float s = bloomSize * 2.; vec3 g = s < 1. ? mix(b.rgb * .7 + d.rgb * .5, d.rgb * .7 + e.rgb * .5, s) : mix(d.rgb * .7 + e.rgb * .5, e.rgb * 1.2, s - 1.); g *= vec3(1. + bloomWarm * .35, 1., 1. - bloomWarm * .45);
      g = (1. - exp(-g * 3.4)) * .68; vec3 n = 1. - (1. - c) * (1. - clamp(g * bloom, 0., .92)); float haze = luma(1. - exp(-e.rgb * 3.)) * bloom * .34 * bloomKeep; c = max(vec3(0.), (n - haze) / (1. - haze));
    }
  }
  if (hasLut > 0.) c = texture(lut, clamp(c, 0., 1.) * (lutN - 1.) / lutN + .5 / lutN).rgb;
  if (fg > 0.) {
    float n = gauge < .5 ? 520. : gauge < 1.5 ? 900. : gauge < 2.5 ? 1500. : 2600.; n *= exp2((.5 - fgSize) * 1.8); vec2 q = p * n + kk * 571.;
    float foot = px * n, fine = min(1., 1.35 / max(foot, .001)), y = luma(c); // seen from far away grain evens out
    float w = mix(mix(fgShadow, fgMid, smoothstep(.05, .45, y)), fgHigh, smoothstep(.5, .95, y)), g = grainy(q, fgSoft); vec3 k = vec3(grainy(q + 211., fgSoft), grainy(q + 431., fgSoft), grainy(q + 673., fgSoft));
    vec3 t = mix(vec3(g), k, fgCol * .75) * mix(1., .7, fgSoft) * (gauge < .5 ? 1.25 : gauge < 1.5 ? 1.1 : 1.); t *= 1. + fgClump * 2.4 * (grid(q * .085) - .42); c += t * fg * w * fine * .62 * (.22 + 1.6 * sqrt(max(y, 0.)) * (1. - y * .75));
  }
  c = marked(c, p, at, px, seed + kk * 37.);
  }
  if (frame > .5) c = framed(c, q, fq, kk);
  o = vec4(clamp(c + (hash(uv * 733. + .11) - .5) / 255., 0., 1.), 1.);
}`;

export const EFFECT = HEAD + EMIT + `
uniform sampler2D under, tex, mask, photo, scene;
uniform float wet;        // 1: water. Red and green say which way a drop bends the view, blue is its shading
uniform float whole;      // 1: behind a person, the photo's tone changes right up to their outline, so no rim is left
uniform float live, level; // live: sun rays, lit by the bright parts of the photo
uniform float opacity, scale, angle, hue, sat, bright, blur, cover, adapt;
uniform vec2 pos, pivot, mirror; // pos: the source in the photo. pivot: the same point in the effect.
uniform ivec2 edge;       // across, down: 0 nothing, 3 carry the edge on, 4 repeat exactly, 5 always covers the photo
uniform int blend;
vec3 turn(vec3 c, float a){ const vec3 k = vec3(.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)); }
vec4 pick(vec2 t, vec2 gx, vec2 gy, float far){
  if (far > 0.) return textureLod(tex, t, max(log2(1. + far * 120.), log2(max(length(gx), length(gy)) * float(textureSize(tex, 0).y) + 1e-6)));
  if (blur <= .001) return textureGrad(tex, t, gx, gy);
  float r = blur * blur * .12, lod = max(0., log2(r * float(textureSize(tex, 0).y) * .38));
  vec4 s = textureLod(tex, t, lod) * 1.5; float w = 1.5;
  for (int i = 0; i < 24; i++) {
    float f = sqrt((float(i) + .5) / 24.), a = float(i) * 2.39996, g = exp(-2. * f * f);
    s += textureLod(tex, t + vec2(cos(a) * 1.3333, sin(a)) * f * r, lod) * g; w += g;
  }
  return s / w;
}
// What there is at any point, also past the picture's own border. Nothing is ever mirrored, so its direction never changes.
vec4 field(vec2 t){
  vec2 gx = dFdx(t), gy = dFdy(t), past = max(max(-t, t - 1.), 0.);
  if (edge.x == 0 && (past.x > 0. || past.y > 0.)) return vec4(0., 0., 0., 1.);
  float far = max(edge.x == 3 ? past.x : 0., edge.y == 3 ? past.y : 0.);
  return pick(vec2(edge.x == 4 ? fract(t.x) : clamp(t.x, .004, .996), edge.y == 4 ? fract(t.y) : clamp(t.y, .004, .996)), gx, gy, far);
}
void main(){
  vec3 b = texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) { o = vec4(b, 1.); return; }
  float asp = size.x / size.y, cs = cos(angle), sn = sin(angle);
  vec2 p = (uv - pos) * vec2(asp, 1.);
  p = vec2(p.x * cs + p.y * sn, -p.x * sn + p.y * cs) / (cover * scale);
  vec2 t = p * mirror / vec2(.75, 1.) + pivot;
  float k = opacity * texture(mask, uv).r;
  vec4 s = field(t);
  float a = s.a; vec3 c = a > 0. ? s.rgb / a : vec3(0.);
  if (wet > .5) { // a drop is a tiny lens: it shows the scene behind it small and upside down
    // Many nearby readings are averaged. One alone is too coarse, and leaves ragged lines inside a big drop.
    vec2 g = vec2(textureSize(tex, 0)), dx = dFdx(t) * g, dy = dFdy(t) * g; vec4 m = vec4(0.);
    float at = max(log2(g.y / 4096.) + 1.6, .5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-6));
    for (int i = 0; i < 16; i++) { float f = sqrt((float(i) + .5) / 16.), h = float(i) * 2.39996; m += textureLod(tex, fract(t) + vec2(cos(h) * 1.3333, sin(h)) * f * .0022, at); }
    vec2 n = (m.a > .01 ? m.xy / m.a * 2. - 1. : c.xy * 2. - 1.) * mirror; n = vec2(n.x * cs - n.y * sn, n.x * sn + n.y * cs) / vec2(asp, 1.);
    vec2 q = uv - n * .24; q = 1. - abs(1. - abs(q)); float s = c.z * 2. - 1.;
    c = texture(scene, q, 1.).rgb * (1.04 + 1.15 * min(s, 0.)) + max(s, 0.) * .95;
  }
  if (hue != 0.) c = clamp(turn(c, hue), 0., 1.);
  c = mix(vec3(luma(c)), c, sat);
  if (live > .5) { vec3 e = emitted(photo, uv, pos, level, .42 * scale, .35); c *= 1. - exp(-e * 11.); c *= 1.5; }
  // Light can't show against something already bright. So the brightest tones of the photo are eased down a little, the way
  // a real sky dulls behind rain. This looks at each point by itself: a local average would leave a glowing rim around people.
  vec3 under2 = b;
  if (adapt > 0. && (blend == 0 || blend == 3)) {
    float l = luma(b), near = luma(textureLod(photo, uv, log2(max(size.x, size.y) / 24.)).rgb), halo = 0.;
    float day = smoothstep(.34, .78, l) * (1. - .55 * smoothstep(.8, 1., l));     // lamps and the sun stay brighter
    if (edge.x != 0) b *= 1. - adapt * day * .24 * opacity * (whole > .5 ? smoothstep(0., .4, texture(mask, uv).r) : texture(mask, uv).r);
    if (edge.x != 0 || (t.x >= 0. && t.y >= 0. && t.x <= 1. && t.y <= 1.)) halo = max(luma(textureLod(tex, t, log2(float(textureSize(tex, 0).y) / 90.)).rgb), luma(c) * .5);
    if (live > .5) halo = luma(c);
    under2 = b * (1. - adapt * day * min((edge.x == 0 ? 1.1 : 1.7) * halo, edge.x == 0 ? .3 : .4));
    // Thin things, such as rain and stars, are lifted most. Clouds of light need little, and nothing is pushed into flat white.
    c = 1. - pow(1. - min(c, 1.), vec3(1. + adapt * smoothstep(.32, .8, near) * (edge.x == 0 ? .7 : 1.6) * (1. - .8 * smoothstep(.1, .45, halo))));
  }
  vec3 r;
  if (blend == 1) { c = clamp(1. - (1. - c) * bright, 0., 1.); r = b * c; }                       // multiply
  else {
    c = bright > 1. ? 1. - pow(1. - min(c, 1.), vec3(bright)) : c * bright;
    if (blend == 0) r = 1. - (1. - under2) * (1. - c);                                                 // screen
    else if (blend == 2) r = c;                                                                   // normal
    else if (blend == 3) r = min(under2 + c, 1.);                                                      // add
    else if (blend == 4) r = mix(2. * b * c, 1. - 2. * (1. - b) * (1. - c), step(.5, b));         // overlay
    else r = mix(b - (1. - 2. * c) * b * (1. - b), b + (2. * c - 1.) * (sqrt(b) - b), step(.5, c)); // soft light
  }
  o = vec4(mix(b, r, k * a), 1.);
}`;

export const LIGHT = HEAD + EMIT + `
uniform sampler2D under, photo, mask;
uniform vec2 light, aim;
uniform vec3 colour;
uniform float mode, opacity, volume, reach, spread, soft, haze, dust, behind, dim, level, hand; // hand: -1 once the photo has been flipped
// Whole-number arithmetic, so neighbouring cells always agree. Rounding on phone chips used to leave straight seams in the haze.
float cell(ivec2 i){ uvec2 q = uvec2(i + 32768) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; n ^= n >> 15; return float(n >> 8) / 16777215.; }
float noise(vec2 p){
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(cell(i), cell(i + ivec2(1, 0)), f.x), mix(cell(i + ivec2(0, 1)), cell(i + ivec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
void main(){
  vec3 base = texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) { o = vec4(base, 1.); return; }
  vec2 k = vec2(size.x / size.y, 1.) * unit, p = uv * k, l = light * k, dir = normalize(aim * k - l + 1e-5);
  vec2 d = p - l;
  float dist = length(d), along = dot(d, dir), side = abs(dot(d, vec2(-dir.y, dir.x)));
  float ang = atan(dot(d, vec2(-dir.y, dir.x)), along) * hand;
  float r = mix(.12, 1.8, reach), shape, land = 0.; vec3 own = vec3(1.);                    // 1. the shape of the light
  if (mode < .5) {
    vec2 a = vec2(cos(ang), sin(ang));
    float streak = noise(a * 9. + 3.) * .6 + noise(a * 24. + 9.) * .4;
    streak = mix(.55 + .75 * smoothstep(.3, .75, streak), 1., soft);   // fine shafts inside the light
    float wide = mix(.25, 3.3, spread), aimed = spread > .97 ? 1. : 1. - smoothstep(wide * .6, wide, abs(ang));
    vec3 e = emitted(photo, uv, light, level, r * .55, soft); shape = 1.; own = e * 9. * streak * aimed;
  } else if (mode < 1.5) {
    // A cone that is bright and narrow at the lamp, then widens, thins out and melts at its sides. It lands at the second handle.
    float far = max(length(aim * k - l), .06), open = tan(mix(.04, .9, spread)) * pow(min(1., .85 / far), .8), a = max(along, 0.), w = .012 + a * open, q = side / w;
    float cone = exp(-pow(q, mix(4.5, 1.7, soft))) * smoothstep(-.015, .05, along) * (1. - smoothstep(far * .85, far * (1.1 + 1.3 * reach), along));
    float n = dot(d, vec2(-dir.y, dir.x)) / w * hand, shaft = noise(vec2(n * 2.6 + 40., 7.)) * .6 + noise(vec2(n * 7. + 90., 3.)) * .4;
    shape = cone * pow(.07 / (w + .058), .42) * mix(.5 + shaft, 1., .45 + .5 * soft) + .55 * exp(-dist * 26.) + .22 * exp(-dist * 9.);
    vec2 t = (p - aim * k) / (.03 + (.012 + far * open) * vec2(1.3, .62));                 // the pool of light where it lands
    land = exp(-dot(t, t) * 1.15) + cone * .38;
  } else shape = exp(-pow(dist / (r * mix(.25, 1., spread)), mix(1.7, .9, soft)) * 2.);
  float block = 1.;                                          // 2. dark parts of the photo block it
  if (behind > 0. && mode > .5) {
    float open = 0., sum = 0., w = 1., j = hash(uv * 917.); int many = min(48, int(steps) * 2 / 3); // half as many while a slow phone is dragging
    for (int i = 0; i < many; i++) {
      vec2 q = mix(uv, light, (float(i) + j) / float(many));
      float inside = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
      open += mix(1., smoothstep(.18, .62, luma(textureLod(photo, clamp(q, 0., 1.), 2.).rgb)), inside) * w; sum += w; w *= .985;
    }
    open /= sum;
    block = mix(1., open * open * 1.5 * mix(.35, 1., smoothstep(.1, .5, luma(base))), behind);
  }
  float air = mode > .5 && mode < 1.5 ? mix(1., .45 + 1.1 * fbm(p * 2.6 + dir * 2.), haze) : mix(1., fbm(p * 3.2 + dir * 2.) * 1.9, haze);  // 3. uneven haze and floating dust
  vec2 g = p * 46., c = floor(g); float h = hash(c);
  vec2 f = fract(g) - .5 - .35 * vec2(hash(c + 3.) - .5, hash(c + 7.) - .5) * 2.;
  float mote = step(.72, h) * (1. - smoothstep(0., .02 + .13 * fract(h * 57.), length(f))) * fract(h * 91.);
  float v = shape * block * air * volume * (mode > .5 && mode < 1.5 ? 1.05 : 1.6); land *= block * volume;
  vec3 lamp = colour * own; float glow = v * luma(own);
  vec3 beam = 1. - exp(-lamp * v - colour * mote * dust * min(glow * 3., 1.2));
  // Darkening the room leaves windows, lamps and sky glowing. Where the light falls, the photo comes back, lit by it.
  float dark = 1. - dim * .75 * (1. - .75 * smoothstep(.68, 1., luma(base)));
  vec3 scene = base * mix(dark, 1., min(land * 1.1, 1.)) * (1. + colour * (land * .75 + (land > 0. ? 0. : min(glow, 1.5) * .35)));
  scene = mix(scene, 1. - exp(-scene * 1.6), smoothstep(.6, 1.4, max(scene.r, max(scene.g, scene.b)))); scene = clamp(scene, 0., 1.);
  vec3 lit = 1. - (1. - scene) * (1. - beam);
  o = vec4(mix(base, lit, opacity * texture(mask, uv).r), 1.);
}`;

// Fills the space around the photo with a soft, dim echo of the photo itself.
export const AMBIENT = HEAD + `
uniform sampler2D under, photo;
void main(){
  if (uv.x >= 0. && uv.y >= 0. && uv.x <= 1. && uv.y <= 1.) { o = vec4(texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb, 1.); return; }
  float lod = log2(max(size.x, size.y) / 20.); vec3 s = vec3(0.);
  for (int i = 0; i < 16; i++) {
    float f = sqrt((float(i) + .5) / 16.), a = float(i) * 2.39996;
    vec2 q = uv + vec2(cos(a), sin(a)) * f * .11; q = 1. - abs(1. - mod(q, 2.));
    s += textureLod(photo, q, lod).rgb;
  }
  o = vec4(s / 16. * .42 + vec3(.032, .036, .042), 1.);
}`;

// Liquid glass. Each panel bends, blurs and tints what is behind it, with a lit rim.
// The photo on a plain surround (#171717, the same as the page), so nothing tints the colours being edited.
export const SHOW = HEAD + `
uniform sampler2D under, was; uniform float mixed, monitor; uniform vec4 sheet, old, oldSheet; // the photo, or the frame it sits in; and where the picture before this one was
const vec3 GROUND = vec3(23.) / 255.;
bool within(vec4 r){ vec2 s = (uv - r.xy) / r.zw; return s.x >= 0. && s.y >= 0. && s.x <= 1. && s.y <= 1.; }
void main(){
  bool in_ = within(sheet); if (!in_ && (mixed >= 1. || !within(oldSheet))) { o = vec4(GROUND, 1.); return; }
  vec3 c = in_ ? texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb : GROUND;
  if (mixed < 1.) { vec2 q = (uv - old.xy) / old.zw; q.y = 1. - q.y; vec3 w = within(oldSheet) && q.x >= 0. && q.y >= 0. && q.x <= 1. && q.y <= 1. ? textureLod(was, q, 0.).rgb : GROUND; c = mix(w, c, mixed); }
  if (monitor > 1.5) { // false colours: one for each step of brightness
    float l = luma(c); vec3 g = vec3(l * .8 + .06);
    c = l < .015 ? vec3(.42, .1, .6) : l < .07 ? vec3(.1, .25, .85) : l < .16 ? vec3(.1, .6, .75) : l > .38 && l < .46 ? vec3(.2, .7, .3) : l > .54 && l < .64 ? vec3(.95, .6, .66) : l > .985 ? vec3(.9, .08, .1) : l > .93 ? vec3(.98, .5, .1) : l > .82 ? vec3(.97, .87, .2) : g;
  } else if (monitor > .5) { float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)); if (hi > .995) c = vec3(1., .16, .2); else if (hi < .012 || (lo < .004 && hi < .05)) c = vec3(.15, .4, 1.); }
  o = vec4(c + (hash(uv * 511. + .37) - .5) / 255., 1.);
}`;
