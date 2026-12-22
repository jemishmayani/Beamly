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

export const EFFECT = HEAD + `
uniform sampler2D under, tex, mask;
uniform float opacity, scale, angle, hue, sat, bright, blur, cover;
uniform vec2 shift, mirror;
uniform int blend, tile;
vec3 turn(vec3 c, float a){ const vec3 k = vec3(.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)); }
vec4 pick(vec2 t){
  if (blur <= .001) return texture(tex, t);
  float r = blur * blur * .12, lod = max(0., log2(r * float(textureSize(tex, 0).y) * .38));
  vec4 s = textureLod(tex, t, lod) * 1.5; float w = 1.5;
  for (int i = 0; i < 24; i++) {
    float f = sqrt((float(i) + .5) / 24.), a = float(i) * 2.39996, g = exp(-2. * f * f);
    s += textureLod(tex, t + vec2(cos(a) * 1.3333, sin(a)) * f * r, lod) * g; w += g;
  }
  return s / w;
}
void main(){
  vec3 b = texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb;
  float asp = size.x / size.y, cs = cos(angle), sn = sin(angle);
  vec2 p = (uv - .5 - shift) * vec2(asp, 1.);
  p = vec2(p.x * cs + p.y * sn, -p.x * sn + p.y * cs) / (cover * scale);
  vec2 t = p * mirror / vec2(.75, 1.) + .5;
  float k = opacity * texture(mask, uv).r;
  if (tile == 0) { vec2 e = smoothstep(vec2(0.), vec2(.05), min(t, 1. - t)); if (scale < 1. || shift != vec2(0.) || angle != 0.) k *= e.x * e.y; }
  vec4 s = pick(t);
  float a = s.a; vec3 c = a > 0. ? s.rgb / a : vec3(0.);
  if (hue != 0.) c = clamp(turn(c, hue), 0., 1.);
  c = mix(vec3(luma(c)), c, sat);
  vec3 r;
  if (blend == 1) { c = clamp(1. - (1. - c) * bright, 0., 1.); r = b * c; }                       // multiply
  else {
    c = min(c * bright, 1.);
    if (blend == 0) r = 1. - (1. - b) * (1. - c);                                                 // screen
    else if (blend == 2) r = c;                                                                   // normal
    else if (blend == 3) r = min(b + c, 1.);                                                      // add
    else if (blend == 4) r = mix(2. * b * c, 1. - 2. * (1. - b) * (1. - c), step(.5, b));         // overlay
    else r = mix(b - (1. - 2. * c) * b * (1. - b), b + (2. * c - 1.) * (sqrt(b) - b), step(.5, c)); // soft light
  }
  o = vec4(mix(b, r, k * a), 1.);
}`;

export const LIGHT = HEAD + `
uniform sampler2D under, photo, mask;
uniform vec2 light, aim;
uniform vec3 colour;
uniform float mode, opacity, volume, reach, spread, soft, haze, dust, behind, dim;
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
void main(){
  vec3 base = texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 k = vec2(size.x / size.y, 1.), p = uv * k, l = light * k, dir = normalize(aim * k - l + 1e-5);
  vec2 d = p - l;
  float dist = length(d), along = dot(d, dir), side = abs(dot(d, vec2(-dir.y, dir.x)));
  float ang = atan(dot(d, vec2(-dir.y, dir.x)), along);
  float r = mix(.12, 1.8, reach), shape;                    // 1. the shape of the light
  if (mode < .5) {
    vec2 a = vec2(cos(ang), sin(ang));
    float streak = noise(a * 9. + 3.) * .6 + noise(a * 24. + 9.) * .4;
    streak = mix(smoothstep(.35, .75, streak), .6, soft);
    float wide = mix(.25, 3.3, spread);
    shape = streak * exp(-dist / r) * (1. - smoothstep(wide * .6, wide, abs(ang))) + .5 * exp(-dist * 6. / r);
  } else if (mode < 1.5) {
    float w = .012 + max(along, 0.) * tan(mix(.04, .9, spread)), edge = mix(.12, .9, soft);
    shape = (1. - smoothstep(w * (1. - edge), w * (1. + edge * .6), side)) * smoothstep(-.01, .03, along)
          * exp(-max(along, 0.) / r) * (.75 + .5 * exp(-side * side / (w * w * .2)));
    shape += .8 * exp(-dist * 28.);
  } else shape = exp(-pow(dist / (r * mix(.25, 1., spread)), mix(1.7, .9, soft)) * 2.);
  float block = 1.;                                          // 2. dark parts of the photo block it
  if (behind > 0.) {
    float open = 0., sum = 0., w = 1., j = hash(uv * 917.);
    for (int i = 0; i < 48; i++) {
      vec2 q = mix(uv, light, (float(i) + j) / 48.);
      float inside = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
      open += mix(1., smoothstep(.18, .62, luma(textureLod(photo, clamp(q, 0., 1.), 2.).rgb)), inside) * w; sum += w; w *= .985;
    }
    open /= sum;
    block = mix(1., open * open * 1.5 * mix(.35, 1., smoothstep(.1, .5, luma(base))), behind);
  }
  float air = mix(1., fbm(p * 3.2 + dir * 2.) * 1.9, haze);  // 3. uneven haze and floating dust
  vec2 g = p * 46., c = floor(g); float h = hash(c);
  vec2 f = fract(g) - .5 - .35 * vec2(hash(c + 3.) - .5, hash(c + 7.) - .5) * 2.;
  float mote = step(.72, h) * (1. - smoothstep(0., .02 + .13 * fract(h * 57.), length(f))) * fract(h * 91.);
  float v = shape * block * air * volume * 1.6;
  vec3 beam = 1. - exp(-colour * (v + mote * dust * min(v * 3., 1.2)));
  vec3 scene = clamp(base * (1. - dim * .75) * (1. + colour * v * .5), 0., 1.);
  vec3 lit = 1. - (1. - scene) * (1. - beam);
  o = vec4(mix(base, lit, opacity * texture(mask, uv).r), 1.);
}`;

export const SHOW = HEAD + `
uniform sampler2D under;
uniform vec3 bg;
void main(){
  vec3 c = texelFetch(under, ivec2(gl_FragCoord.xy), 0).rgb + (hash(uv * 511. + .37) - .5) / 255.;
  o = vec4(uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. ? bg : c, 1.);
}`;
