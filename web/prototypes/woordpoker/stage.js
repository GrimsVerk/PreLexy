// The table seen straight from above. World units are screen pixels, so painting and page line up:
// x to the right, y down, z towards the player.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FACE, INK } from './paint.js';

const THICK = 0.15;
const KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's'];
// how a tile breaks; the English on the lower half stays in one piece
const SHARDS = [
  [[-0.5, 0.5], [0.12, 0.5], [0.06, 0.3], [0.13, 0.17], [0.03, -0.05], [-0.14, -0.02], [-0.3, -0.12], [-0.5, -0.07]],
  [[0.12, 0.5], [0.5, 0.5], [0.5, -0.16], [0.32, -0.12], [0.19, -0.17], [0.03, -0.05], [0.13, 0.17], [0.06, 0.3]],
  [[-0.5, -0.07], [-0.3, -0.12], [-0.14, -0.02], [0.03, -0.05], [0.19, -0.17], [0.32, -0.12], [0.5, -0.16], [0.5, -0.5], [-0.5, -0.5]],
];

function texture(canvas, colour = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const drawTo = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); return c; };

export class Stage {
  constructor(canvas, { calm = false } = {}) {
    this.calm = calm;
    this.things = new Set();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 10, 6000);
    this.#lights();
    this.#materials();
    this.table = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.25 }));
    this.table.receiveShadow = true;
    this.scene.add(this.table);
    this.#dust();
    this.last = performance.now();
    this.awakeUntil = this.last + 1500;
    const frame = (now) => { requestAnimationFrame(frame); this.#frame(now); };
    requestAnimationFrame(frame);
  }

  #lights() {
    // one lamp low over the table, the moon through a tall window
    this.lamp = new THREE.SpotLight('#ffecd0', 3.7, 0, 0.62, 1, 0);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.radius = 5;
    this.lamp.shadow.bias = -0.0006;
    this.scene.add(this.lamp, this.lamp.target);
    this.moon = new THREE.DirectionalLight('#8fb0ff', 0.5);
    this.scene.add(this.moon, new THREE.HemisphereLight('#9db7ff', '#20305e', 0.42));

    // what the glaze reflects: the lamp and the panes of the window
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 12), new THREE.MeshBasicMaterial({ color: '#0b1332', side: THREE.BackSide })));
    const glow = (c, k, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    glow('#ffd9a0', 7, 8, 8, -17, 17, 20);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) glow('#a9c4ff', 3, 4.2, 5, 17 + i * 5.2, 3 - j * 6, 19 - i * 3);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(room, 0.015, 1, 100).texture;
    pm.dispose();
  }

  #materials() {
    // glaze is never flat: it pools and it crackles
    const bump = texture(drawTo(256, (c, S) => {
      c.fillStyle = '#808080'; c.fillRect(0, 0, S, S);
      for (let i = 0; i < 130; i++) {
        const x = Math.random() * S, y = Math.random() * S, r = 10 + Math.random() * 38;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        const v = Math.random() < 0.5 ? 255 : 0;
        g.addColorStop(0, `rgba(${v},${v},${v},.14)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
        c.fillStyle = g; c.fillRect(0, 0, S, S);
      }
    }), false);
    this.glaze = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0, bumpMap: bump, bumpScale: 2.6, envMapIntensity: 0.5 });
    const rim = texture(drawTo(128, (c, S) => { c.fillStyle = 'rgb(0,60,0)'; c.fillRect(0, 0, S, S); c.strokeStyle = 'rgb(0,80,255)'; c.lineWidth = S * 0.035; c.strokeRect(S * 0.026, S * 0.026, S * 0.948, S * 0.948); }), false);
    this.gilt = this.glaze.clone();
    Object.assign(this.gilt, { metalnessMap: rim, metalness: 1, envMapIntensity: 1 });
    this.clay = new THREE.MeshStandardMaterial({ roughness: 0.96, color: '#fff', map: texture(drawTo(128, (c, S) => {
      c.fillStyle = '#b4693f'; c.fillRect(0, 0, S, S);
      for (let i = 0; i < 900; i++) { c.fillStyle = ['#8a4a2a', '#cf8a5c', '#d9a57c', '#70381f'][i % 4]; c.globalAlpha = 0.35; c.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 3, 1 + Math.random() * 2); }
    })) });
    this.gold = new THREE.MeshStandardMaterial({ color: '#e8b04a', metalness: 1, roughness: 0.24, emissive: '#7a4a08', emissiveIntensity: 0.6 });
    this.box = new RoundedBoxGeometry(1, 1, THICK, 3, 0.035);
    // rounded boxes spread the picture over their corners too; pin it to the flat of the tile
    const pos = this.box.attributes.position, uv = this.box.attributes.uv, nor = this.box.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(nor.getZ(i)) > 0.4) uv.setXY(i, nor.getZ(i) > 0 ? pos.getX(i) + 0.5 : 0.5 - pos.getX(i), pos.getY(i) + 0.5);
    }
    this.pieces = SHARDS.map((pts) => {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: THICK, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 2, bevelOffset: -0.008 });
      const p = g.attributes.position, u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5);
      g.translate(0, 0, -THICK / 2);
      return g;
    });
    const pts = [[0, 0.02], [0.3, 0.02], [0.35, 0.028], [0.39, 0.055], [0.47, 0.085], [0.495, 0.092], [0.5, 0.085], [0.48, 0.07], [0.38, 0.02], [0.3, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    this.dish = new THREE.LatheGeometry(pts, 72);
    this.dish.rotateX(Math.PI / 2);
    const dp = this.dish.attributes.position, du = this.dish.attributes.uv;
    for (let i = 0; i < dp.count; i++) du.setXY(i, dp.getX(i) + 0.5, dp.getY(i) + 0.5);
  }

  #dust() {
    const N = 420;
    this.motes = { n: N, i: 0, pos: new Float32Array(N * 3).fill(-9999), vel: new Float32Array(N * 3), life: new Float32Array(N), size: new Float32Array(N), alpha: new Float32Array(N) };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.motes.pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.motes.size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.motes.alpha, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aSize; attribute float aAlpha; varying float a; void main(){ a = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = aSize; }',
      fragmentShader: 'varying float a; void main(){ vec2 p = gl_PointCoord - .5; float d = max(0., 1. - length(p) * 2.); gl_FragColor = vec4(mix(vec3(1.,.62,.16), vec3(1.,.95,.75), d), a * d * d * 1.6); }',
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
    this.scene.add(this.points);
  }

  /** Gold dust. */
  sparkle(x, y, n = 20, { speed = 160, z = 40, up = 0, spread = 6, rim = 0 } = {}) {
    if (this.calm) return;
    const m = this.motes;
    for (let k = 0; k < n; k++) {
      const i = (m.i = (m.i + 1) % m.n), a = Math.random() * 6.3, v = speed * (0.2 + Math.random());
      let ox = (Math.random() - 0.5) * spread, oy = (Math.random() - 0.5) * spread;
      if (rim) { const e = (Math.random() - 0.5) * rim, side = Math.random() < 0.5 ? rim / 2 : -rim / 2; [ox, oy] = Math.random() < 0.5 ? [e, side] : [side, e]; } // from the edge, never over the word
      m.pos.set([x - this.w / 2 + ox, this.h / 2 - y + oy, z], i * 3);
      if (rim) { m.vel.set([ox * v / 40, oy * v / 40 + up, Math.random() * 60], i * 3); m.life[i] = 0.4 + Math.random() * 0.6; m.size[i] = (3 + Math.random() * 8) * this.renderer.getPixelRatio(); continue; }
      m.vel.set([Math.cos(a) * v, Math.sin(a) * v + up, Math.random() * 60], i * 3);
      m.life[i] = 0.45 + Math.random() * 0.75;
      m.size[i] = (3 + Math.random() * 9) * this.renderer.getPixelRatio();
    }
    this.wake(1600);
  }

  /** A thread of gold jumps from one tile to the next. */
  arc(a, b) {
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      setTimeout(() => this.sparkle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * Math.abs(b.x - a.x) * 0.45 - 20, 3, { speed: 26, spread: 3 }), t * 170);
    }
  }

  resize(w, h, cloth) {
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.set(0, 0, h / 2 / Math.tan((this.camera.fov * Math.PI) / 360));
    this.camera.updateProjectionMatrix();
    const big = Math.max(w, h);
    // far enough up the table that its glare never lies on a word
    const high = big * 0.95;
    this.lamp.position.set(-w * 0.14, h * (w > h ? 0.62 : 0.47) * (1 + high / this.camera.position.z), high);
    this.lamp.target.position.set(0, -h * 0.06, 0);
    this.lamp.angle = Math.min(1, Math.atan(0.6));
    this.lamp.shadow.camera.near = 50; this.lamp.shadow.camera.far = big * 2.4;
    this.moon.position.set(w, -h * 0.3, 700);
    this.table.scale.set(w * 1.02, h * 1.02, 1);
    this.table.material.map?.dispose();
    this.table.material.map = texture(cloth);
    this.table.material.needsUpdate = true;
    this.wake();
  }

  wake(ms = 700) { this.awakeUntil = Math.max(this.awakeUntil, performance.now() + ms); }

  #thing(group, at) {
    const thing = {
      group, now: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 100, ...at }, to: null, vel: Object.fromEntries(KEYS.map((k) => [k, 0])), stiff: 210, damp: 21,
    };
    thing.to = { ...thing.now };
    this.things.add(thing);
    this.scene.add(group);
    this.wake();
    return thing;
  }

  /** A square tile with a painted front and back. kind: 'plain' | 'gold' | 'black'. */
  tile(front, back, { kind = 'plain', mask = null, ...at } = {}) {
    const group = new THREE.Group();
    const base = kind === 'gold' ? this.gilt : this.glaze;
    const skin = (canvas) => { const m = base.clone(); m.map = texture(canvas); m.bumpMap = base.bumpMap; return m; };
    const f = skin(front);
    if (mask) { f.metalnessMap = texture(mask, false); f.metalness = 1; f.envMapIntensity = 1.2; f.roughness = 0.34; f.emissiveMap = f.map; f.emissive.set('#8a6a3a'); }
    const b = back ? skin(back) : this.clay;
    const mesh = new THREE.Mesh(this.box, [this.clay, this.clay, this.clay, this.clay, f, b]);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    const t = this.#thing(group, at);
    return Object.assign(t, { mesh, f, b, skin });
  }

  repaint(tile, side, canvas) {
    const m = tile[side];
    if (m === this.clay) { tile[side] = tile.skin(canvas); tile.mesh.material = [...tile.mesh.material.slice(0, 4), tile.f, tile.b]; }
    else if (m.map.image === canvas) m.map.needsUpdate = true;
    else { m.map.dispose(); m.map = texture(canvas); }
    this.wake();
  }

  plate(canvas, at) {
    const m = this.glaze.clone();
    m.map = texture(canvas); m.bumpMap = this.glaze.bumpMap; m.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(this.dish, m);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new THREE.Group();
    group.add(mesh);
    return Object.assign(this.#thing(group, at), { mesh, f: m });
  }

  /** Send something somewhere. Heavy things overshoot a little and settle. */
  move(thing, to, { stiff = 210, damp = 21, now = false } = {}) {
    Object.assign(thing.to, to);
    thing.stiff = stiff; thing.damp = this.calm ? 2 * Math.sqrt(stiff) : damp;
    if (now) { Object.assign(thing.now, to); for (const k of KEYS) thing.vel[k] = 0; }
    this.wake(1400);
  }

  kick(thing, vel) { if (!this.calm) for (const k in vel) thing.vel[k] += vel[k]; this.wake(); }

  dim(thing, amount) {
    for (const m of [thing.f, thing.b]) if (m && m !== this.clay) m.color.setScalar(1 - amount);
    this.wake();
  }

  heat(thing, amount) {
    for (const m of [thing.f, thing.b]) if (m && m !== this.clay) { const k = Math.min(1, amount); m.color.setRGB(1, 1 - 0.62 * k, 1 - 0.9 * k); m.emissive.set('#ff4a00'); m.emissiveIntensity = amount * 0.4; }
    this.wake();
  }

  /** Break a tile that lies face down, so its truth side is up. mended: gold holds it together. */
  shatter(tile, mended = false) {
    tile.mesh.visible = false;
    const flip = new THREE.Group();
    flip.rotation.y = Math.PI; // the pieces carry the back, so they face with it
    const gap = mended ? 0.011 : 0.03;
    const push = [[-0.8, 1], [1, 0.7], [0.1, -1]];
    this.pieces.forEach((g, i) => {
      const piece = new THREE.Mesh(g, [tile.b, this.clay]);
      piece.castShadow = piece.receiveShadow = true;
      piece.userData.goal = { x: push[i][0] * gap, y: push[i][1] * gap, r: mended ? 0 : [0.07, -0.09, 0.025][i] };
      flip.add(piece);
    });
    if (mended) {
      const seam = new THREE.Mesh(this.box, this.gold);
      seam.scale.set(0.985, 0.985, 0.93);
      flip.add(seam);
    }
    tile.group.add(flip);
    tile.shards = flip;
    this.wake(1500);
  }

  drop(thing) {
    this.things.delete(thing);
    this.scene.remove(thing.group);
    for (const m of [thing.f, thing.b]) if (m && m !== this.clay) { m.map?.dispose(); m.dispose(); }
    this.wake();
  }

  shake(power) { if (!this.calm) { this.jolt = Math.min(6, power); this.wake(); } }

  #frame(now) {
    const real = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    if (now > this.awakeUntil || !this.w) return;
    let moving = false;
    const steps = Math.max(1, Math.ceil(real / 0.008));
    const dt = real / steps;
    for (const t of this.things) {
      for (const k of KEYS) {
        let p = t.now[k], v = t.vel[k];
        const goal = t.to[k];
        if (p === goal && !v) continue;
        for (let i = 0; i < steps; i++) { v += ((goal - p) * t.stiff - v * t.damp) * dt; p += v * dt; }
        const fine = k[0] === 'r' ? 0.001 : 0.05;
        if (Math.abs(goal - p) < fine && Math.abs(v) < fine * 8) { p = goal; v = 0; } else moving = true;
        t.now[k] = p; t.vel[k] = v;
      }
      const g = t.group, n = t.now;
      g.position.set(n.x - this.w / 2, this.h / 2 - n.y, Math.max(0, n.z) + (THICK * n.s) / 2);
      if (t.mesh.geometry === this.dish) g.position.z = Math.max(0, n.z);
      g.rotation.set(n.rx, n.ry, n.rz, 'ZXY');
      g.scale.setScalar(Math.max(0.01, n.s));
      if (t.shards) for (const p of t.shards.children) if (p.userData.goal) {
        const q = p.userData.goal, k = 1 - Math.exp(-real * 16);
        p.position.x += (q.x - p.position.x) * k; p.position.y += (q.y - p.position.y) * k; p.rotation.z += (q.r - p.rotation.z) * k;
      }
    }
    const m = this.motes;
    for (let i = 0; i < m.n; i++) {
      if (m.life[i] <= 0) { m.alpha[i] = 0; continue; }
      moving = true;
      m.life[i] -= real; m.alpha[i] = Math.min(1, m.life[i] * 2.2);
      const drag = Math.exp(-real * 2.6);
      for (let k = 0; k < 3; k++) { m.vel[i * 3 + k] *= drag; m.pos[i * 3 + k] += m.vel[i * 3 + k] * real; }
      m.pos[i * 3 + 1] -= 34 * real;
    }
    for (const a of ['position', 'aSize', 'aAlpha']) this.points.geometry.attributes[a].needsUpdate = true;
    if (moving) this.wake(250);
    if (this.jolt > 0.1) { this.camera.position.x = (Math.random() - 0.5) * 2 * this.jolt; this.camera.position.y = (Math.random() - 0.5) * 2 * this.jolt; this.jolt *= Math.exp(-real * 15); this.wake(200); }
    else if (this.jolt) { this.camera.position.x = this.camera.position.y = 0; this.jolt = 0; this.wake(100); }
    this.renderer.render(this.scene, this.camera);
  }
}
export { FACE, INK };
