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
vec3 emitted(sampler2D pic, vec2 from, vec2 source, float level, float far, float softness){
  vec2 k = vec2(size.x / size.y, 1.); float path = length((source - from) * k), sum = 0.; vec3 s = vec3(0.);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));   // even, fine-grained offset
  float lod = log2(max(size.x, size.y) / 900.) + mix(.6, 2.6, softness);
  for (int i = 0; i < steps; i++) {
    float t = (float(i) + j) / float(steps); t *= t;                                              // closer samples near the point
    vec2 q = mix(from, source, t); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) continue;
    vec3 c = textureLod(pic, q, lod).rgb;
    float w = exp(-t * path / far) * 2. * sqrt(t) * path;
    s += c * smoothstep(level - .05, level + .09, luma(c)) * w;
  }
  return s / float(steps);
}
`;

export const BASE = HEAD + `
uniform sampler2D photo;
uniform float exposure, contrast, highlights, shadows, warmth, tint, saturation, fade, vignette, grain, sharpen;
void main(){
  vec3 c = texture(photo, uv).rgb;
  if (sharpen > 0.) {
    vec2 d = 1.2 / size;
    vec3 n = texture(photo, uv + vec2(d.x, 0.)).rgb + texture(photo, uv - vec2(d.x, 0.)).rgb
           + texture(photo, uv + vec2(0., d.y)).rgb + texture(photo, uv - vec2(0., d.y)).rgb;
    c += (c - n * .25) * sharpen * 1.6;
  }
  c = max(c, 0.) * exp2(exposure * 1.6);
  float l = luma(c);
  c += c * (highlights * .55) * smoothstep(.35, 1., l);
  c += (shadows * .32) * (1. - smoothstep(0., .55, l)) * (.25 + c);
  c *= vec3(1. + warmth * .16, 1. - tint * .10, 1. - warmth * .18);
  c = mix(vec3(.5), c, 1. + contrast * (contrast > 0. ? .8 : .6));
  c = mix(vec3(luma(c)), c, 1. + saturation);
  c = c * (1. - fade * .28) + fade * .13;
  vec2 q = (uv - .5) * 2.;
  c *= 1. - vignette * .75 * smoothstep(.35, 1.75, dot(q, q));
  if (grain > 0.) {
    vec2 g = floor(uv * size * 1400. / max(size.x, size.y));
    c += (hash(g + .5) + hash(g * 1.7 + 9.) - 1.) * grain * .22 * (1. - .5 * luma(c));
  }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

export const EFFECT = HEAD + EMIT + `
uniform sampler2D under, tex, mask, photo, scene;
uniform float wet;        // 1: water. Red and green say which way a drop bends the view, blue is its shading
uniform float live, level; // live: sun rays, lit by the bright parts of the photo
uniform float opacity, scale, angle, hue, sat, bright, blur, cover, adapt;
uniform vec2 pos, pivot, mirror; // pos: the source in the photo. pivot: the same point in the effect.
uniform ivec2 edge;       // across, down: 0 nothing, 1 repeat, 2 mirror, 3 carry the edge on, 4 repeat exactly
uniform int blend;
vec3 turn(vec3 c, float a){ const vec3 k = vec3(.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)); }
vec4 pick(vec2 t, vec2 gx, vec2 gy, float far){
  if (far > 0.) return textureLod(tex, t, 3. + log2(1. + far * 60.));
  if (blur <= .001) return textureGrad(tex, t, gx, gy);
  float r = blur * blur * .12, lod = max(0., log2(r * float(textureSize(tex, 0).y) * .38));
  vec4 s = textureLod(tex, t, lod) * 1.5; float w = 1.5;
  for (int i = 0; i < 24; i++) {
    float f = sqrt((float(i) + .5) / 24.), a = float(i) * 2.39996, g = exp(-2. * f * f);
    s += textureLod(tex, t + vec2(cos(a) * 1.3333, sin(a)) * f * r, lod) * g; w += g;
  }
  return s / w;
}
// Repeats the picture without a seam: just past a border, its mirror image melts into the next copy.
// x = main position, y = mirrored position, z = how much of the mirror to use.
vec3 along(float u, int mode){
  if (mode == 4) return vec3(fract(u), 0., 0.);
  if (mode != 1 || (u >= 0. && u <= 1.)) return vec3(u, u, 0.);
  float f = fract(u); return vec3(f, 1. - f, 1. - smoothstep(0., .24, u > 1. ? f : 1. - f));
}
vec4 field(vec2 t){
  vec2 gx = dFdx(t), gy = dFdy(t), out2 = max(max(-t, t - 1.), 0.);
  if (edge.x == 0 && (out2.x > 0. || out2.y > 0.)) return vec4(0., 0., 0., 1.);
  if (edge.x == 3) return pick(clamp(t, .02, .98), gx, gy, max(out2.x, out2.y));
  vec3 a = along(t.x, edge.x), b = along(t.y, edge.y);
  vec4 s = vec4(0.);
  float w = (1. - a.z) * (1. - b.z); if (w > .002) s += w * pick(vec2(a.x, b.x), gx, gy, 0.);
  w = a.z * (1. - b.z); if (w > .002) s += w * pick(vec2(a.y, b.x), gx, gy, 0.);
  w = (1. - a.z) * b.z; if (w > .002) s += w * pick(vec2(a.x, b.y), gx, gy, 0.);
  w = a.z * b.z; if (w > .002) s += w * pick(vec2(a.y, b.y), gx, gy, 0.);
  return s;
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
  // Light can't show against something already bright. So where the photo is bright, it is shaded a
  // little around the effect, the way a real sky dulls behind rain or a flare.
  vec3 under2 = b;
  if (adapt > 0. && (blend == 0 || blend == 3)) {
    float near = luma(textureLod(photo, uv, log2(max(size.x, size.y) / 24.)).rgb), halo = 0.;
    float day = smoothstep(.32, .8, near) * (1. - smoothstep(.05, .2, luma(texture(photo, uv).rgb) - near));   // the sun and lamps keep their own light
    if (edge.x != 0 || (t.x >= 0. && t.y >= 0. && t.x <= 1. && t.y <= 1.)) halo = max(luma(textureLod(tex, t, log2(float(textureSize(tex, 0).y) / 90.)).rgb), luma(c) * .5);
    if (live > .5) halo = luma(c);
    under2 = b * (1. - adapt * day * (edge.x == 0 ? min(1.1 * halo, .3) : min(.26 + 1.9 * halo, .62)));
    c *= 1. + adapt * day * (edge.x == 0 ? .7 : 1.6);
  }
  vec3 r;
  if (blend == 1) { c = clamp(1. - (1. - c) * bright, 0., 1.); r = b * c; }                       // multiply
  else {
    c = min(c * bright, 1.);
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
uniform float mode, opacity, volume, reach, spread, soft, haze, dust, behind, dim, level;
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
  vec2 k = vec2(size.x / size.y, 1.), p = uv * k, l = light * k, dir = normalize(aim * k - l + 1e-5);
  vec2 d = p - l;
  float dist = length(d), along = dot(d, dir), side = abs(dot(d, vec2(-dir.y, dir.x)));
  float ang = atan(dot(d, vec2(-dir.y, dir.x)), along);
  float r = mix(.12, 1.8, reach), shape, land = 0.; vec3 own = vec3(1.);                    // 1. the shape of the light
  if (mode < .5) {
    vec2 a = vec2(cos(ang), sin(ang));
    float streak = noise(a * 9. + 3.) * .6 + noise(a * 24. + 9.) * .4;
    streak = mix(.55 + .75 * smoothstep(.3, .75, streak), 1., soft);   // fine shafts inside the light
    float wide = mix(.25, 3.3, spread), aimed = spread > .97 ? 1. : 1. - smoothstep(wide * .6, wide, abs(ang));
    vec3 e = emitted(photo, uv, light, level, r * .55, soft); shape = 1.; own = e * 9. * streak * aimed;
  } else if (mode < 1.5) {
    // A cone that is bright and narrow at the lamp, then widens, thins out and melts at its sides. It lands at the second handle.
    float open = tan(mix(.04, .9, spread)), far = max(length(aim * k - l), .06), a = max(along, 0.), w = .012 + a * open, q = side / w;
    float cone = exp(-pow(q, mix(4.5, 1.7, soft))) * smoothstep(-.015, .05, along) * (1. - smoothstep(far * .85, far * (1.1 + 1.3 * reach), along));
    float n = dot(d, vec2(-dir.y, dir.x)) / w, shaft = noise(vec2(n * 2.6 + 40., 7.)) * .6 + noise(vec2(n * 7. + 90., 3.)) * .4;
    shape = cone * pow(.07 / (w + .058), .42) * mix(.5 + shaft, 1., .45 + .5 * soft) + .55 * exp(-dist * 26.) + .22 * exp(-dist * 9.);
    vec2 t = (p - aim * k) / (.03 + (.012 + far * open) * vec2(1.3, .62));                 // the pool of light where it lands
    land = exp(-dot(t, t) * 1.15) + cone * .38;
  } else shape = exp(-pow(dist / (r * mix(.25, 1., spread)), mix(1.7, .9, soft)) * 2.);
  float block = 1.;                                          // 2. dark parts of the photo block it
  if (behind > 0. && mode > .5) {
    float open = 0., sum = 0., w = 1., j = hash(uv * 917.);
    for (int i = 0; i < 48; i++) {
      vec2 q = mix(uv, light, (float(i) + j) / 48.);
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
export const SHOW = HEAD + `
uniform sampler2D under;
uniform vec4 g0, g1, g2, g3, g4, g5;   // centre x, centre y, half width, half height, in pixels
uniform vec2 view;
uniform float dpr, round_;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 at(vec2 p, float lod){ return textureLod(under, vec2(p.x, view.y - p.y) / view, lod).rgb; }
void glass(vec4 g, vec2 p, inout vec3 c){
  if (g.z <= 0.) return;
  float r = min(round_ * dpr, min(g.z, g.w)); vec2 q = p - g.xy;
  float d = box(q, g.zw, r);
  if (d > 14. * dpr) return;
  c *= 1. - .22 * exp(-max(d, 0.) / (5. * dpr)) * step(0., d);           // soft shadow outside
  if (d > 1.) return;
  vec2 e = vec2(1., 0.);
  vec2 n = normalize(vec2(box(q + e.xy, g.zw, r) - box(q - e.xy, g.zw, r), box(q + e.yx, g.zw, r) - box(q - e.yx, g.zw, r)) + 1e-5);
  float rim = clamp(1. + d / (20. * dpr), 0., 1.), bend = rim * rim * rim * 34. * dpr;
  float lod = 2.2 + log2(max(dpr, 1.)) - rim * .8, sp = (9. - 6. * rim) * dpr; vec3 s = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float f = sqrt((float(i) + .5) / 12.), a = float(i) * 2.39996; vec2 t = p + vec2(cos(a), sin(a)) * f * sp * 1.6;
    s += vec3(at(t - n * bend * .86, lod).r, at(t - n * bend, lod).g, at(t - n * bend * 1.14, lod).b);  // colour fringe
  }
  s /= 12.;
  s = mix(vec3(luma(s)), s, 1.35);
  s = s * .50 + vec3(.066, .073, .082);
  float lit = max(dot(n, normalize(vec2(-.5, -.86))), 0.), back = max(dot(n, normalize(vec2(.5, .86))), 0.);
  float line = smoothstep(-2.2 * dpr, -.4 * dpr, d);
  s += rim * rim * (lit * .20 + back * .09) + line * (.09 + lit * .22 + back * .08);
  s += .05 * smoothstep(g.w, -g.w, q.y);
  c = mix(c, s, 1. - smoothstep(-.5, .8, d));
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, view.y - gl_FragCoord.y);
  vec3 c = texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb;
  glass(g0, p, c); glass(g1, p, c); glass(g2, p, c); glass(g3, p, c); glass(g4, p, c); glass(g5, p, c);
  o = vec4(c + (hash(uv * 511. + .37) - .5) / 255., 1.);
}`;
