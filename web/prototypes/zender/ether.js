// The night sky above the dial: a live spectrogram bent into a fan. Voices rise from the scale as
// glowing traces; words condense out of the static when the needle comes close.
import { BANDS } from './spectrum.js';

const COLS = 1024, ROWS = 256, SPAN = 1.12, RATE = 48; // columns cover -SPAN..SPAN
const plain = (line) => line.map((p) => p.t).join(' ');
const SPREAD = 44; // columns a voice takes to either side of its carrier

const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const FRAG = `
precision highp float;
uniform vec2 res; uniform float dpr, time, head, r2, L, F, half_, bend, speed, needle, hush, dawn, pulse, pulseU, textK, torn, warm, still;
uniform vec2 c; uniform sampler2D ring, text;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec4 row(float u, float age){ return texture2D(ring, vec2((u/${SPAN.toFixed(2)}+1.)*.5, (head-1.-age)/${ROWS}.+.002)); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y*dpr-gl_FragCoord.y)/dpr;
  vec2 d = p-c; float r = length(d);
  float a = atan(d.x, -d.y)/half_, s = d.x/(res.x*.5);
  float u = mix(a, s, smoothstep(r2, r2+L, r)*bend);
  float far = max(0., r-r2), age = far/speed;
  float inside = smoothstep(1.1, .97, abs(u));
  float fade = exp(-far/(F*1.15))*smoothstep(248., 190., age);
  float beam = exp(-pow((u-needle)/.075, 2.));
  float wide = exp(-pow((u-needle)/.3, 2.));

  // night, with a cold glow where the scale lights the air
  vec3 night = mix(vec3(.010,.028,.050), vec3(.022,.098,.128), exp(-far/(F*.75)));
  vec3 morning = mix(vec3(.93,.60,.42), vec3(.30,.47,.56), smoothstep(0., 1., p.y<c.y ? far/(F*1.3) : 0.));
  morning = mix(vec3(1.,.80,.58), morning, smoothstep(0., F*.5, far));
  vec3 col = mix(night, morning, dawn);

  // static
  vec4 t = row(u, age);
  float grain = t.r*t.r;
  vec3 cold = mix(vec3(.13,.36,.43), vec3(.62,.86,.86), grain);
  float lit = (.20+.30*wide+.62*beam)*(1.-hush*.86)*inside*fade*(1.-dawn);
  col += cold*grain*lit;
  col += vec3(.10,.28,.32)*(beam*.34+wide*.10)*inside*(fade*.8+.2)*(1.-dawn)*(1.-hush*.5);

  // voices: a bright core and the light it throws
  float core = t.g, glow = 0.;
  for (int i=-4; i<=4; i++) { float k = float(i); glow += row(u+k*.011, age+abs(k)*.4).g*(1.-abs(k)*.17); }
  glow /= 5.;
  float near = .52+.75*wide;
  vec3 ember = mix(vec3(.52,.13,.05), vec3(1.,.56,.18), smoothstep(.05,.6,core));
  ember = mix(ember, vec3(1.,.93,.74), smoothstep(.55,1.,core*near));
  float vf = exp(-far/(F*1.5))*smoothstep(250.,200.,age)*(1.-dawn*.6);
  col += ember*core*near*1.15*vf*inside + vec3(.85,.30,.10)*glow*near*.42*vf*inside;

  // jammer: torn white hatching
  float jam = t.b*step(.5, fract((far*.09)+u*40.));
  col = mix(col, vec3(.80,.90,.88), jam*.55*fade*inside);

  // a ring runs out over the band when a voice is caught
  float ring1 = exp(-pow((r-r2-pulse*900.)/(14.+pulse*70.), 2.))*(1.-pulse)*step(.001,pulse);
  col += vec3(1.,.72,.38)*ring1*.8*(.35+exp(-pow((u-pulseU)/.5,2.)));

  // words out of static
  if (textK > .003) {
    float loose = 1.-textK, tick = floor(time*(still>.5?2.:14.));
    vec2 cell = floor(p/2.5);
    vec2 push = vec2(noise(p*.045+tick*1.7)-.5, noise(p*.05+tick*2.3+9.)-.5)*loose*46. + vec2(hash(cell+tick)-.5, hash(cell-tick)-.5)*loose*34.;
    push.x += torn*(step(.5,noise(vec2(floor(p.y/7.), 3.)))-.5)*8.;
    vec2 q = (p+push)/res;
    vec4 w = texture2D(text, vec2(q.x, 1.-q.y));
    vec4 b = texture2D(text, vec2(p.x/res.x, 1.-p.y/res.y));
    float keep = step(hash(cell+tick*.37), textK*textK*1.25);
    float m = w.r*mix(keep*(.35+.65*textK), 1., smoothstep(.86,1.,textK));
    float hollow = torn*step(.5, fract(p.y/4.));
    m *= 1.-hollow*.55;
    col *= 1.-b.g*textK*textK*.72*(1.-dawn);
    vec3 ink = mix(mix(vec3(1.,.95,.80), vec3(1.,.80,.46), warm*.4), vec3(.70,.84,.86), torn);
    col += vec3(1.,.48,.14)*b.g*textK*textK*.36*(1.-torn);
    col = mix(col, ink, clamp(m,0.,1.));
  }
  col += (hash(gl_FragCoord.xy+fract(time))-.5)*.018;
  gl_FragColor = vec4(col, 1.);
}`;

export class Ether {
  constructor(canvas, still) {
    this.canvas = canvas;
    this.still = still;
    this.head = 0;
    this.owed = 0;
    this.hush = 0; this.dawn = 0; this.pulse = 0; this.pulseU = 0; this.textK = 0; this.torn = 0;
    this.goal = { hush: 0, dawn: 0, textK: 0 };
    this.crackle = 0;
    this.line = new Uint8Array(COLS * 4);
    this.sheet = document.createElement('canvas');
    this.word = '';
    const gl = (this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }));
    if (!gl) { this.flat = canvas.getContext('2d'); return; }
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const setup = () => {
      const prog = gl.createProgram();
      gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog); gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.at = {};
      for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const { name } = gl.getActiveUniform(prog, i);
        this.at[name] = gl.getUniformLocation(prog, name);
      }
      const texture = (unit, wrapT) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return t;
      };
      this.ringTex = texture(0, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.textTex = texture(1, gl.CLAMP_TO_EDGE);
      gl.uniform1i(this.at.ring, 0); gl.uniform1i(this.at.text, 1);
      if (this.word) this.#print();
    };
    setup();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { setup(); this.lost = false; if (this.g) this.resize(this.g); });
  }

  resize(g) {
    this.g = g;
    this.dpr = Math.min(g.phone ? 1.5 : 1.25, devicePixelRatio || 1);
    this.canvas.width = Math.round(g.W * this.dpr); this.canvas.height = Math.round(g.H * this.dpr);
    this.gl?.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (this.word) this.#print();
  }

  /** Put a word, or lines of { t, a: brightness }, in the static. How far it has condensed is `goal.textK`. */
  say(text, { y = null, size = null, torn = 0 } = {}) {
    const key = `${typeof text === 'string' ? text : JSON.stringify(text)}|${y ?? this.home()}|${size}`;
    this.torn = torn;
    if (key === this.key) return;
    this.key = key; this.word = text; this.spot = { y, size };
    this.#print();
  }

  reprint() { if (this.word) this.#print(); }

  #lines() { return typeof this.word === 'string' ? [[{ t: this.word, a: 1 }]] : this.word; }

  #print() {
    const { g, sheet, dpr } = this;
    if (!g) return;
    const scale = Math.max(1, Math.min(2, dpr * 1.2));
    sheet.width = Math.round(g.W * scale); sheet.height = Math.round(g.H * scale);
    const x = sheet.getContext('2d', { willReadFrequently: false });
    x.setTransform(scale, 0, 0, scale, 0, 0);
    x.fillStyle = '#000'; x.fillRect(0, 0, g.W, g.H);
    const lines = this.#lines();
    const room = g.phone ? g.W - 36 : g.low ? Math.max(g.W * 0.24, g.W - (typeof this.word === 'string' ? 890 : 690)) : Math.max(g.W * 0.3, Math.min(g.W * 0.62, g.W - 700 * g.k));
    let size = this.spot.size ?? (g.phone ? 74 : 128 * g.k);
    const font = (s) => `${s}px Federo, Futura, "Century Gothic", sans-serif`;
    x.font = font(size);
    const widest = Math.max(...lines.map((l) => x.measureText(plain(l)).width));
    if (widest > room) size *= room / widest;
    x.font = font(size);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const y0 = (this.spot.y ?? this.home()) - ((lines.length - 1) * size * 1.12) / 2;
    x.globalCompositeOperation = 'lighter';
    // green: soft light around the letters, red: the letters
    lines.forEach((l, i) => {
      const y = y0 + i * size * 1.12;
      x.shadowColor = '#0f0'; x.shadowOffsetX = g.W * 2 * scale;
      for (const blur of [size * 0.5, size * 0.22]) { x.shadowBlur = blur * scale; x.fillStyle = '#0f0'; x.fillText(plain(l), g.cx - g.W * 2, y); }
      x.shadowColor = 'transparent'; x.shadowOffsetX = 0; x.shadowBlur = 0;
      let left = g.cx - x.measureText(plain(l)).width / 2;
      x.textAlign = 'left';
      for (const { t, a } of l) { x.fillStyle = `rgb(${Math.round(255 * a)},0,0)`; x.fillText(t, left, y); left += x.measureText(`${t} `).width; }
      x.textAlign = 'center';
    });
    x.globalCompositeOperation = 'source-over';
    if (!this.gl || this.lost) return;
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  /** Where words appear. */
  home() { const { g } = this; return g.phone ? Math.min(g.reach - 130, (this.under ?? 160) + 48) : Math.max(74 * g.k, g.reach * 0.34); }

  burst(u) { this.pulse = 0.001; this.pulseU = u; }

  #row(stations, jammer, now) {
    const { line } = this;
    const burst = Math.random() < 0.012 + this.crackle ? 90 : 0;
    this.crackle = 0;
    for (let i = 0; i < COLS; i++) {
      const v = Math.random();
      line[i * 4] = Math.min(255, 60 + v * v * 170 + burst * Math.random());
      line[i * 4 + 1] = line[i * 4 + 2] = 0; line[i * 4 + 3] = 255;
    }
    for (const st of stations) {
      if (st.on < 0.01) continue;
      const mid = Math.round(((st.u / SPAN + 1) / 2) * COLS);
      const f = st.frame(now);
      for (let j = -SPREAD; j <= SPREAD; j++) {
        const i = mid + j;
        if (i < 0 || i >= COLS) continue;
        const b = (Math.abs(j) / SPREAD) * (BANDS - 1), lo = Math.floor(b);
        let e = f < 0 ? 0 : st.spec.frames[f * BANDS + lo] * (1 - b + lo) + (st.spec.frames[f * BANDS + Math.min(BANDS - 1, lo + 1)] ?? 0) * (b - lo);
        e = e * e * 1.35;
        e = Math.max(e, 0.34 * Math.exp(-(j * j) / 5)); // the carrier
        line[i * 4 + 1] = Math.min(255, line[i * 4 + 1] + 255 * e * st.on);
      }
    }
    if (jammer) {
      const mid = Math.round(((jammer.u / SPAN + 1) / 2) * COLS), w = 58;
      for (let j = -w; j <= w; j++) if (mid + j >= 0 && mid + j < COLS) line[(mid + j) * 4 + 2] = 255 * jammer.on * (1 - Math.abs(j) / w);
    }
  }

  draw(now, dt, { stations, jammer, needle }) {
    const ease = (key, speed) => { this[key] += (this.goal[key] - this[key]) * Math.min(1, dt * speed); };
    ease('hush', this.goal.hush > this.hush ? 9 : 3); ease('dawn', 0.5);
    ease('textK', this.still ? 30 : this.goal.textK > this.textK ? 7 : 11);
    if (this.pulse) { this.pulse += dt / 0.9; if (this.pulse >= 1 || this.still) this.pulse = 0; }
    if (this.flat) return this.#drawFlat(stations, needle, now);
    if (this.lost) return;
    const { gl, at, g } = this;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ringTex);
    this.owed = Math.min(24, this.owed + dt * RATE * (this.still ? 0.35 : 1));
    const due = Math.floor(this.owed);
    this.owed -= due;
    for (let k = due - 1; k >= 0; k--) {
      this.#row(stations, jammer, now - k / RATE);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.head % ROWS, COLS, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.line);
      this.head = (this.head + 1) % (ROWS * 64);
    }
    const f = (name, ...v) => gl[`uniform${v.length}f`](at[name], ...v);
    f('res', g.W, g.H); f('dpr', this.dpr); f('time', now % 512); f('head', this.head % ROWS);
    f('c', g.cx, g.cy); f('r2', g.r2); f('L', g.L); f('F', Math.max(180, g.phone ? g.reach * 0.62 : g.reach * 1.1)); f('half_', g.half);
    f('bend', g.bend); f('speed', (g.phone ? 420 : 560 * g.k) / 200); f('needle', needle);
    f('hush', this.hush); f('dawn', this.dawn); f('pulse', this.pulse); f('pulseU', this.pulseU);
    f('textK', this.textK); f('torn', this.torn); f('warm', 1); f('still', this.still ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** No WebGL: plain traces and the word, still playable. */
  #drawFlat(stations, needle, now) {
    const { flat: x, g, dpr } = this;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#04121a'; x.fillRect(0, 0, g.W, g.H);
    x.lineWidth = 6;
    const ray = (u, style) => {
      const reach = Math.max(120, g.reach);
      x.strokeStyle = style; x.beginPath();
      x.moveTo(g.cx + g.r2 * Math.sin(u * g.half), g.cy - g.r2 * Math.cos(u * g.half));
      x.lineTo(g.cx + (g.r2 + reach) * Math.sin(u * g.half), g.cy - (g.r2 + reach) * Math.cos(u * g.half)); x.stroke();
    };
    for (const st of stations) {
      const f = st.frame(now);
      ray(st.u, `rgba(255,170,80,${st.on * (0.25 + (f < 0 ? 0 : 0.7 * st.spec.frames[f * BANDS + 3]))})`);
    }
    ray(needle, 'rgba(150,220,220,.35)');
    x.globalAlpha = this.textK; x.fillStyle = '#fff2cc'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lines = this.#lines().map(plain), size = Math.min(this.spot?.size ?? 90, (g.W * 1.5) / Math.max(4, ...lines.map((l) => l.length)));
    x.font = `${size}px Federo, sans-serif`;
    lines.forEach((l, i) => x.fillText(l, g.cx, (this.spot?.y ?? this.home()) + (i - (lines.length - 1) / 2) * size * 1.12));
    x.globalAlpha = 1;
  }
}
