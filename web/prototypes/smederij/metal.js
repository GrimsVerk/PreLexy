// The bath: lumps of liquid metal with words cast into them. Physics, WebGL drawing, sparks,
// and a plain 2D drawing for machines where the shader is too slow. Coordinates are CSS pixels.
const MAX = 26; // pieces on screen
const HOLLOWS = 8;
const SLOT = { w: 1024, h: 96, cols: 2, rows: 14, font: 58 };
export const FACE = '"Changa One"';

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }`;

// The floor of the foundry: cast sand under the light of one enormous window. Drawn once.
const FLOOR = `#version 300 es
precision highp float; uniform vec2 R; uniform float S; out vec4 o; ${NOISE}
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.; a*=.5; } return s; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, R.y*S-gl_FragCoord.y)/S;
  float m = max(R.x, R.y*1.25);
  vec2 q = (p - vec2(R.x*.47, R.y*.02))/m;
  // tall panes thrown slantwise across the sand
  q = vec2(q.x*.93 + q.y*.42, q.y*.9 - q.x*.1);
  float blur = .012 + .05*clamp(q.y,0.,1.);
  vec2 cell = vec2(.155, .235);
  vec2 g = abs(fract(q/cell + vec2(.5,.12)) - .5)*cell;
  float bars = smoothstep(.0, blur*1.3, cell.x*.5-.006-g.x) * smoothstep(.0, blur*1.3, cell.y*.5-.006-g.y);
  float frame = smoothstep(blur*2.4, -blur*.6, abs(q.x+.01)-.225) * smoothstep(-.12,.05,q.y+.05) * smoothstep(.86,.12,q.y);
  float light = frame*mix(.35, 1., bars);
  float sand = fbm(p*.018)*.6 + fbm(p*.11)*.28 + hash(floor(p*1.4))*.16;
  float rake = .5+.5*sin(p.y*.32 + fbm(p*.012)*9.);
  vec3 c = vec3(.050,.060,.068) * (.55 + sand);
  c += vec3(.150,.190,.205) * light * (.35 + .9*sand) * (.86+.14*rake);
  c += vec3(.030,.040,.046) * exp(-length((p-vec2(R.x*.35,0.))/m)*2.2);
  c *= 1. - .55*smoothstep(.35, 1., length((p/R-.5)*vec2(1.,.9))*1.35);
  o = vec4(c, sand);
}`;

const MAIN = `#version 300 es
precision highp float;
uniform vec2 R; uniform float S, T, shiver; uniform int N, NH; uniform vec2 cam;
uniform vec4 A[${MAX}], B[${MAX}], C[${MAX}];
uniform vec4 H[${HOLLOWS}], K[${HOLLOWS}];
uniform vec4 ring[3];
uniform sampler2D atlas, sandTex;
out vec4 o; ${NOISE}
vec3 ramp(float h){ // cold iron, dull red, orange, yellow, white
  vec3 c = mix(vec3(0.), vec3(.50,.045,.012), smoothstep(.02,.24,h));
  c = mix(c, vec3(1.02,.27,.035), smoothstep(.2,.5,h));
  c = mix(c, vec3(1.18,.68,.17), smoothstep(.46,.74,h));
  return mix(c, vec3(1.3,1.18,.92), smoothstep(.72,1.,h));
}
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec3 room(vec3 r){ // what the metal reflects: the window, and the dark
  vec2 u = r.xy/(.35+max(r.z,0.)); u += vec2(.34,.62);
  u.x += u.y*.18;
  vec2 g = abs(fract(u*vec2(2.6,1.9))-.5);
  float pane = smoothstep(.49,.40,g.x)*smoothstep(.49,.42,g.y);
  float win = smoothstep(.62,.5,abs(u.x))*smoothstep(.56,.44,abs(u.y));
  return vec3(.80,.93,1.)*win*pane*1.15 + vec3(.075,.09,.10)*(1.+r.y*-.6) + vec3(.20,.10,.05)*smoothstep(.1,.9,r.y);
}
float letters(vec2 local, vec4 c, float melt, float bias){
  vec2 px = local*(c.z/c.x);                 // to atlas pixels
  if(abs(px.x) > ${SLOT.w / 2 - 2}. || abs(px.y) > ${SLOT.h / 2 - 1}.) return 0.;
  float col = mod(c.y,${SLOT.cols}.), row = floor(c.y/${SLOT.cols}.);
  vec2 uv = (vec2(col+.5,row+.5)*vec2(${SLOT.w}.,${SLOT.h}.)+px)/vec2(${SLOT.w * SLOT.cols}.,${SLOT.h * SLOT.rows}.);
  vec4 t = texture(atlas, uv, bias);
  return mix(smoothstep(.25,.75,t.r), smoothstep(.12,.8,t.g)*.8, melt);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, R.y*S-gl_FragCoord.y)/S - cam;
  float d=1e4, heat=0., melt=0., crack=0., rad=30., best=1e5; vec2 g=vec2(0.); vec3 glow=vec3(0.); int bi=0;
  float shade=0.;
  for(int i=0;i<N;i++){
    vec4 a=A[i], b=B[i];
    vec2 q=p-a.xy; float x=clamp(q.x,-a.z,a.z); vec2 w=q-vec2(x,0.); float l=length(w);
    if(l > a.w*7.) continue;
    float ph=b.w*17.;
    vec2 v=q/a.w; float wave=sin(v.x*1.25+T*1.1+ph)*cos(v.y*1.1-T*.8+ph*.7) + .35*sin(v.x*2.3-v.y*1.4-T*1.7+ph);
    float di=l-a.w - wave*a.w*(.018+.06*b.y);
    vec2 gi=w/max(l,.001);
    float hot=b.x*C[i].w;
    glow += ramp(hot)*exp(-max(di,0.)/(a.w*1.25))*smoothstep(.05,.5,hot)*.5*smoothstep(7.,3.5,l/a.w);
    shade = max(shade, C[i].w*exp(-max(length(w-vec2(5.,9.))-a.w,0.)/9.));
    di += (1.-C[i].w)*a.w*1.2;
    float k=a.w*.62, h=clamp(.5+.5*(d-di)/k,0.,1.);
    d=mix(d,di,h)-k*h*(1.-h); g=mix(g,gi,h); heat=mix(heat,b.x,h); melt=mix(melt,b.y,h); crack=mix(crack,b.z,h); rad=mix(rad,a.w,h);
    float bd=max(abs(q.x)-C[i].x*.5,(abs(q.y)-a.w)*2.); bd+=(1.-C[i].w)*400.; if(bd<best){best=bd;bi=i;}
  }
  // rings thrown out by a weld bend the floor
  vec2 bend=vec2(0.); float flash=0.;
  for(int i=0;i<3;i++){ vec4 s=ring[i]; if(s.w<=0.) continue; vec2 v=p-s.xy; float l=length(v)+.01; float e=(l-s.z)/22.;
    float k=exp(-e*e)*s.w; bend+=v/l*k*10.; flash+=k; }
  float haze = min(1., dot(glow,vec3(.5)));
  vec2 shimmer = haze*1.6*vec2(sin(p.y*.21+T*5.)+sin(p.y*.09-T*3.), cos(p.x*.17+T*4.))*(1.-shiver);
  vec2 fp = p - bend + shimmer;
  vec2 uv = vec2(fp.x/R.x, 1.-fp.y/R.y);
  vec4 sand = texture(sandTex, clamp(uv,.002,.998));
  vec3 c = sand.rgb;
  vec3 albedo = vec3(.16,.15,.14)*(.35+sand.a*1.2);
  // hollows pressed in the sand: moulds, holes in a sentence, quenching tubs
  for(int i=0;i<NH;i++){
    vec4 m=H[i], k=K[i]; if(k.y<=0.) continue;
    vec2 q=p-m.xy; float e=box(q, m.zw, min(k.w, m.w));
    float in_=smoothstep(.8,-.8,e)*k.y;
    float up=box(q-vec2(6.,9.), m.zw, min(k.w,m.w)), dn=box(q+vec2(5.,7.), m.zw, min(k.w,m.w));
    float shadowIn=smoothstep(-26.,4.,up), lip=smoothstep(1.,-1.,e-3.)*smoothstep(-1.,1.,e);
    vec3 pit=c*.30*(1.-.75*(1.-shadowIn)*0.) ;
    pit*= mix(1.,.35,smoothstep(-22.,3.,dn));
    pit+= c*.55*smoothstep(-9.,2.,up)*step(up,30.);
    if(k.x>.5){ // water
      float w=vnoise(q*.05+vec2(T*.5,T*.3))+vnoise(q*.09-vec2(T*.4,-T*.6));
      pit = vec3(.030,.085,.105)+vec3(.35,.55,.62)*smoothstep(1.12,1.42,w)*.45*smoothstep(2.,-14.,e);
    }
    pit += vec3(1.,.42,.12)*k.z*(.10+.55*smoothstep(-16.,0.,e));
    c=mix(c,pit,in_); albedo=mix(albedo,vec3(.10),in_*.6);
    c+=vec3(.20,.24,.25)*lip*k.y*(.25+.75*smoothstep(-.6,.6,dot(normalize(q/m.zw+.001),normalize(vec2(1.,1.)))));
    c+=vec3(1.,.5,.18)*lip*k.z*.8;
  }
  c *= 1.-.62*shade*(1.-haze);
  c += glow*albedo*2.6 + glow*glow*.045;
  c += vec3(1.,.62,.28)*flash*(.10+.5*sand.a);
  if(d < 1.2){
    float dep=clamp(-d/(rad*.62),0.,1.); float s=1.-dep; float hgt=sqrt(max(0.,1.-s*s));
    vec2 rip=vec2(vnoise(p*.05+T*.35)-.5, vnoise(p*.05+9.-T*.3)-.5);
    vec3 n=normalize(vec3(g*s*1.05 + rip*(.08+.4*melt), hgt+.16));
    vec3 refl=reflect(vec3(0.,0.,-1.),n);
    vec3 env=room(refl);
    float fres=.55+.45*pow(1.-n.z,2.);
    float grain=vnoise(p*.9)*.5+vnoise(p*.22)*.5;
    vec3 iron=(vec3(.17,.19,.205)*(.65+.5*grain) + env*fres*vec3(.72,.78,.82))*(.42+.58*hgt);
    // a skin of slag drifts over the melt: darker islands with bright seams between them
    vec2 fl=p*.021+vec2(T*.05,-T*.03); fl+=.9*vec2(vnoise(fl*1.7+T*.07),vnoise(fl*1.7+40.-T*.06));
    float skin=vnoise(fl*2.1)*.62+vnoise(fl*5.3)*.38;
    float hh=heat + (hgt-.86)*.42*smoothstep(.1,.4,heat) + (.46-skin)*.34*heat*(1.-.6*smoothstep(.8,1.,heat));
    vec3 hot=ramp(hh)*(.72+.34*hgt) + env*fres*.5*(1.-.45*heat);
    vec3 m=mix(iron,hot,smoothstep(.04,.3,heat));
    // crust and cracks: ore, and alloys that refuse
    if(crack>.01){
      vec2 v=p*.055; vec2 iv=floor(v), fv=fract(v); float d1=8., d2=8.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 b=vec2(x,y); vec2 r=b+vec2(hash(iv+b),hash(iv+b+31.7))-fv; float e=dot(r,r); if(e<d1){d2=d1;d1=e;} else if(e<d2) d2=e; }
      float edge=sqrt(d2)-sqrt(d1);
      vec3 crust=(vec3(.115,.11,.105)*(.5+grain)+env*.10)*(.4+.6*hgt);
      float line=smoothstep(.13,.02,edge);
      crust=mix(crust, ramp(.42+heat*.4)*1.05, line*.9);
      m=mix(m,crust,smoothstep(0.,.55,crack));
    }
    vec2 l=p-A[bi].xy; vec4 t=C[bi];
    if(t.x>1.){
      float bias=0.;
      float a=letters(l,t,melt,bias);
      float o1=1.1;
      float e=letters(l+vec2(o1,o1),t,melt,bias)-letters(l-vec2(o1,o1),t,melt,bias);
      vec3 dark=mix(vec3(.030,.030,.034), vec3(.145,.030,.006), smoothstep(.1,.5,heat));
      vec3 pale=vec3(.93,.90,.83);
      float cold=max(smoothstep(.36,.29,heat), crack);
      m=mix(m, mix(dark,pale,cold), a*mix(.94,.90,cold));
      m+= vec3(1.,.92,.8)*max(e,0.)*.42*(1.-melt)*(1.-cold) ;
      m*= 1.-max(-e,0.)*.35;
    }
    c=mix(c,m,smoothstep(.9,-.7,d));
  }
  c = c/(1.+max(c-0.9,0.)*.55);
  c += (hash(gl_FragCoord.xy+fract(T))-.5)*.012;
  o=vec4(pow(max(c,0.),vec3(.82)),1.);
}`;

const lerp = (a, b, t) => a + (b - a) * t;
const HEATS = [[0, [92, 102, 110]], [0.22, [150, 34, 14]], [0.5, [238, 104, 26]], [0.74, [250, 186, 74]], [1, [255, 244, 214]]];
/** CSS colour of a heat 0..1, also used by the interface. */
export function heatColour(h, alpha = 1) {
  let i = 1;
  while (i < HEATS.length - 1 && h > HEATS[i][0]) i++;
  const [a, ca] = HEATS[i - 1], [b, cb] = HEATS[i];
  const t = Math.max(0, Math.min(1, (h - a) / (b - a)));
  return `rgba(${ca.map((v, j) => Math.round(lerp(v, cb[j], t))).join(',')},${alpha})`;
}

const ruler = document.createElement('canvas').getContext('2d');
const widths = new Map();
export function widthOf(text) { // at a font size of 1
  if (!widths.has(text)) { ruler.font = `100px ${FACE}`; widths.set(text, Math.max(0.35, ruler.measureText(text).width / 100)); }
  return widths.get(text);
}

let serial = 0;
/** One body of metal: one piece, or several welded in a row (long words wrap over lines). */
export class Lump {
  constructor(texts, { x = 0, y = 0, size = 34, heat = 0.55, crack = 0, maxW = 1e4, show = 0 } = {}) {
    this.seed = (serial++ * 0.377) % 1;
    this.pieces = texts.map((text) => ({ text, w1: text ? widthOf(text) : 1.6, ox: 0, oy: 0, vx: 0, vy: 0, slot: -1, blank: !text }));
    Object.assign(this, { x, y, tx: x, ty: y, vx: 0, vy: 0, size, tsize: size, heat, theat: heat, melt: 0.35, tmelt: 0.12, crack, tcrack: crack,
      alpha: show, talpha: 1, squash: 0, vs: 0, maxW, shake: 0, box: null, drag: null, dead: false, heatRate: 3, stiff: 90 });
    this.arrange(true);
  }
  get r() { return this.size * 0.84; }
  /** Offsets of the pieces from the middle, in font sizes. */
  arrange(now = false) {
    const lines = [[]];
    let w = 0;
    for (const p of this.pieces) {
      if (w && (w + p.w1) * this.tsize > this.maxW) { lines.push([]); w = 0; }
      lines.at(-1).push(p); w += p.w1;
    }
    this.lines = lines.length;
    this.w1 = 0;
    lines.forEach((line, j) => {
      const total = line.reduce((s, p) => s + p.w1, 0);
      this.w1 = Math.max(this.w1, total);
      let x = -total / 2;
      for (const p of line) { p.hx = x + p.w1 / 2; p.hy = (j - (lines.length - 1) / 2) * 1.42; x += p.w1; if (now) { p.ox = p.hx; p.oy = p.hy; } }
    });
  }
  get width() { return this.w1 * this.size + this.r * 1.2; }
  get height() { return this.r * 2 + (this.lines - 1) * 1.42 * this.size; }
  to(x, y, size) { this.tx = x; this.ty = y; if (size) this.tsize = size; return this; }
  kick(v = 0.25) { this.vs += v * 14; }
  /** Distance between the skins of two lumps: below 0 they touch. */
  gap(b) {
    let best = 1e9;
    for (const p of this.pieces) for (const q of b.pieces) {
      const dx = Math.max(0, Math.abs(this.x + p.ox * this.size - b.x - q.ox * b.size) - (p.w1 * this.size + q.w1 * b.size) / 2);
      const dy = this.y + p.oy * this.size - b.y - q.oy * b.size;
      best = Math.min(best, Math.hypot(dx, dy) - this.r - b.r);
    }
    return best;
  }
}

export class Bath {
  constructor(canvas, over, { calm = false, mode = null } = {}) {
    Object.assign(this, { canvas, over, calm, lumps: [], hollows: [], rings: [], sparks: [], steam: [], shake: 0, free: [], time: 0, forced: mode, frames: 0, slow: 0, quality: 1 });
    this.pen = over.getContext('2d');
    for (let i = SLOT.cols * SLOT.rows - 1; i >= 0; i--) this.free.push(i);
    if (mode !== '2d') { try { this.#glStart(); } catch (e) { console.warn('No WebGL, drawing flat.', e.message); this.gl = null; } }
    addEventListener('resize', () => this.resize());
    this.resize();
    let last = performance.now();
    const loop = (t) => {
      requestAnimationFrame(loop);
      if (document.hidden) { last = t; return; }
      const real = t - last; last = t;
      this.#adapt(real);
      this.step(Math.min(0.05, real / 1000));
      this.draw();
      this.onframe?.();
    };
    requestAnimationFrame(loop);
  }

  // ---- contents
  add(lump) { this.lumps.push(lump); return lump; }
  drop(lump) { lump.talpha = 0; lump.dead = true; lump.theat = 0; }
  clear(except = []) { for (const l of this.lumps) if (!except.includes(l)) this.drop(l); }
  ring(x, y, power = 1) { this.rings.unshift({ x, y, age: 0, power }); this.rings.length = Math.min(3, this.rings.length); }
  jolt(px) { if (!this.calm) this.shake = Math.max(this.shake, px); }

  /** Two bodies become one; the pieces flow to their places in the new word. */
  fuse(a, b, texts, { link = null } = {}) {
    const lump = new Lump(texts, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.max(a.size, b.size), heat: 1, maxW: Math.max(a.maxW, b.maxW), show: 1 });
    const old = [...a.pieces.map((p) => [a, p]), ...b.pieces.map((p) => [b, p])];
    const used = new Set();
    for (const p of lump.pieces) {
      const hit = old.find(([, q], i) => !used.has(i) && bare(q.text) === p.text);
      if (hit) used.add(old.indexOf(hit));
      const [src, q] = hit ?? [a, a.pieces.at(-1)];
      p.ox = (src.x + q.ox * src.size - lump.x) / lump.size;
      p.oy = (src.y + q.oy * src.size - lump.y) / lump.size;
    }
    if (link) lump.link = link;
    lump.heat = lump.theat = 1; lump.melt = 1; lump.tmelt = 0.1; lump.heatRate = 0.9;
    lump.kick(0.5);
    for (const l of [a, b]) { this.#release(l); this.lumps.splice(this.lumps.indexOf(l), 1); l.gone = true; }
    this.add(lump);
    return lump;
  }

  // ---- particles
  burst(x, y, n = 40, { spread = 1, heat = 1, up = 160, w = 0 } = {}) {
    if (this.calm) n = Math.ceil(n / 5);
    for (let i = 0; i < n && this.sparks.length < 420; i++) {
      const a = Math.random() * Math.PI * 2, v = (60 + Math.random() ** 2 * 460) * spread;
      this.sparks.push({ x: x + (Math.random() - 0.5) * w, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - up * Math.random(), life: 0.35 + Math.random() * 0.8, age: 0, heat, size: 0.8 + Math.random() * 1.7 });
    }
  }
  puff(x, y, w, n = 16) {
    if (this.calm) n = 5;
    for (let i = 0; i < n; i++) this.steam.push({ x: x + (Math.random() - 0.5) * w, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 90, r: 10 + Math.random() * 16, age: 0, life: 0.7 + Math.random() * 0.9 });
  }

  step(dt) {
    this.time += dt;
    const n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / n;
    for (let k = 0; k < n; k++) for (const l of this.lumps) {
      const s = l.drag ? 420 : l.stiff, damp = l.drag ? 30 : 2 * Math.sqrt(s) * (this.calm ? 1 : 0.74);
      l.vx += ((l.tx - l.x) * s - l.vx * damp) * h; l.vy += ((l.ty - l.y) * s - l.vy * damp) * h;
      l.x += l.vx * h; l.y += l.vy * h;
      l.vs += (-l.squash * 190 - l.vs * 9) * h; l.squash += l.vs * h;
      for (const p of l.pieces) {
        p.vx += ((p.hx - p.ox) * 130 - p.vx * 17) * h; p.vy += ((p.hy - p.oy) * 130 - p.vy * 17) * h;
        p.ox += p.vx * h; p.oy += p.vy * h;
      }
    }
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    for (const l of this.lumps) {
      if (Math.abs(l.tsize - l.size) > 0.05) l.size = lerp(l.size, l.tsize, ease(9));
      l.heat = lerp(l.heat, l.theat, ease(l.heatRate));
      l.melt = lerp(l.melt, l.tmelt, ease(1.5));
      l.crack = lerp(l.crack, l.tcrack, ease(4));
      l.alpha = lerp(l.alpha, l.talpha, ease(l.dead ? 11 : 9));
      l.shake *= Math.exp(-5 * dt);
      if (l.box) for (const k of ['w', 'h']) l.box[k] = lerp(l.box[k], l.box['t' + k], ease(12));
    }
    for (const l of this.lumps.filter((l) => l.dead && l.alpha < 0.03)) { this.#release(l); l.gone = true; l.el?.remove(); this.lumps.splice(this.lumps.indexOf(l), 1); }
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < 1.1);
    for (const s of this.sparks) { s.age += dt; s.vy += 620 * dt; s.vx *= 1 - 1.6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    this.sparks = this.sparks.filter((s) => s.age < s.life);
    for (const s of this.steam) { s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += 26 * dt; }
    this.steam = this.steam.filter((s) => s.age < s.life);
    for (const m of this.hollows) { m.show = lerp(m.show ?? 0, m.gone ? 0 : 1, ease(10)); m.glow = lerp(m.glow ?? 0, m.tglow ?? 0, ease(12)); }
    this.hollows = this.hollows.filter((m) => !(m.gone && m.show < 0.02));
    this.shake *= Math.exp(-11 * dt);
  }

  // ---- drawing
  resize() {
    this.W = innerWidth; this.H = innerHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.over.width = this.W * dpr; this.over.height = this.H * dpr; this.dpr = dpr;
    this.scale = Math.min(dpr, 1.6, Math.sqrt(2.1e6 / (this.W * this.H))) * this.quality;
    this.canvas.width = Math.round(this.W * (this.gl ? this.scale : dpr));
    this.canvas.height = Math.round(this.H * (this.gl ? this.scale : dpr));
    if (this.gl) this.#floor();
    this.onresize?.();
  }

  #adapt(ms) {
    if (this.forced || !this.gl || ms > 1000) return;
    this.frames++;
    if (this.frames < 12) return; // the first frames compile shaders
    this.slow += ms;
    if (this.frames < 42) return;
    const mean = this.slow / 30; this.frames = 12; this.slow = 0;
    if (mean < 30) return;
    if (this.quality > 0.5 && mean < 90) { this.quality *= 0.72; this.resize(); }
    else this.flat();
  }

  /** Give up on the shader: swap in a fresh canvas and draw plainly. */
  flat() {
    const c = this.canvas.cloneNode(); this.canvas.replaceWith(c); this.canvas = c;
    this.gl = null; this.resize();
  }

  draw() {
    const jx = this.shake > 0.2 ? Math.sin(this.time * 91) * this.shake : 0, jy = this.shake > 0.2 ? Math.cos(this.time * 77) * this.shake : 0;
    this.cam = [jx, jy];
    if (this.gl) this.#glDraw(); else this.#flatDraw();
    const c = this.pen;
    c.setTransform(this.dpr, 0, 0, this.dpr, jx * this.dpr, jy * this.dpr);
    c.clearRect(-20, -20, this.W + 40, this.H + 40);
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const s of this.sparks) {
      const k = 1 - s.age / s.life;
      c.strokeStyle = heatColour(s.heat * (0.35 + 0.65 * k), Math.min(1, k * 1.6)); c.lineWidth = s.size * (0.4 + k * 0.6);
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 0.028, s.y - s.vy * 0.028); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    for (const s of this.steam) {
      const k = 1 - s.age / s.life, g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
      g.addColorStop(0, `rgba(205,222,228,${0.2 * k})`); g.addColorStop(1, 'rgba(205,222,228,0)');
      c.fillStyle = g; c.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
    }
  }

  /** Every piece as x, y, half length, radius. */
  #shapes() {
    const list = [];
    for (const l of this.lumps) {
      const jx = l.shake > 0.3 ? Math.sin(this.time * 95 + l.seed * 9) * l.shake : 0;
      const wide = 1 + l.squash * 0.10, thin = 1 - l.squash * 0.10;
      for (const p of l.pieces) {
        if (list.length >= MAX) break;
        const w = p.w1 * l.size;
        let r = l.r * thin, a = Math.max(0.5, w / 2 - l.r * 0.4) * wide;
        if (l.box) { r = l.box.h / 2; a = Math.max(0.5, l.box.w / 2 - r); }
        list.push({ l, p, x: l.x + jx + p.ox * l.size, y: l.y + p.oy * l.size, a, r, w });
      }
    }
    return list;
  }

  #flatDraw() {
    const c = this.canvas.getContext('2d'), d = this.dpr;
    c.setTransform(d, 0, 0, d, this.cam[0] * d, this.cam[1] * d);
    if (!this.back || this.back.w !== this.W || this.back.h !== this.H) {
      const b = document.createElement('canvas'); b.width = this.W; b.height = this.H; b.w = this.W; b.h = this.H;
      const x = b.getContext('2d');
      x.fillStyle = '#14191b'; x.fillRect(0, 0, b.width, b.height);
      x.save(); x.translate(this.W * 0.36, -30); x.transform(1, 0, -0.42, 1, 0, 0); x.filter = 'blur(10px)';
      const m = Math.max(this.W, this.H);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(150,180,190,${0.17 - j * 0.035})`; x.fillRect(i * m * 0.15, j * m * 0.24, m * 0.13, m * 0.215); }
      x.restore();
      this.back = b;
    }
    c.drawImage(this.back, 0, 0, this.W, this.H);
    const bar = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, Math.min(r, h / 2)); };
    for (const m of this.hollows) {
      c.globalAlpha = m.show; bar(m.x, m.y, m.w, m.h, m.r ?? 20);
      c.fillStyle = m.water ? '#0d3039' : '#090c0d'; c.fill(); c.strokeStyle = m.glow > 0.1 ? heatColour(0.55) : 'rgba(190,205,210,.32)'; c.lineWidth = 1.5; c.stroke();
    }
    c.globalAlpha = 1;
    for (const r of this.rings) { c.beginPath(); c.arc(r.x, r.y, 30 + r.age * 620, 0, 7); c.strokeStyle = heatColour(0.7, 0.4 * (1 - r.age / 1.1)); c.lineWidth = 10 * (1 - r.age); c.stroke(); }
    const shapes = this.#shapes();
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const s of shapes) if (s.l.heat > 0.08) {
      const R = s.a + s.r * 3, g = c.createRadialGradient(0, 0, s.r * 0.5, 0, 0, R);
      g.addColorStop(0, heatColour(s.l.heat, 0.22 * s.l.alpha)); g.addColorStop(1, heatColour(s.l.heat, 0));
      c.save(); c.translate(s.x, s.y); c.scale(1, Math.min(1, (s.r * 3) / R)); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); c.restore();
    }
    c.restore();
    const cold = (l) => l.crack > 0.4 || l.heat < 0.13;
    for (const grow of [1.5, 0]) for (const s of shapes) {
      c.globalAlpha = s.l.alpha; bar(s.x, s.y, (s.a + s.r + grow) * 2, (s.r + grow) * 2, 99);
      if (grow) { c.fillStyle = heatColour(Math.max(0, s.l.heat - 0.3)); c.fill(); continue; }
      const next = shapes[shapes.indexOf(s) + 1]; // close the waist between two pieces of one word
      if (next?.l === s.l && Math.abs(next.y - s.y) < 6) c.rect(s.x, s.y - s.r, next.x - s.x, s.r * 2);
      const g = c.createLinearGradient(0, s.y - s.r, 0, s.y + s.r), h = cold(s.l) ? 0 : s.l.heat;
      g.addColorStop(0, heatColour(Math.min(1, h + 0.1))); g.addColorStop(0.5, heatColour(h)); g.addColorStop(1, cold(s.l) ? '#2c3337' : heatColour(Math.max(0.14, h - 0.24)));
      c.fillStyle = g; c.fill();
    }
    for (const s of shapes) if (s.l.crack > 0.15) { // cracks: a few jagged lines, the same ones each frame
      c.strokeStyle = heatColour(0.5, Math.min(1, s.l.crack * 1.2) * s.l.alpha); c.lineWidth = 1.6; c.beginPath();
      for (let i = 0; i < 9; i++) { let x = s.x + Math.sin(i * 7.1 + s.l.seed * 30) * (s.a + s.r * 0.6), y = s.y - s.r * 0.92; c.moveTo(x, y); for (let j = 1; j < 6; j++) { x += Math.sin(i * 12.9 + j * 5.3) * s.r * 0.42; y += s.r * 0.36; c.lineTo(x, y); } }
      c.stroke();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const s of shapes) {
      if (s.p.blank) continue;
      c.globalAlpha = s.l.alpha; c.font = `${s.l.size}px ${FACE}`; c.fillStyle = s.l.crack > 0.4 || s.l.heat < 0.33 ? '#efe8d8' : '#2a0b02';
      c.fillText(s.p.text, s.x, s.y + s.l.size * 0.05);
    }
    c.globalAlpha = 1;
  }

  // ---- WebGL
  #glStart() {
    const gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.flat(); }, { once: true });
    const build = (frag) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; return { p, u: (n) => (u[n] ??= gl.getUniformLocation(p, n)) };
    };
    this.main = build(MAIN); this.sand = build(FLOOR);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (unit, filter) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.atlas = tex(0, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SLOT.w * SLOT.cols, SLOT.h * SLOT.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.sandTex = tex(1, gl.LINEAR);
    this.frame = gl.createFramebuffer();
    const s = document.createElement('canvas'); s.width = SLOT.w; s.height = SLOT.h;
    this.plate = s.getContext('2d', { willReadFrequently: true });
    this.data = { A: new Float32Array(MAX * 4), B: new Float32Array(MAX * 4), C: new Float32Array(MAX * 4), H: new Float32Array(HOLLOWS * 4), K: new Float32Array(HOLLOWS * 4), ring: new Float32Array(12) };
  }

  #floor() {
    const { gl } = this, w = this.canvas.width, h = this.canvas.height;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.sandTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sandTex, 0);
    gl.viewport(0, 0, w, h); gl.useProgram(this.sand.p);
    gl.uniform2f(this.sand.u('R'), this.W, this.H); gl.uniform1f(this.sand.u('S'), w / this.W);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Cast the letters of a piece into its own strip of the atlas: sharp in red, molten in green. */
  #cast(p) {
    const { gl, plate: c } = this;
    p.slot = this.free.pop() ?? 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, SLOT.w, SLOT.h);
    let font = SLOT.font;
    if (p.w1 * font > SLOT.w - 40) font = (SLOT.w - 40) / p.w1;
    p.font = font; p.cast = p.text;
    c.font = `${font}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalCompositeOperation = 'lighter';
    const y = SLOT.h / 2 + font * 0.05;
    c.fillStyle = '#f00'; c.fillText(p.text, SLOT.w / 2, y);
    c.shadowColor = '#0f0'; c.shadowBlur = 13; c.shadowOffsetX = 4000; // Safari has no canvas filters, but it has shadows
    c.fillText(p.text, SLOT.w / 2 - 4000, y); c.fillText(p.text, SLOT.w / 2 - 4000, y);
    c.shadowColor = 'transparent'; c.shadowOffsetX = 0; c.shadowBlur = 0;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (p.slot % SLOT.cols) * SLOT.w, Math.floor(p.slot / SLOT.cols) * SLOT.h, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas);
    this.stale = true;
  }
  #release(l) { for (const p of l.pieces) if (p.slot >= 0) { this.free.push(p.slot); p.slot = -1; } }

  #glDraw() {
    const { gl, main: { p, u }, data: D } = this;
    const shapes = this.#shapes();
    for (const s of shapes) if (!s.p.blank && (s.p.slot < 0 || s.p.cast !== s.p.text)) { if (s.p.slot >= 0) this.free.push(s.p.slot); this.#cast(s.p); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    if (this.stale) { gl.generateMipmap(gl.TEXTURE_2D); this.stale = false; }
    shapes.forEach((s, i) => {
      D.A.set([s.x, s.y, s.a, s.r], i * 4);
      D.B.set([s.l.heat, s.l.melt, s.l.crack, s.l.seed], i * 4);
      D.C.set([s.p.blank ? 0 : s.w, Math.max(0, s.p.slot), s.p.w1 * (s.p.font ?? SLOT.font), s.l.alpha], i * 4);
    });
    this.hollows.slice(0, HOLLOWS).forEach((m, i) => { D.H.set([m.x, m.y, m.w / 2, m.h / 2], i * 4); D.K.set([m.water ? 1 : 0, m.show, m.glow, m.r ?? 20], i * 4); });
    D.ring.fill(0);
    this.rings.forEach((r, i) => D.ring.set([r.x, r.y, 24 + r.age * 640, Math.max(0, r.power * (1 - r.age / 1.05) ** 1.6)], i * 4));
    gl.useProgram(p); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(u('R'), this.W, this.H); gl.uniform1f(u('S'), this.canvas.width / this.W); gl.uniform1f(u('T'), this.calm ? 1 : this.time % 600);
    gl.uniform1f(u('shiver'), this.calm ? 1 : 0); gl.uniform2f(u('cam'), ...this.cam);
    gl.uniform1i(u('N'), shapes.length); gl.uniform1i(u('NH'), Math.min(HOLLOWS, this.hollows.length));
    for (const k of ['A', 'B', 'C', 'H', 'K', 'ring']) gl.uniform4fv(u(k), D[k]);
    gl.uniform1i(u('atlas'), 0); gl.uniform1i(u('sandTex'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** Loose prefixes and endings are written with a hyphen that melts away in the weld. */
export const bare = (text) => text.replace(/^-|-$/g, '');
