// The picture: one low-resolution pass that turns light into dots which stick to the surfaces,
// then one pass that draws the engraver's outlines. Two colours, never a third.
// Dot method after Rune Skovbo Johansen's "surface-stable fractal dithering": the dots belong to
// the object, and split or merge as you come closer, so nothing crawls when the camera moves.
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.module.min.js';
export { THREE };

const SIDE = 4;
const LAYERS = SIDE * SIDE;
const RES = 32;

/** 16 layers; layer n holds n+1 dots in Bayer order. Value = closeness to the nearest dot. */
function dotTextures() {
  const bayer = [];
  for (const [x, y] of [[0, 0], [1, 1], [1, 0], [0, 1]]) bayer.push([x / 2, y / 2]);
  const points = [];
  for (const [x, y] of bayer) for (const [u, v] of bayer) points.push([u + x / 2, v + y / 2]);
  // order: the four coarse positions first, then refine, so layer 4 looks like layer 16 at half scale
  points.length = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) points.push([bayer[j][0] + bayer[i][0] / 2, bayer[j][1] + bayer[i][1] / 2]);
  const data = new Uint8Array(RES * RES * LAYERS);
  const histogram = new Float64Array(256);
  let k = 0;
  for (let z = 0; z < LAYERS; z++) {
    const reach = Math.sqrt(0.5 / (z + 1) / Math.PI) * 2.4;
    for (let y = 0; y < RES; y++)
      for (let x = 0; x < RES; x++) {
        let best = 9;
        for (let i = 0; i <= z; i++) {
          const dx = ((((x + 0.5) / RES - points[i][0] + 1.5) % 1) + 1) % 1 - 0.5;
          const dy = ((((y + 0.5) / RES - points[i][1] + 1.5) % 1) + 1) % 1 - 0.5;
          best = Math.min(best, Math.hypot(dx, dy));
        }
        const v = Math.round(Math.max(0, 1 - best / reach) * 255);
        data[k++] = v;
        histogram[v]++;
      }
  }
  const dots = new THREE.Data3DTexture(data, RES, RES, LAYERS);
  dots.format = THREE.RedFormat;
  dots.minFilter = dots.magFilter = THREE.LinearFilter;
  dots.wrapS = dots.wrapT = THREE.RepeatWrapping;
  dots.wrapR = THREE.ClampToEdgeWrapping;
  dots.unpackAlignment = 1;
  dots.needsUpdate = true;
  // brightness -> how far to open the dots so that exactly that share of the area is light
  const ramp = new Uint8Array(256 * 4);
  const total = k;
  let v = 255;
  let sum = histogram[255];
  for (let b = 0; b < 256; b++) {
    while (v > 0 && sum < (b / 255) * total) sum += histogram[--v];
    ramp.fill(255 - v, b * 4, b * 4 + 4);
  }
  const curve = new THREE.DataTexture(ramp, 256, 1);
  curve.minFilter = curve.magFilter = THREE.LinearFilter;
  curve.needsUpdate = true;
  return { dots, curve };
}

const VERT = /* glsl */ `
out vec3 vP; out vec3 vW; out float vZ; out vec2 vU;
out vec4 vD;
uniform float tone, glow, id, part;
#ifdef BAKED
in vec3 own; in vec4 data;
#endif
void main() {
  vD = vec4(tone, glow, id, part);
  vU = uv;
  vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  vP = position * s;
  #ifdef BAKED
  vP = own; vD = data;
  #endif
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 v = viewMatrix * w;
  vZ = -v.z;
  gl_Position = projectionMatrix * v;
}`;

const FRAG = /* glsl */ `
precision highp float; precision highp sampler3D;
in vec3 vP; in vec3 vW; in float vZ; in vec2 vU; in vec4 vD;
uniform float invert, beam;
uniform int pattern;
uniform vec2 grain;
uniform sampler3D dots; uniform sampler2D curve;
uniform highp sampler2D shadowMap; uniform mat4 shadowMatrix;
uniform vec3 sunDir; uniform float sun, ambient, dotScale;
uniform vec4 lamps[3];   // xyz, strength
uniform float reach[3];
layout(location = 0) out vec4 result;

float shade(vec2 uv, vec2 dx, vec2 dy, float b) {
  // how stretched and how dense the dots are on screen
  vec4 d = vec4(dx, dy);
  float q = dot(d, d), r = dx.x * dy.y - dx.y * dy.x;
  float disc = sqrt(max(0.0, q * q - 4.0 * r * r));
  vec2 freq = sqrt(max(vec2(1e-12), vec2(q + disc, q - disc) * 0.5));
  float open = texture(curve, vec2(b * 0.996 + 0.002, 0.5)).r;
  float spacing = sqrt(freq.x * freq.y) * dotScale * pow(open * 2.0 + 0.02, -0.7);
  float lg = log2(spacing), level = floor(lg), f = lg - level;
  float layer = (mix(0.25 * ${LAYERS}.0, ${LAYERS}.0, 1.0 - f) - 0.5) / ${LAYERS}.0;
  float p = texture(dots, vec3(uv / exp2(level), layer)).r;
  return step(1.0 - open, p + 0.002);
}

void main() {
  vec3 px = dFdx(vP), py = dFdy(vP);
  vec3 no = abs(cross(px, py));
  vec3 nw = normalize(cross(dFdx(vW), dFdy(vW)));
  vec2 uv, dx, dy;
  if (no.x > no.y && no.x > no.z) { uv = vP.zy; dx = px.zy; dy = py.zy; }
  else if (no.y > no.z) { uv = vP.xz; dx = px.xz; dy = py.xz; }
  else { uv = vP.xy; dx = px.xy; dy = py.xy; }

  float glow = vD.y, id = floor(vD.z + 0.5), part = floor(vD.w + 0.5);
  float t = vD.x, cell = 0.0;
  if (pattern == 1) { cell = mod(floor(uv.x / 0.42), 2.0) + 2.0 * mod(floor((uv.y + floor(uv.x / 0.42) * 1.13) / 2.3), 2.0); }        // boards
  else if (pattern == 2) { float row = floor(uv.y / 0.16); cell = mod(row, 2.0) * 2.0 + mod(floor(uv.x / 0.42 + row * 0.5), 2.0); }       // bricks
  else if (pattern == 3) { float row = floor(uv.y / 0.24); float c = uv.x / 0.26 + row * 0.5; float w = fract(c) - 0.5;                   // roof tiles
    row = floor((uv.y - w * w * 0.35) / 0.24); cell = mod(row, 2.0) * 2.0 + mod(floor(c), 2.0); t *= 0.86 + 0.28 * fract((uv.y - w * w * 0.35) / 0.24); }
  else if (pattern == 4) t *= mod(floor(uv.x / 0.17), 2.0) > 0.5 ? 1.0 : 0.72;                                                             // wallpaper stripes
  else if (pattern == 5) t = mod(floor(vP.y / 0.085), 2.0) > 0.5 ? t : t * 0.12;                                                           // striped jersey
  else if (pattern == 6) { vec2 g = fract(uv / 0.13 + vec2(0.5 * mod(floor(uv.y / 0.13), 2.0), 0.0)) - 0.5; t = dot(g, g) < 0.06 ? 1.0 : t; } // polka dots
  else if (pattern == 7) t *= mod(floor(uv.x / 0.16) + floor(uv.y / 0.16), 2.0) > 0.5 ? 1.0 : 0.45;                                        // checks
  else if (pattern == 8) { cell = mod(floor(uv.x / 0.75) + 2.0 * floor(uv.y / 0.75), 4.0); }                                               // paving

  else if (pattern == 9) t *= fract(vU.y * 90.0) < 0.4 && abs(vU.x - 0.5) < 0.2 + 0.16 * sin(floor(vU.y * 90.0) * 2.4) ? 0.1 : 1.0;        // a poem

  float light = ambient;
  float facing = dot(nw, sunDir);
  if (facing > 0.0 && sun > 0.0) {
    vec4 s = shadowMatrix * vec4(vW + nw * 0.02, 1.0);
    vec3 c = s.xyz / s.w * 0.5 + 0.5;
    float lit = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i & 1, i >> 1) - 0.5;
      lit += step(c.z - 0.0016, texture(shadowMap, c.xy + o / 1024.0).r) * 0.25;
    }
    if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) lit = 1.0;
    light += sun * facing * lit;
  }
  for (int i = 0; i < 3; i++) {
    vec3 to = lamps[i].xyz - vW;
    float r2 = dot(to, to);
    light += lamps[i].w * (0.35 + 0.65 * max(0.0, dot(nw, to) / sqrt(r2))) / (1.0 + r2 * reach[i]);
  }
  if (pattern == 9) light = max(light, invert > 0.5 ? 1.0 : 0.4);
  float b = clamp(max((t * light - 0.03) * 1.12, glow), 0.0, 1.0);
  vec2 g = grain;
  float bw = invert > 0.5 ? 1.0 - shade(uv * g, dx * g, dy * g, 1.0 - b) : shade(uv * g, dx * g, dy * g, b);
  if (b > 0.985) bw = 1.0;
  if (b < 0.012) bw = 0.0;
  if (beam > 0.5) { if (bw < 0.5) discard; }

  // face direction in one number, for the outline pass
  vec3 n = nw / (abs(nw.x) + abs(nw.y) + abs(nw.z));
  vec2 o = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  o = floor((o * 0.5 + 0.5) * 31.0 + 0.5);
  result = vec4(bw + min(b, 0.99) * 0.5, id + mod(cell + part, 8.0) * 256.0, o.x + o.y * 32.0, vZ);
}`;

const POST = /* glsl */ `
precision highp float;
uniform highp sampler2D scene;
uniform vec3 ink, paper;
uniform float night, focus, flash, chosen, now;
uniform float hints[4];
uniform vec2 size;
out vec4 colour;
vec3 dir(float v) {
  vec2 o = vec2(mod(v, 32.0), floor(v / 32.0)) / 31.0 * 2.0 - 1.0;
  vec3 n = vec3(o, 1.0 - abs(o.x) - abs(o.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}
vec4 at(ivec2 p) { return texelFetch(scene, clamp(p, ivec2(0), ivec2(size) - 1), 0); }
float who(vec4 t) { return mod(t.y + 0.5, 256.0) - 0.5; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 c = at(p);
  float me = floor(who(c) + 0.5);
  float bw = step(1.0, c.x), lum = (c.x - bw) * 2.0;
  if (me < 0.5) { bw = 1.0 - night; lum = bw; }
  float edge = 0.0, near = lum;
  for (int i = 0; i < 4; i++) {
    ivec2 o = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(0, 1) : i == 2 ? ivec2(-1, 0) : ivec2(0, -1);
    vec4 q = at(p + o);
    float other = floor(who(q) + 0.5), l = other < 0.5 ? 1.0 - night : (q.x - step(1.0, q.x)) * 2.0;
    float behind = other < 0.5 ? 1.0 : step(c.a, q.a);
    if (other != me && me > 0.5 && behind > 0.5) { edge = 1.0; near = max(near, l * 0.8); }
    else if (i < 2 && me > 0.5 && other == me) {
      if (floor(q.y / 256.0) != floor(c.y / 256.0)) edge = max(edge, step(0.16, lum) * step(c.a, 17.0));
      if (abs(q.a - c.a) > 0.16 + c.a * 0.012) edge = 1.0;
      else if (dot(dir(c.z), dir(q.z)) < 0.55) edge = 1.0;
    }
  }
  if (edge > 0.5) bw = near > 0.3 ? 0.0 : (night > 0.5 && near < 0.05 ? bw : 1.0);
  // when only a few things matter, the rest is left as a line drawing
  if (focus > 0.5) {
    bool kept = me == chosen;
    for (int h = 0; h < 4; h++) if (hints[h] > 0.5 && me == hints[h]) kept = true;
    if (!kept) bw = edge > 0.5 ? night : 1.0 - night;
  }
  // what you point at: a thick double line. Hints: a dashed one.
  float ring = 0.0, dash = 0.0;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 0.3927;
    vec2 v = vec2(cos(a), sin(a));
    float r = i % 2 == 0 ? 3.4 : 1.8;
    float w = floor(who(at(p + ivec2(round(v * r)))) + 0.5);
    if (chosen > 0.5 && w == chosen && me != chosen) ring = max(ring, r < 2.0 ? 2.0 : 1.0);
    for (int h = 0; h < 4; h++) if (hints[h] > 0.5 && w == hints[h] && me != hints[h]) dash = 1.0;
  }
  if (dash > 0.5) bw = mod(gl_FragCoord.x + gl_FragCoord.y + floor(now * 6.0) * 2.0, 12.0) < 6.0 ? night : 1.0 - night;
  if (ring > 0.5) bw = ring > 1.5 ? 1.0 - night : night;
  if (flash > 0.5) bw = 1.0 - bw;
  colour = vec4(mix(ink, paper, bw), 1.0);
}`;

const DEPTH_VERT = `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    renderer.autoClear = false;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.3, 80);
    const { dots, curve } = dotTextures();
    this.shadow = new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.shadow.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType);
    this.sunCam = new THREE.OrthographicCamera(-8, 8, 6.5, -5.5, 1, 30);
    this.depthMaterial = new THREE.ShaderMaterial({ vertexShader: DEPTH_VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide });
    /** Shared by every material, so one change lights the whole scene. */
    this.shared = {
      dots: { value: dots }, curve: { value: curve }, invert: { value: 1 }, dotScale: { value: 7 },
      shadowMap: { value: this.shadow.depthTexture }, shadowMatrix: { value: new THREE.Matrix4() },
      sunDir: { value: new THREE.Vector3(-0.42, 0.62, 0.66).normalize() }, sun: { value: 0.8 }, ambient: { value: 0.3 },
      lamps: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, reach: { value: [0.5, 0.5, 0.5] },
    };
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.post = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
      uniforms: {
        scene: { value: this.target.texture }, ink: { value: new THREE.Vector3() }, paper: { value: new THREE.Vector3(1, 1, 1) },
        night: { value: 0 }, focus: { value: 0 }, flash: { value: 0 }, chosen: { value: 0 }, now: { value: 0 }, hints: { value: [0, 0, 0, 0] }, size: { value: new THREE.Vector2() },
      },
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: POST,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    quad.frustumCulled = false;
    this.screen = new THREE.Scene().add(quad);
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.view = { u: 0, v: 0.35, d: 11 };
    this.inset = { bottom: 0, top: 0 };
    this.resize();
  }

  /** tone 0-1 = how light the material is. id = which thing it belongs to. */
  material(id, tone, { pattern = 0, glow = 0, grain = [1, 1], beam = false, part = 0, side = THREE.DoubleSide, baked = false } = {}) {
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side, defines: baked ? { BAKED: 1 } : {},
      uniforms: { ...this.shared, id: { value: id }, tone: { value: tone }, glow: { value: glow }, pattern: { value: pattern }, grain: { value: new THREE.Vector2(...grain) }, beam: { value: beam ? 1 : 0 }, part: { value: part } },
    });
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    // printed pixels are whole screen pixels: one on ordinary screens, two on very sharp ones
    const dpr = devicePixelRatio || 1;
    const k = (this.k = dpr >= 2.5 ? dpr / 2 : dpr > 1.75 && w >= 760 ? dpr / 2 : dpr);
    this.shared.dotScale.value = 7 * Math.max(1, 0.85 * k);
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(1);
    const pw = Math.round(w * k), ph = Math.round(h * k);
    this.renderer.setSize(pw, ph, false);
    this.target.setSize(pw, ph);
    this.post.uniforms.size.value.set(pw, ph);
    this.portrait = w < h;
    this.camera.aspect = w / h;
    this.place();
  }

  /**
   * You walk past the scene on a rail: u -1..1 along the house, v 0..1 low to high, d distance.
   * The free part of the screen (between header and panel) is the middle of the picture.
   */
  place(view = this.view) {
    const { u, v, d } = view;
    const free = this.h - this.inset.bottom - this.inset.top;
    const tx = 0.9 + u * 4.1;
    const ty = 0.75 + v * 3;
    const tz = 0.1 - v * 0.3;
    const az = u * 0.75;
    const el = 0.05 + v * 0.42;
    const c = this.camera;
    c.fov = Math.min(60, (2 * Math.atan(Math.tan((15 * Math.PI) / 180) * (this.h / free)) * 180) / Math.PI);
    c.position.set(tx + Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, tz + Math.cos(az) * Math.cos(el) * d);
    c.lookAt(tx, ty, tz);
    c.setViewOffset(this.w, this.h, 0, (this.inset.bottom - this.inset.top) / 2, this.w, this.h);
    c.updateMatrixWorld();
  }

  /** Where to stand to see a point well. */
  standFor(point, d) {
    return { u: clamp((point.x - 0.9) / 4.1, -1, 1), v: clamp((point.y - 0.95) / 3, 0, 1), d };
  }

  project(point) {
    const p = point.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.w, y: (0.5 - p.y * 0.5) * this.h, behind: p.z > 1 };
  }

  shadows() {
    const s = this.shared.sunDir.value;
    this.sunCam.position.set(s.x * 14 + 0.8, s.y * 14 + 1.5, s.z * 14);
    this.sunCam.lookAt(0.8, 1.5, 0);
    this.sunCam.updateMatrixWorld();
    this.shared.shadowMatrix.value.multiplyMatrices(this.sunCam.projectionMatrix, this.sunCam.matrixWorldInverse);
    const hidden = [];
    this.scene.traverse((o) => { if (o.userData.noShadow && o.visible) { o.visible = false; hidden.push(o); } });
    this.shared.shadowMap.value = null;
    this.scene.overrideMaterial = this.depthMaterial;
    this.renderer.setRenderTarget(this.shadow);
    this.renderer.clear();
    this.renderer.render(this.scene, this.sunCam);
    this.scene.overrideMaterial = null;
    this.shared.shadowMap.value = this.shadow.depthTexture;
    hidden.forEach((o) => (o.visible = true));
  }

  render(moved) {
    const r = this.renderer;
    if (moved) this.shadows();
    r.setRenderTarget(this.target);
    r.clear();
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    r.render(this.screen, this.flat);
  }

  /** The thing under a finger: small things win over big ones close by. `weight(id)` in pixels, null = not a thing. */
  pick(x, y, weight, reach = 22) {
    const k = this.k;
    reach = Math.round(reach * k);
    // the patch must stay inside the target: a read across its edge returns nothing at all
    const cx = Math.round(x * k), cy = Math.round((this.h - y) * k);
    const x0 = Math.max(0, cx - reach), y0 = Math.max(0, cy - reach);
    const w = Math.min(this.target.width, cx + reach + 1) - x0;
    const h = Math.min(this.target.height, cy + reach + 1) - y0;
    if (w < 1 || h < 1) return null;
    const buf = new Uint16Array(w * h * 4);
    this.renderer.readRenderTargetPixels(this.target, x0, y0, w, h, buf);
    let best = null;
    let score = Infinity;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const id = Math.round(THREE.DataUtils.fromHalfFloat(buf[(j * w + i) * 4 + 1])) % 256;
        if (!id) continue;
        const extra = weight(id);
        if (extra === null) continue;
        const far = Math.hypot(x0 + i - cx, y0 + j - cy);
        if (far <= reach && far + extra * k < score) { score = far + extra * k; best = id; }
      }
    return best;
  }
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
