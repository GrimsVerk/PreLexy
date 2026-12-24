// Ten seconds in a Dutch living room, from t = -4 to t = 6. Everything is a function of t,
// so time can stop, crawl, run backwards and jump. t = 0 is where the player walks in.
import { THREE } from './stage.js';
import { Person, track, span } from './people.js';
import { bake } from './bake.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Everything you can point at. The number is its identity in the picture. */
export const THINGS = [
  'oma', 'opa', 'joost', 'wil', 'sam', 'henk', 'kat', 'vis', 'dak', 'gat', 'tafel', 'taart', 'kabel', 'kast', 'raam', 'scherm', 'accu',
  'zekering', 'lamp', 'papier', 'koffie', 'snor', 'kom', 'stof', 'brievenbus', 'post', 'maan', 'tegel', 'gang', 'plank', 'bliksem', 'boek',
  'verwarming', 'doosje', 'fiets', 'stoel',
];
export const idOf = Object.fromEntries(THINGS.map((n, i) => [n, i + 1]));
const HOUSE = 60; // walls, floors: they have outlines but are not things

const EAVE = V(0, 2.95, 0.75);
const TILT = Math.atan2(1.75, 2.45);
/** A point on the roof: x along the house, s up the slope, h above the tiles. */
const onRoof = (x, s, h = 0) => [x, EAVE.y + s * Math.sin(TILT) + h * Math.cos(TILT), EAVE.z - s * Math.cos(TILT) + h * Math.sin(TILT)];
const HOLE = [1.2, 1.4];

function fishOutline(k = 1) {
  const p = [[0, 0.5], [0.13, 0.4], [0.2, 0.22], [0.31, 0.12], [0.2, 0.06], [0.17, -0.1], [0.07, -0.26], [0.24, -0.5], [0, -0.41], [-0.24, -0.5], [-0.07, -0.26], [-0.17, -0.1], [-0.2, 0.06], [-0.31, 0.12], [-0.2, 0.22], [-0.13, 0.4]];
  return p.map(([x, y]) => new THREE.Vector2(x * k, y * k));
}

/** A tube or a band of paper along moving control points. */
class Strand {
  constructor(stage, material, { width = null, radius = 0.02, steps = 60, sides = 5 }) {
    Object.assign(this, { width, radius, steps, sides: width ? 2 : sides });
    this.geo = new THREE.BufferGeometry();
    const n = (steps + 1) * this.sides;
    this.pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const index = [];
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j < this.sides; j++) {
        uv[(i * this.sides + j) * 2] = j; uv[(i * this.sides + j) * 2 + 1] = i / steps;
        if (i === steps || (width && j)) continue;
        const a = i * this.sides + j, b = i * this.sides + ((j + 1) % this.sides), c = a + this.sides, d = b + this.sides;
        index.push(a, b, c, b, d, c);
      }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(index);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  set(points, twist = 0) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => (Array.isArray(p) ? V(...p) : p)), false, 'centripetal');
    const p = V(), t = V(), a = V(), b = V();
    for (let i = 0; i <= this.steps; i++) {
      const f = i / this.steps;
      curve.getPoint(f, p);
      curve.getTangent(f, t);
      a.set(0, 0, 1).addScaledVector(t, -t.z).normalize();
      b.crossVectors(t, a);
      for (let j = 0; j < this.sides; j++) {
        const ang = this.width ? twist * Math.sin(f * 9) + 0.5 : (j / this.sides) * Math.PI * 2;
        const r = this.width ? (j ? 0.5 : -0.5) * this.width : this.radius;
        const k = (i * this.sides + j) * 3;
        this.pos[k] = p.x + (a.x * Math.cos(ang) + b.x * Math.sin(ang)) * r;
        this.pos[k + 1] = p.y + (a.y * Math.cos(ang) + b.y * Math.sin(ang)) * r;
        this.pos[k + 2] = p.z + (a.z * Math.cos(ang) + b.z * Math.sin(ang)) * r;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

export class World {
  constructor(stage) {
    this.stage = stage;
    this.t = 0;
    this.movers = [];
    this.anchor = {}; // name -> () => world position, for labels and the camera
    this.#house();
    this.#furniture();
    this.#outside();
    this.#people();
    this.#flying();
    this.#light();
    bake(stage, this);
    this.set(0);
  }

  // helpers -------------------------------------------------------------------------------------
  mesh(name, geo, tone, p, { r = [0, 0, 0], s = [1, 1, 1], parent = this.stage.scene, noShadow = false, ...o } = {}) {
    const id = typeof name === 'number' ? name : idOf[name];
    const m = new THREE.Mesh(geo, this.stage.material(id, tone, o));
    m.position.set(...p); m.rotation.set(...r); m.scale.set(...s);
    m.userData.noShadow = noShadow;
    parent.add(m);
    return m;
  }

  box(name, [w, h, d], tone, p, o) { return this.mesh(name, new THREE.BoxGeometry(w, h, d), tone, p, o); }

  group(...p) { const g = new THREE.Group(); g.position.set(...p); this.stage.scene.add(g); return g; }

  move(object, { pos, rot, scale, show }) {
    const f = [pos && track(pos), rot && track(rot), scale && track(scale)];
    this.movers.push((t) => {
      if (f[0]) object.position.set(...f[0](t));
      if (f[1]) object.rotation.set(...f[1](t));
      if (f[2]) { const s = f[2](t); Array.isArray(s) ? object.scale.set(...s) : object.scale.setScalar(Math.max(1e-3, s)); }
      if (show) object.visible = show(t);
    });
  }

  spot(name, where) { this.anchor[name] = typeof where === 'function' ? where : () => (Array.isArray(where) ? V(...where) : where.getWorldPosition(V())); }

  // the building --------------------------------------------------------------------------------
  #house() {
    const F = { side: THREE.FrontSide };
    this.box(HOUSE, [12.6, 0.4, 5.1], 0.16, [2, -0.21, -0.28]);
    this.mesh(HOUSE + 1, new THREE.PlaneGeometry(8.5, 4.95), 0.8, [0, 0.002, -0.24], { r: [-Math.PI / 2, 0, 0], pattern: 1, grain: [1, 0.55] });
    // back wall in pieces round the doorway to the hall
    const wall = (w, h, x, y) => this.mesh(HOUSE + 2, new THREE.PlaneGeometry(w, h), 0.98, [x, y, -2.6], { ...F, pattern: 4 });
    wall(0.75, 2.95, -3.88, 1.475);
    wall(0.85, 0.8, -3.08, 2.55);
    wall(6.92, 2.95, 0.8, 1.475);
    this.box(HOUSE + 3, [8.5, 0.12, 0.05], 0.95, [0, 0.06, -2.57]);
    // side walls: seen from outside they are not there
    for (const x of [-1, 1]) {
      const g = new THREE.PlaneGeometry(3.35, 2.95);
      this.mesh(HOUSE + 4, g, 0.8, [x * 4.25, 1.475, -0.925], { ...F, r: [0, (-x * Math.PI) / 2, 0], pattern: 4 });
      this.box(HOUSE + 5, [0.14, 2.95, 0.14], 0.12, [x * 4.27, 1.475, 0.75]);
    }
    // the roof, cut open by a fish
    const plane = new THREE.Shape([[-4.5, -0.12], [4.5, -0.12], [4.5, 3.02], [-4.5, 3.02]].map((p) => new THREE.Vector2(...p)));
    plane.holes.push(new THREE.Path(fishOutline(1.45).map((p) => new THREE.Vector2(p.x + HOLE[0], p.y + HOLE[1])).reverse()));
    const roof = new THREE.ExtrudeGeometry(plane, { depth: 0.13, bevelEnabled: false });
    this.roof = this.mesh('dak', roof, 0.52, [EAVE.x, EAVE.y, EAVE.z], { r: [-(Math.PI / 2 - TILT), 0, 0], pattern: 3 });
    const under = new THREE.ShapeGeometry(new THREE.Shape(fishOutline(1.7)));
    this.mesh('gat', under, 0, onRoof(HOLE[0], HOLE[1], -0.05), { r: [-(Math.PI / 2 - TILT), 0, 0], noShadow: true });
    // before the fish there was no hole
    const patch = this.mesh('dak', new THREE.ShapeGeometry(new THREE.Shape(fishOutline(1.46))), 0.52, onRoof(HOLE[0], HOLE[1], 0.131), { r: [-(Math.PI / 2 - TILT), 0, 0], pattern: 3 });
    this.movers.push((t) => (patch.visible = t < -0.52));
    this.box(HOUSE + 6, [8.8, 0.13, 0.16], 0.1, [0, 2.86, 0.72]);
    const gutter = new THREE.CylinderGeometry(0.13, 0.13, 9.1, 10, 1, true, Math.PI / 2, Math.PI);
    this.mesh('dak', gutter, 0.75, [0, 2.93, 0.93], { r: [0, 0, Math.PI / 2] });
    this.box('dak', [0.5, 1.15, 0.45], 0.4, [-2.7, 4.75, -1.2], { pattern: 2 });
    this.box('dak', [0.62, 0.12, 0.56], 0.8, [-2.7, 5.35, -1.2]);
    for (const x of [-1, 1]) {
      const gable = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.75, 2.95), new THREE.Vector2(2.6, 2.95), new THREE.Vector2(1.7, 4.7)]));
      this.mesh(HOUSE + 7, gable, 0.5, [x * 4.3, 0, 0], { r: [0, Math.PI / 2, 0], pattern: 2 });
    }
    this.spot('dak', onRoof(-0.6, 1.4, 0.2));
    this.spot('gat', onRoof(...HOLE, 0.1));
    this.mesh(HOUSE + 13, new THREE.PlaneGeometry(8.5, 3.35), 0.7, [0, 2.9, -0.925], { ...F, r: [Math.PI / 2, 0, 0], noShadow: true });
    const above = this.mesh('gat', new THREE.ShapeGeometry(new THREE.Shape(fishOutline(1.3))), 0, [1.15, 2.89, -0.35], { r: [Math.PI / 2, 0, 0], noShadow: true });
    this.movers.push((t) => (above.visible = t > -0.6));
    // the hall
    this.box('gang', [0.85, 2.15, 0.02], 0.28, [-3.08, 1.075, -3.5]);
    for (const x of [-3.51, -2.65]) this.box('gang', [0.02, 2.15, 0.9], 0.45, [x, 1.075, -3.05]);
    this.box('gang', [0.85, 0.02, 0.9], 0.6, [-3.08, 0.01, -3.05]);
    for (const x of [-3.53, -2.63]) this.box('gang', [0.09, 2.2, 0.08], 0.98, [x, 1.1, -2.56]);
    this.box('gang', [0.99, 0.09, 0.08], 0.98, [-3.08, 2.2, -2.56]);
    const coat = new THREE.CylinderGeometry(0.06, 0.2, 0.95, 8);
    this.mesh('gang', coat, 0.75, [-3.25, 1.15, -3.32], { s: [1, 1, 0.5] });
    this.mesh('gang', coat, 0.12, [-2.9, 1.1, -3.34], { s: [0.9, 1.05, 0.5] });
    this.spot('gang', [-3.08, 1.5, -2.7]);
  }

  #furniture() {
    const { box, mesh } = { box: this.box.bind(this), mesh: this.mesh.bind(this) };
    // window, wide open
    box('raam', [1.36, 1.12, 0.04], 0.98, [-1.2, 1.72, -2.58]);
    box('raam', [1.2, 0.96, 0.05], 0.03, [-1.2, 1.72, -2.57]);
    for (const [x, r] of [[-1.8, 1.15], [-0.6, -1.15]]) {
      const g = this.group(x, 1.72, -2.52);
      g.rotation.y = -r;
      const k = Math.sign(-1.2 - x);
      box('raam', [0.58, 0.96, 0.035], 0.98, [k * 0.29, 0, 0], { parent: g });
      box('raam', [0.46, 0.82, 0.045], 0.55, [k * 0.29, 0, 0], { parent: g });
      box('raam', [0.46, 0.035, 0.055], 0.98, [k * 0.29, 0.05, 0], { parent: g });
    }
    box('raam', [1.5, 0.06, 0.2], 0.98, [-1.2, 1.13, -2.5]);
    this.spot('raam', [-1.2, 1.8, -2.5]);
    // wall tile with a wise saying
    box('tegel', [0.36, 0.36, 0.04], 1, [-2.27, 1.75, -2.57]);
    box('tegel', [0.27, 0.27, 0.045], 0.75, [-2.27, 1.75, -2.565]);
    for (const y of [0.06, 0, -0.06]) box('tegel', [0.19 - Math.abs(y), 0.022, 0.05], 0, [-2.27, 1.75 + y, -2.565]);
    this.spot('tegel', [-2.27, 1.75, -2.5]);
    // cupboard
    box('kast', [1.0, 1.95, 0.5], 0.42, [0.25, 0.98, -2.32], { grain: [1, 0.5] });
    for (const x of [0, 0.5]) { box('kast', [0.44, 1.3, 0.03], 0.55, [x, 1.2, -2.06], { grain: [1, 0.5] }); box('kast', [0.44, 0.38, 0.03], 0.55, [x, 0.3, -2.06]); mesh('kast', new THREE.SphereGeometry(0.035, 6, 5), 1, [x < 0.25 ? 0.16 : 0.34, 1.15, -2.02]); }
    box('kast', [1.12, 0.08, 0.6], 0.7, [0.25, 1.98, -2.3]);
    this.spot('kast', [0.25, 1.5, -2.05]);
    // television
    box('scherm', [1.3, 0.8, 0.07], 0.08, [2.0, 1.55, -2.55]);
    this.tv = box('scherm', [1.18, 0.68, 0.02], 0.02, [2.0, 1.55, -2.505]);
    this.game = [box('scherm', [0.05, 0.2, 0.02], 0, [1.52, 1.6, -2.49]), box('scherm', [0.05, 0.2, 0.02], 0, [2.48, 1.48, -2.49]), box('scherm', [0.055, 0.055, 0.02], 0, [2.1, 1.7, -2.49]),
      ...[-0.24, -0.12, 0, 0.12, 0.24].map((y) => box('scherm', [0.015, 0.06, 0.02], 0, [2.0, 1.55 + y, -2.49]))];
    this.spot('scherm', [2.0, 1.55, -2.45]);
    // radiator
    for (let i = 0; i < 11; i++) box('verwarming', [0.075, 0.56, 0.12], 0.97, [1.52 + i * 0.096, 0.46, -2.5]);
    box('verwarming', [1.1, 0.05, 0.1], 0.8, [2.0, 0.24, -2.5]);
    box('verwarming', [0.05, 0.05, 0.05], 0.1, [2.62, 0.66, -2.45]);
    this.spot('verwarming', [2.0, 0.55, -2.4]);
    // fuse box
    box('zekering', [0.5, 0.62, 0.14], 0.9, [3.2, 1.75, -2.52]);
    box('zekering', [0.4, 0.5, 0.02], 0.35, [3.2, 1.75, -2.445]);
    for (let i = 0; i < 5; i++) box('zekering', [0.045, 0.1, 0.04], 1, [3.05 + i * 0.075, 1.85, -2.42]);
    this.fuse = box('zekering', [0.1, 0.18, 0.07], 0.02, [3.2, 1.63, -2.42]);
    this.fuseDoor = this.group(3.45, 1.75, -2.44);
    box('zekering', [0.5, 0.62, 0.025], 0.95, [-0.25, 0, 0], { parent: this.fuseDoor });
    this.movers.push((t) => {
      const open = track([[2.1, 0], [2.32, 2.5], [2.5, 2.1], [2.8, 2.3]])(t);
      this.fuseDoor.rotation.y = open;
    });
    this.spot('zekering', [3.2, 1.75, -2.4]);
    // home battery
    const A = [3.55, 0, -1.55];
    box('accu', [1.02, 1.3, 0.42], 0.93, [A[0], 0.7, A[2]]);
    box('accu', [1.08, 0.1, 0.48], 0.15, [A[0], 0.05, A[2]]);
    box('accu', [0.8, 0.13, 0.02], 0.05, [A[0], 1.17, A[2] + 0.215]);
    this.cells = [0, 1, 2, 3, 4].map((i) => box('accu', [0.115, 0.08, 0.02], 1, [A[0] - 0.29 + i * 0.145, 1.17, A[2] + 0.228]));
    const bolt = new THREE.Shape([[0.06, 0.24], [-0.13, -0.03], [-0.01, -0.03], [-0.07, -0.25], [0.14, 0.04], [0.02, 0.04]].map((p) => new THREE.Vector2(...p)));
    const tri = new THREE.Shape([[0, 0.3], [-0.32, -0.25], [0.32, -0.25]].map((p) => new THREE.Vector2(...p)));
    mesh('accu', new THREE.ShapeGeometry(tri), 0.02, [A[0], 0.63, A[2] + 0.213], { s: [1.18, 1.18, 1] });
    mesh('accu', new THREE.ShapeGeometry(tri), 1, [A[0], 0.63, A[2] + 0.217]);
    mesh('accu', new THREE.ShapeGeometry(bolt), 0, [A[0], 0.6, A[2] + 0.221], { s: [0.72, 0.72, 1] });
    this.spot('accu', [A[0], 0.85, A[2] + 0.25]);
    this.accuAt = V(A[0] - 0.35, 1.05, A[2] + 0.3);
    // socket where the fibre comes in
    box('doosje', [0.08, 0.3, 0.24], 0.98, [-4.2, 1.05, 0.35]);
    box('doosje', [0.09, 0.1, 0.1], 0.05, [-4.19, 1.05, 0.35]);
    this.spot('doosje', [-4.15, 1.05, 0.35]);
    // table, one leg short, propped on a dictionary
    box('tafel', [2.05, 0.07, 0.95], 0.7, [-1.2, 0.74, 0.75], { grain: [0.5, 1] });
    for (const [x, z, h] of [[-2.12, 0.37, 0.7], [-0.28, 0.37, 0.7], [-2.12, 1.13, 0.7], [-0.28, 1.13, 0.5]]) box('tafel', [0.08, h, 0.08], 0.5, [x, 0.7 - h / 2, z]);
    const book = this.group(-0.27, 0, 1.12);
    book.rotation.y = 0.3;
    box('boek', [0.44, 0.2, 0.34], 0.96, [0, 0.1, 0], { parent: book });
    box('boek', [0.47, 0.03, 0.37], 0.06, [0, 0.015, 0], { parent: book });
    box('boek', [0.47, 0.03, 0.37], 0.06, [0, 0.2, 0], { parent: book });
    box('boek', [0.03, 0.2, 0.37], 0.06, [-0.225, 0.1, 0], { parent: book });
    this.spot('boek', [-0.27, 0.15, 1.2]);
    this.spot('tafel', [-1.25, 0.74, 1.15]);
    // presents under the table
    // armchair
    const s = this.group(-3.35, 0, 0.75);
    s.rotation.y = 0.55;
    box('stoel', [0.85, 0.34, 0.8], 0.3, [0, 0.24, 0], { parent: s, pattern: 7 });
    box('stoel', [0.85, 0.95, 0.24], 0.3, [0, 0.62, -0.36], { parent: s, pattern: 7, r: [-0.14, 0, 0] });
    for (const x of [-0.42, 0.42]) box('stoel', [0.18, 0.58, 0.8], 0.3, [x, 0.32, 0], { parent: s, pattern: 7 });
    this.spot('stoel', [-3.35, 0.5, 1.0]);
    // Oma's chair
    box(HOUSE + 8, [0.5, 0.05, 0.45], 0.3, [-1.2, 0.5, -0.12]);
    box(HOUSE + 8, [0.5, 0.65, 0.05], 0.3, [-1.2, 0.85, -0.36]);
    // cake
    this.cake = this.group(-1.62, 0.78, 0.78);
    mesh('taart', new THREE.CylinderGeometry(0.4, 0.4, 0.02, 20), 1, [0, 0.01, 0], { parent: this.cake });
    mesh('taart', new THREE.CylinderGeometry(0.3, 0.31, 0.17, 20), 0.35, [0, 0.1, 0], { parent: this.cake });
    mesh('taart', new THREE.CylinderGeometry(0.31, 0.3, 0.05, 20), 0.98, [0, 0.2, 0], { parent: this.cake });
    this.flames = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const [x, z] = [Math.cos(a) * 0.21, Math.sin(a) * 0.21];
      mesh('taart', new THREE.CylinderGeometry(0.016, 0.016, 0.13, 5), i % 2 ? 0.9 : 0.2, [x, 0.29, z], { parent: this.cake });
      this.flames.push(mesh('taart', new THREE.SphereGeometry(0.026, 6, 6), 1, [x, 0.39, z], { parent: this.cake, glow: 1, s: [1, 1.8, 1], noShadow: true }));
    }
    this.move(this.cake, {
      pos: [[2.7, [-1.62, 0.78, 0.78]], [3.3, [-1.35, 1.12, 0.72]], [4, [-0.74, 0.97, 0.24]], [5, [-1.2, 0.9, 0.5]], [6, [-1.2, 0.86, 0.52]]],
      rot: [[2.7, [0, 0, 0]], [3.4, [-0.1, 0, 0.1]], [4, [0.1, 0, 0.3]], [5, [0.1, 0, 0]]],
    });
    this.spot('taart', () => this.cake.position.clone().add(V(0, 0.15, 0.2)));
    // lamp
    this.lamp = this.group(-1.2, 2.88, 0.1);
    box('lamp', [0.02, 0.62, 0.02], 0, [0, -0.31, 0], { parent: this.lamp });
    this.shade = mesh('lamp', new THREE.CylinderGeometry(0.1, 0.34, 0.26, 14, 1, true), 0.85, [0, -0.72, 0], { parent: this.lamp });
    this.bulb = mesh('lamp', new THREE.SphereGeometry(0.1, 10, 8), 1, [0, -0.8, 0], { parent: this.lamp, noShadow: true });
    this.move(this.lamp, { rot: [[-0.9, [0, 0, 0]], [-0.4, [0.1, 0, 0.35]], [0.2, [-0.1, 0, -0.42]], [0.9, [0.1, 0, 0.38]], [1.6, [0, 0, -0.3]], [2.3, [0.06, 0, 0.24]], [3, [0, 0, -0.18]], [3.8, [0, 0, 0.12]], [4.6, [0, 0, -0.06]], [5.4, [0, 0, 0]]] });
    this.spot('lamp', () => this.shade.getWorldPosition(V()));
    // seesaw
    box('plank', [0.42, 0.3, 0.36], 0.12, [1.95, 0.15, 0.75]);
    box('plank', [0.2, 0.04, 0.04], 0.9, [1.95, 0.24, 0.94]);
    this.plank = this.group(1.95, 0.34, 0.75);
    box('plank', [2.3, 0.06, 0.34], 0.72, [0, 0, 0], { parent: this.plank, grain: [0.5, 1] });
    this.move(this.plank, { rot: [[-0.84, [0, 0, 0.27]], [-0.66, [0, 0, -0.3]], [-0.4, [0, 0, -0.24]], [0, [0, 0, -0.27]], [0.7, [0, 0, -0.26]], [1.5, [0, 0, 0.27]]] });
    this.spot('plank', [1.6, 0.45, 0.95]);
  }

  #outside() {
    const { box, mesh } = { box: this.box.bind(this), mesh: this.mesh.bind(this) };
    mesh(HOUSE + 9, new THREE.PlaneGeometry(4, 4.95), 0.72, [6.27, 0.001, -0.24], { r: [-Math.PI / 2, 0, 0], pattern: 8 });
    // mailbox
    const X = 5.75, Z = 1.1;
    box('brievenbus', [0.09, 0.85, 0.09], 0.2, [X, 0.42, Z]);
    box('brievenbus', [0.62, 0.42, 0.62], 0.62, [X, 1.0, Z]);
    mesh('brievenbus', new THREE.CylinderGeometry(0.31, 0.31, 0.62, 14, 1, false, 0, Math.PI), 0.62, [X, 1.2, Z], { r: [Math.PI / 2, 0, Math.PI / 2 ], s: [1, 1, 1] }).rotation.set(0, 0, 0);
    box('brievenbus', [0.4, 0.045, 0.02], 0, [X, 1.08, Z + 0.32]);
    box('brievenbus', [0.24, 0.13, 0.02], 0.9, [X, 0.92, Z + 0.32]);
    this.lid = this.group(X, 1.21, Z - 0.3);
    box('brievenbus', [0.66, 0.05, 0.66], 0.8, [0, 0.0, 0.3], { parent: this.lid });
    this.move(this.lid, { rot: [[3.15, [0, 0, 0]], [3.35, [-1.9, 0, 0]], [3.6, [-1.5, 0, 0]], [4, [-1.65, 0, 0]]] });
    this.spot('brievenbus', [X, 0.95, Z + 0.33]);
    const letters = this.group(X, 1.25, Z);
    [[-0.16, 0.02, 0.18, 0.2, 0.25], [0.17, 0.0, 0.14, -0.25, -0.35], [0.05, 0.03, 0.24, 0.1, 0.05]].forEach(([x, y, z, rx, rz], i) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, 0.1 * i, rz); letters.add(g);
      box('post', [0.3, 0.24, 0.015], 1, [0, 0, 0], { parent: g });
      box('post', [0.06, 0.07, 0.02], 0.1, [0.1, 0.06, 0], { parent: g });
      box('post', [0.13, 0.015, 0.02], 0.2, [-0.05, -0.02, 0], { parent: g });
    });
    this.move(letters, { pos: [[3.15, [X, 0.95, Z]], [3.4, [X, 1.5, Z]], [3.7, [X, 1.28, Z]], [4, [X, 1.3, Z]]], show: (t) => t > 3.1 });
    this.spot('post', () => letters.position.clone().add(V(0.1, 0.1, 0.25)));
    // lamp post, hedge, bicycle
    mesh(HOUSE + 10, new THREE.CylinderGeometry(0.035, 0.06, 3.2, 8), 0.1, [7.5, 1.6, -1.6]);
    mesh(HOUSE + 10, new THREE.SphereGeometry(0.19, 10, 8), 0.95, [7.5, 3.3, -1.6]);
    for (let i = 0; i < 5; i++) mesh(HOUSE + 11, new THREE.IcosahedronGeometry(0.42, 1), 0.34, [4.9 + i * 0.62, 0.36, -2.25], { s: [1, 1 + 0.12 * Math.sin(i * 5), 0.8] });
    const bike = this.group(6.9, 0, -0.9);
    bike.rotation.set(-0.12, -0.35, 0);
    const wheel = new THREE.TorusGeometry(0.33, 0.022, 5, 22);
    const bar = (a, b, r = 0.02) => { const m = this.mesh('fiets', new THREE.CylinderGeometry(r, r, 1, 6), 0.08, [0, 0, 0], { parent: bike }); span(m, V(...a), V(...b)); };
    for (const x of [-0.55, 0.55]) { mesh('fiets', wheel, 0.05, [x, 0.35, 0], { parent: bike }); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; bar([x + Math.cos(a) * 0.32, 0.35 + Math.sin(a) * 0.32, 0], [x - Math.cos(a) * 0.32, 0.35 - Math.sin(a) * 0.32, 0], 0.005); } }
    bar([-0.55, 0.35, 0], [-0.1, 0.35, 0]); bar([-0.1, 0.35, 0], [-0.25, 0.92, 0]); bar([-0.1, 0.35, 0], [0.4, 0.82, 0]); bar([-0.55, 0.35, 0], [-0.22, 0.8, 0]); bar([0.55, 0.35, 0], [0.38, 1.02, 0]); bar([0.38, 1.02, -0.2], [0.33, 1.02, 0.2]);
    box('fiets', [0.26, 0.06, 0.13], 0.05, [-0.27, 0.95, 0], { parent: bike });
    this.spot('fiets', [6.9, 0.7, -0.8]);
    // moon and stars
    const parent = (this.sky = this.group(0, 0, 0));
    this.moon = mesh('maan', new THREE.SphereGeometry(0.85, 24, 16), 1, [9.2, 6.3, -9], { parent, glow: 0.97, noShadow: true });
    [[-0.3, 0.25, 0.2], [0.25, -0.1, 0.26], [-0.1, -0.4, 0.14], [0.35, 0.4, 0.12]].map(([x, y, r]) => mesh('maan', new THREE.CircleGeometry(r, 14), 0.8, [9.2 + x, 6.3 + y, -8.1], { parent, glow: 0.72, noShadow: true }));
    this.spot('maan', () => this.beam.position.clone().add(V(0.75, 1.5, 0.05)));
    Array.from({ length: 70 }, (_, i) => mesh(HOUSE + 12, new THREE.PlaneGeometry(0.06 + (i % 3) * 0.02, 0.06 + (i % 3) * 0.02), 1, [((i * 7.31) % 34) - 15, 4 + ((i * 3.77) % 12), -16], { parent, glow: 1, noShadow: true, r: [0, 0, 0.78] }));
  }

  // the people ------------------------------------------------------------------------------------
  #people() {
    const st = this.stage;
    const hat = (p, add, h, tone = 0.95, tilt = 0.12) => add(new THREE.ConeGeometry(h * 0.52, h * 1.25, 12), tone, p.face, [h * 0.1, h * 1.45, 0], [0, 0, -tilt], [1, 1, 1], { pattern: 5 });
    const P = (this.people = {});

    P.oma = new Person(st, idOf.oma, { size: 0.9, girth: 1.2, top: 0.22, topPattern: 6, legs: 0.7, shoes: 0.1, skirt: 0.22 }, {
      root: [-1.2, 0, -0.1], hip: 0.6,
      lean: [[-4, [0.05, 0, 0]], [-2.5, [0.08, 0.1, 0]], [-2.1, [0.3, 0.3, -0.1]], [-1.4, [0.1, 0.1, 0]], [0, [-0.04, 0.05, 0]], [2.6, [0, 0, 0]], [3.3, [0.15, -0.15, 0]], [4, [0.12, 0.95, 0]], [5, [0.02, 0.1, 0]]],
      head: [[-4, [0.05, 0.3, 0.1]], [-3.4, [0, 0.9, 0.12]], [-2.7, [0.1, 0.95, -0.1]], [-2.2, [0.45, 0.35, 0]], [-1.6, [0, -0.2, 0]], [-0.5, [-0.3, 0.6, 0]], [0, [-0.35, 0.55, 0.05]], [1, [-0.05, 0.5, 0.1]], [2, [0, 0.35, -0.1]], [3.2, [0.1, -0.1, 0]], [4, [0.12, 0, 0]], [5, [0.05, 0, 0.12]]],
      l: [[-4, [-0.3, 0.9, 0.55]], [2.5, [-0.3, 0.9, 0.55]], [3, [-0.55, 0.95, 0.75]], [3.4, [-0.42, 1.2, 0.7]], [4, [0.28, 1.08, 0.72]], [5, [-0.32, 1.1, 0.66]]],
      r: [[-4, [0.05, 1.12, 0.62]], [-2.7, [0.12, 1.15, 0.6]], [-2.35, [0.42, 1.25, 0.72]], [-2.1, [0.46, 0.92, 0.9]], [-1.7, [0.42, 0.98, 0.85]], [0, [0.38, 1.02, 0.78]], [2.3, [0.38, 1.0, 0.76]], [2.7, [0.3, 0.92, 0.7]], [3.05, [-0.05, 0.98, 0.9]], [3.4, [0.12, 1.2, 0.75]], [4, [0.72, 1.08, 0.1]], [5, [0.32, 1.1, 0.66]]],
      fl: [-0.12, 0, 0.3], fr: [0.12, 0, 0.3],
      mouth: [[-4, 0], [3.3, 0], [3.7, 1.35], [4.1, 1.5], [4.35, 0.2], [4.6, 0.5], [4.85, 0.15], [5.2, 0]],
      smile: [[-4, 0.1], [-2.8, 0.15], [-2, 0.9], [-0.5, 0.7], [6, 1]],
      eyes: [[-4, 0.55], [-2.8, 0.45], [-2.1, 1], [-1, 1.1], [0.6, 0.9], [2.6, 1], [4, 1.2], [4.5, 0.12], [6, 0.12]],
    }, (p, add, h) => {
      add(new THREE.SphereGeometry(h * 1.02, 14, 10), 0.98, p.face, [0, h * 0.28, -h * 0.22], [0, 0, 0], [1, 0.95, 0.95]);
      add(new THREE.SphereGeometry(h * 0.42, 10, 8), 0.98, p.face, [0, h * 1.15, -h * 0.5]);
      for (const x of [-1, 1]) add(new THREE.TorusGeometry(h * 0.3, h * 0.045, 5, 16), 0, p.face, [x * h * 0.36, h * 0.2, h * 1.02]);
      hat(p, add, h, 0.9, 0.25);
      for (let i = -3; i <= 3; i++) add(new THREE.SphereGeometry(0.022, 6, 5), 1, p.trunk, [i * 0.032, 0.44 + Math.abs(i) * 0.012, 0.125 - Math.abs(i) * 0.008], undefined, undefined, { glow: 0.8 });
    });
    // the knife: in her hand, and that is a clue
    this.knife = new THREE.Group();
    st.scene.add(this.knife);
    this.box('oma', [0.035, 0.13, 0.035], 0, [0, 0.02, 0], { parent: this.knife });
    this.box('oma', [0.012, 0.3, 0.055], 1, [0, 0.22, 0], { parent: this.knife, glow: 0.6 });
    const cut = track([[-4, [0.2, 0, 0.15]], [-2.6, [0.1, 0, -0.1]], [-2.3, [0.3, 0, -0.5]], [-2.1, [1.75, 0, -0.5]], [-1.6, [1.2, 0, -0.4]], [0, [0.55, 0, -0.35]], [2.4, [0.5, 0, -0.3]]]);
    this.movers.push((t) => {
      if (t < 2.75) { this.knife.position.copy(P.oma.where('r')); this.knife.rotation.set(...cut(t)); }
      else { this.knife.position.set(-0.75, 0.79, 0.85); this.knife.rotation.set(1.57, 0, 0.7); }
    });

    P.opa = new Person(st, idOf.opa, { size: 0.98, girth: 1.35, top: 0.75, legs: 0.35, shoes: 0.85 }, {
      root: [-3.3, 0, 0.82], yaw: 0.55, hip: 0.5,
      lean: [[-4, [-0.3, 0, 0.05]], [3.6, [-0.3, 0, 0.05]], [4, [0.02, 0, 0]], [4.6, [0, 0, 0]], [5.1, [-0.3, 0, 0.05]]],
      head: [[-4, [-0.35, 0, 0.35]], [-3, [-0.42, 0, 0.35]], [-2, [-0.35, 0, 0.35]], [3.6, [-0.35, 0, 0.35]], [4, [0, 0.5, 0]], [4.7, [0, 0.7, 0]], [5.1, [-0.4, 0, 0.35]]],
      l: [-0.42, 0.66, 0.32], r: [0.42, 0.66, 0.32], fl: [-0.18, 0, 0.75], fr: [0.18, 0.02, 0.8],
      mouth: [[-4, 0.5], [-3, 0.95], [-2, 0.5], [-1, 0.95], [0, 0.6], [1, 0.95], [2, 0.5], [3, 0.9], [3.8, 0.3], [4, 0.45], [4.6, 0.3], [5.2, 0.9]],
      eyes: [[3.65, 0], [3.85, 1.3], [4.7, 1.3], [5, 0]],
    }, (p, add, h) => {
      add(new THREE.SphereGeometry(h * 0.34, 8, 6), 1, p.face, [-h * 0.95, h * 0.1, -h * 0.2], undefined, [0.6, 1.2, 1.2]);
      add(new THREE.SphereGeometry(h * 0.34, 8, 6), 1, p.face, [h * 0.95, h * 0.1, -h * 0.2], undefined, [0.6, 1.2, 1.2]);
      for (const x of [-1, 1]) add(new THREE.SphereGeometry(h * 0.26, 8, 6), 1, p.face, [x * h * 0.24, -h * 0.28, h * 0.92], [0, 0, x * -0.35], [1.5, 0.62, 0.7]);
      hat(p, add, h, 0.95, -0.35);
    });

    P.joost = new Person(st, idOf.joost, { size: 1.1, girth: 0.82, top: 0.06, legs: 0.3, shoes: 0.05 }, {
      root: [-0.15, 0, -1.0], yaw: [[-4, 0], [0, -0.1], [2, 0.1], [4, 0]], hip: [[-4, 0.86], [3.45, 0.86], [3.6, 0.74], [4, 0.84], [6, 0.84]],
      lean: [[-4, [-0.12, 0, 0]], [-3, [-0.16, 0.15, 0]], [-2, [-0.12, -0.15, 0]], [-0.7, [-0.05, 0, 0]], [0, [-0.2, 0.2, 0.06]], [1, [0, 0.1, 0]], [2, [-0.05, -0.1, 0]], [3.4, [0, 0, 0]], [3.62, [0.22, 0, 0]], [4, [0, 0, 0]], [6, [0, 0, 0]]],
      head: [[-4, [-0.25, 0.1, 0]], [-3, [-0.3, -0.3, 0.1]], [-2, [-0.25, 0.3, 0]], [-0.7, [0, 0.1, 0]], [0, [-0.3, 0.35, 0]], [1, [0.1, 0.6, 0]], [2, [0, 0.5, 0]], [3, [-0.35, 0, 0]], [3.5, [-0.1, 0, 0]], [3.62, [0.35, 0, 0]], [4, [0, 0, 0]], [6, [0, 0.1, 0]]],
      l: [[-4, [-0.3, 1.25, 0.35]], [-3, [-0.55, 1.45, 0.25]], [-2, [-0.3, 1.2, 0.35]], [0, [-0.42, 1.5, 0.3]], [1, [-0.3, 1.25, 0.35]], [3.4, [-0.3, 1.2, 0.35]], [4, [-0.34, 0.82, 0.12]], [6, [-0.34, 0.82, 0.12]]],
      r: [[-4, [0.5, 1.55, 0.3]], [-3, [0.35, 1.2, 0.4]], [-2, [0.6, 1.6, 0.2]], [0, [0.6, 1.72, 0.25]], [1, [0.35, 1.25, 0.35]], [2, [0.4, 1.2, 0.35]], [2.8, [0.6, 1.8, 0.2]], [3.4, [0.6, 1.8, 0.2]], [4, [0.34, 0.82, 0.12]], [5, [-0.45, 1.3, 0.55]], [6, [-0.45, 1.3, 0.55]]],
      mouth: [[-4, 0.8], [-3.6, 0.3], [-3.2, 0.9], [-2.8, 0.3], [-2.4, 0.9], [-2, 0.4], [-1.6, 0.9], [0, 0.7], [1, 0.55], [2, 0.8], [3.4, 0.7], [3.65, 0], [6, 0]],
      eyes: [[-4, 0.12], [-1.4, 0.12], [-1, 1.2], [3.5, 1.2], [3.7, 1], [6, 0.8]],
    }, (p, add, h) => {
      add(new THREE.SphereGeometry(h * 1.02, 14, 10), 0.04, p.face, [0, h * 0.2, -h * 0.32], undefined, [1.05, 1, 0.9]);
      add(new THREE.CylinderGeometry(h * 1.15, h * 0.85, h * 0.32, 14), 0.3, p.face, [h * 0.2, h * 1.02, 0], [0.1, 0, -0.22]);
      add(new THREE.ConeGeometry(h * 0.26, h * 0.7, 7), 0.04, p.face, [0, -h * 1.15, h * 0.62], [Math.PI + 0.35, 0, 0]);
      add(new THREE.TorusGeometry(0.1, 0.05, 6, 12), 0.92, p.trunk, [0, 0.6, 0.02], [Math.PI / 2, 0, 0], [1, 1, 1], { pattern: 0 });
      add(new THREE.BoxGeometry(0.09, 0.4, 0.04), 0.92, p.trunk, [0.07, 0.4, 0.14], [0.1, 0, 0.1]);
    });

    P.wil = new Person(st, idOf.wil, { size: 0.98, girth: 1.1, top: 0.9, topPattern: 7, legs: 0.88, shoes: 0.03, skirt: 0.06, bare: true }, {
      root: [[-4, [-2.75, 0, -1.3]], [-2, [-2.5, 0, -0.9]], [-1, [-2.4, 0, -0.75]], [0, [-2.4, 0, -0.75]], [2.3, [-2.4, 0, -0.75]], [3, [-2.2, 0, -0.95]], [4, [-1.95, 0, -1.05]], [6, [-1.95, 0, -1.05]]],
      yaw: [[-4, 0.4], [-1, 0.4], [0, 0.55], [2.3, 0.5], [3, 1.0], [4, 0.6], [5, 0.9]], hip: [[-1, 0.86], [-0.6, 0.92], [0, 0.84], [1, 0.86]],
      lean: [[-4, [0, 0, 0]], [-1, [0, 0, 0]], [0, [-0.3, 0, 0]], [1, [-0.05, 0, 0]], [2.4, [0, 0, 0]], [3, [0.22, 0, 0]], [4, [0, 0, 0]]],
      head: [[-1, [0, 0, 0]], [0, [-0.15, 0.3, 0]], [1, [0.2, -0.9, 0]], [2, [0, 0.4, 0]], [3, [-0.1, 0, 0]], [4, [0, 0.7, 0]], [5, [0, 0.3, 0]]],
      l: [[-4, [-0.2, 0.98, 0.42]], [-1, [-0.2, 0.98, 0.42]], [0, [-0.62, 1.42, 0.3]], [1, [-0.2, 1.4, 0.24]], [2.2, [-0.2, 1.38, 0.24]], [3, [-0.25, 1.2, 0.62]], [4, [-0.2, 1.38, 0.22]], [5, [-0.32, 0.9, 0.1]]],
      r: [[-4, [0.2, 0.98, 0.42]], [-1, [0.2, 0.98, 0.42]], [0, [0.62, 1.5, 0.35]], [1, [0.2, 1.4, 0.24]], [2.2, [0.2, 1.38, 0.24]], [3, [0.25, 1.12, 0.66]], [4, [0.2, 1.38, 0.22]], [5, [0.3, 1.3, 0.6]]],
      fl: [[-4, [-0.12, 0, 0]], [2.4, [-0.12, 0, 0]], [3, [-0.1, 0.02, -0.18]], [4, [-0.12, 0, 0]]], fr: [[-4, [0.12, 0, 0]], [0, [0.2, 0.18, 0.2]], [1, [0.12, 0, 0]], [2.4, [0.12, 0, 0]], [3, [0.1, 0.12, 0.3]], [4, [0.12, 0, 0]]],
      mouth: [[-1, 0], [-0.5, 1], [0, 1.1], [1, 0.8], [2, 0.7], [3, 0.35], [4, 0.6], [5, 0.7]], eyes: [[-1, 1], [0, 1.3], [2, 1.25], [3, 1.3], [5, 1]], smile: -0.5,
    }, (p, add, h) => {
      add(new THREE.SphereGeometry(h * 1.22, 14, 10), 0.4, p.face, [0, h * 0.3, -h * 0.35], undefined, [1.1, 1, 0.95], { pattern: 0 });
      for (const x of [-1, 1]) add(new THREE.SphereGeometry(h * 0.52, 10, 8), 0.4, p.face, [x * h * 1.0, -h * 0.5, -h * 0.25]);
      for (const x of [-1, 1]) add(new THREE.SphereGeometry(h * 0.12, 6, 5), 1, p.face, [x * h * 0.98, -h * 0.35, h * 0.2], undefined, undefined, { glow: 1 });
      hat(p, add, h * 0.95, 0.95, 0.3);
    });

    P.sam = new Person(st, idOf.sam, { size: 0.68, girth: 1.05, top: 0.98, topPattern: 5, legs: 0.35, shoes: 0.95 }, {
      root: [[-4, [0.85, 0, 1.5]], [-1.1, [0.85, 0, 1.5]], [-0.5, [0.75, 0, 1.5]], [0, [0.7, 0.42, 1.5]], [0.45, [0.68, 0, 1.5]], [0.75, [0.68, 0, 1.5]], [1, [0.66, 0.16, 1.5]], [1.25, [0.66, 0, 1.5]], [6, [0.66, 0, 1.5]]],
      yaw: [[-4, 2.8], [-1.1, 2.8], [-0.4, 0.4], [0, 0.35], [1, 0.3], [2, 0.8], [3, -0.4], [4, 0.75], [5, -0.5]],
      hip: [[-4, 0.2], [-1.1, 0.2], [-0.6, 0.6], [0, 0.9], [0.5, 0.65], [0.8, 0.75], [1, 0.88], [1.3, 0.8], [2, 0.86]],
      lean: [[-4, [0.1, 0, 0]], [-0.6, [0.2, 0, 0]], [0, [-0.2, 0, 0]], [1, [-0.1, 0, 0]], [2, [0, 0, 0]]],
      head: [[-1.1, [0.05, 0, 0]], [0, [-0.4, 0.2, 0]], [1, [-0.35, 0.3, 0]], [2, [-0.05, 0.3, 0]], [3, [-0.05, 0.1, 0]], [4, [0, 0.2, 0]], [5, [0, 0, 0]]],
      l: [[-4, [-0.12, 0.5, 0.4]], [-1.1, [-0.12, 0.5, 0.4]], [0, [-0.6, 1.72, 0.1]], [1, [-0.4, 1.7, 0.1]], [2, [-0.3, 0.9, 0.2]], [3, [-0.3, 0.95, 0.3]], [4, [-0.2, 1.35, 0.25]], [5, [-0.62, 1.2, 0.35]]],
      r: [[-4, [0.12, 0.5, 0.4]], [-1.1, [0.12, 0.5, 0.4]], [0, [0.6, 1.78, 0.1]], [1, [0.5, 1.85, 0.2]], [2, [0.55, 1.2, 0.4]], [3, [0.3, 0.95, 0.3]], [4, [0.62, 1.15, 0.4]], [5, [0.3, 0.85, 0.1]]],
      fl: [[-4, [-0.3, 0, 0.35]], [-1.1, [-0.3, 0, 0.35]], [-0.5, [-0.12, 0, 0]], [0, [-0.3, 0.12, -0.25]], [0.5, [-0.14, 0, 0]], [1, [-0.2, 0.05, -0.12]], [1.3, [-0.12, 0, 0]]],
      fr: [[-4, [0.3, 0, 0.35]], [-1.1, [0.3, 0, 0.35]], [-0.5, [0.12, 0, 0]], [0, [0.32, 0.25, 0.1]], [0.5, [0.14, 0, 0]], [1, [0.2, 0.05, 0.02]], [1.3, [0.12, 0, 0]]],
      mouth: [[-4, 0], [-0.9, 0.1], [-0.4, 1.1], [0, 1.2], [1, 1.2], [2, 0.9], [3, 0.5], [4, 1.1], [5, 0.8]], eyes: [[-1, 1], [0, 1.2], [3, 1.3], [5, 1]], smile: 0.8,
    }, (p, add, h) => {
      add(new THREE.SphereGeometry(h * 1.03, 12, 8), 0.12, p.face, [0, h * 0.25, -h * 0.25], undefined, [1, 0.95, 0.95]);
      add(new THREE.SphereGeometry(h * 1.06, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.55, p.face, [0, h * 0.38, -h * 0.05]);
      add(new THREE.CylinderGeometry(h * 0.6, h * 0.6, h * 0.08, 12, 1, false, 0, Math.PI), 0.55, p.face, [0, h * 0.42, -h * 0.95], [0.1, Math.PI / 2, 0]);
    });

    P.henk = new Person(st, idOf.henk, { size: 1.04, girth: 1.3, top: 0.8, legs: 0.8, shoes: 0.03 }, {
      root: [[-4, [1.35, 0, 0.75]], [-2.15, [1.4, 0, 0.75]], [-1.7, [1.75, 0.1, 0.75]], [-1.2, [2.4, 0.35, 0.75]], [-0.8, [2.85, 0.1, 0.75]], [0, [2.95, 0, 0.72]], [1, [3.15, 0, -0.35]], [1.35, [3.1, 0.1, -0.4]], [2, [2.95, 0.22, -0.35]], [2.3, [2.9, 0.4, -0.2]], [2.8, [2.7, 0, 0.7]], [3, [2.7, 0, 0.75]], [6, [2.7, 0, 0.75]]],
      yaw: [[-4, -1.57], [-1, -1.45], [0, -0.95], [1, -0.75], [2, -0.25], [2.4, -0.8], [2.8, -1.57], [6, -1.57]],
      hip: [[-4, 0.8], [-2.15, 0.76], [-1.7, 0.72], [-1.2, 0.55], [-0.8, 0.3], [0, 0.26], [1, 0.2], [1.35, 0.6], [2, 0.8], [2.3, 0.7], [2.8, 0.15], [4.3, 0.15], [5, 0.17]],
      lean: [[-4, [-0.28, 0, 0]], [-2.15, [-0.42, 0, 0]], [-1.7, [-0.8, 0, 0]], [-1.2, [-0.7, 0, 0]], [-0.8, [-0.5, 0, 0]], [0, [-0.4, 0, 0.1]], [1, [-0.18, 0, 0]], [2, [0, 0, 0]], [2.8, [-1.5, 0, 0]], [4.3, [-1.5, 0, 0]], [5, [-0.1, 0, 0]]],
      head: [[-4, [0.1, 0, 0]], [-1.7, [0.3, 0, 0]], [0, [0.05, 0.3, 0]], [1, [0, -0.2, 0]], [2, [-0.1, 0, 0]], [3, [0, 0, 0]], [4.3, [0.1, 0, 0]], [5, [0, 0.6, 0]]],
      l: [[-4, [-0.08, 1.0, 0.55]], [-2.15, [-0.08, 1.02, 0.5]], [-1.6, [-0.35, 1.45, 0.4]], [-0.8, [-0.55, 1.1, 0.2]], [0, [-0.55, 1.15, 0.15]], [1, [-0.5, 0.62, 0.15]], [1.35, [-0.8, 1.3, 0.1]], [2, [-0.85, 1.5, 0.1]], [2.8, [-0.55, 0.06, -0.5]], [4.3, [-0.55, 0.06, -0.5]], [5, [-0.35, 0.1, 0.1]]],
      r: [[-4, [0.1, 0.95, 0.62]], [-2.15, [0.1, 0.96, 0.58]], [-1.6, [0.3, 1.5, 0.45]], [-0.8, [0.5, 1.2, 0.35]], [0, [0.42, 1.35, 0.4]], [1, [0.42, 0.85, 0.45]], [1.35, [0.8, 1.3, 0.15]], [2, [0.85, 1.45, 0.15]], [2.8, [0.55, 0.06, -0.55]], [3.5, [0.55, 0.06, -0.55]], [4, [0.3, 0.85, -0.35]], [5, [0.45, 1.0, 0.5]]],
      fl: [[-4, [-0.16, 0, -0.05]], [-2.15, [-0.16, 0, 0.1]], [-1.7, [-0.18, 0.2, 0.6]], [-0.8, [-0.2, 0.7, 0.65]], [0, [-0.26, 0.85, 0.62]], [1, [-0.24, 0.04, 0.8]], [1.35, [-0.45, 0.1, 0.1]], [2, [-0.55, 0.05, 0.05]], [2.8, [-0.18, 0.06, 0.8]], [6, [-0.18, 0.06, 0.8]]],
      fr: [[-4, [0.16, 0, 0.35]], [-2.15, [0.16, 0, 0.45]], [-1.7, [0.18, 0.35, 0.75]], [-0.8, [0.2, 0.85, 0.6]], [0, [0.28, 0.98, 0.5]], [1, [0.24, 0.04, 0.82]], [1.35, [0.5, 0.15, 0.1]], [2, [0.58, 0.12, 0.05]], [2.8, [0.18, 0.06, 0.82]], [6, [0.18, 0.06, 0.82]]],
      mouth: [[-4, 0], [-2, 0.1], [-1.6, 1], [0, 1.15], [1, 0.5], [1.4, 1.3], [2, 1.4], [2.8, 0.4], [3.5, 0.1], [4, 0.4], [5, 0.7]],
      eyes: [[-4, 1], [-1.6, 1.3], [2.2, 1.35], [2.7, 0], [3.7, 0], [4, 0.6], [5, 1.2]],
    }, (p, add, h) => {
      add(new THREE.SphereGeometry(h * 1.0, 12, 8), 0.1, p.face, [0, h * 0.18, -h * 0.25], undefined, [1, 0.9, 0.9]);
      p.cap = new THREE.Group(); p.face.add(p.cap);
      add(new THREE.SphereGeometry(h * 1.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.9, p.cap, [0, h * 0.35, 0]);
      add(new THREE.CylinderGeometry(h * 0.7, h * 0.7, h * 0.08, 12, 1, false, -Math.PI / 2, Math.PI), 0.9, p.cap, [0, h * 0.4, h * 0.75]);
      for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.42, 0.03), 0.15, p.trunk, [x * 0.1, 0.36, 0.145], [0.12, 0, 0]);
      add(new THREE.BoxGeometry(0.24, 0.2, 0.03), 0.15, p.trunk, [0, 0.24, 0.18], [0.1, 0, 0]);
      add(new THREE.CylinderGeometry(0.235, 0.24, 0.07, 12), 0.05, p.trunk, [0, 0.03, 0], undefined, [1, 1, 0.85]);
    });
    this.movers.push((t) => (P.henk.cap.position.y = track([[1.1, 0], [1.6, 0.35], [2, 0.42], [2.5, 0.1], [2.7, 0]])(t)));

    for (const [name, p] of Object.entries(P)) this.spot(name, () => p.where('head').add(V(0, -0.22, 0)));

    // cat
    const cat = (this.cat = this.group(-0.08, 2.02, -2.2));
    const c = (geo, tone, p, o = {}) => this.mesh('kat', geo, tone, p, { parent: cat, ...o });
    c(new THREE.SphereGeometry(0.17, 12, 8), 0.05, [0, 0.17, 0], { s: [0.95, 1.05, 1] });
    c(new THREE.SphereGeometry(0.1, 10, 7), 0.95, [0, 0.16, 0.09], { s: [0.8, 1.1, 0.9] });
    this.catHead = new THREE.Group(); this.catHead.position.set(0, 0.42, 0.06); cat.add(this.catHead);
    const ch = (geo, tone, p, o = {}) => this.mesh('kat', geo, tone, p, { parent: this.catHead, ...o });
    ch(new THREE.SphereGeometry(0.135, 12, 8), 0.05, [0, 0, 0], { s: [1.1, 0.92, 0.95] });
    for (const x of [-1, 1]) {
      ch(new THREE.ConeGeometry(0.055, 0.13, 4), 0.05, [x * 0.09, 0.14, 0], { r: [0, 0.6, x * -0.2] });
      ch(new THREE.SphereGeometry(0.042, 8, 6), 1, [x * 0.055, 0.02, 0.105], { glow: 1 });
      ch(new THREE.SphereGeometry(0.02, 6, 5), 0, [x * 0.055, 0.02, 0.143], { s: [0.5, 1.4, 1] });
    }
    c(new THREE.TorusGeometry(0.16, 0.035, 6, 12, 3.6), 0.05, [-0.1, 0.12, -0.02], { r: [Math.PI / 2, 0, 2.2] });
    this.paw = c(new THREE.CapsuleGeometry(0.035, 0.18, 3, 7), 0.95, [0.12, 0.1, 0.12]);
    c(new THREE.CapsuleGeometry(0.035, 0.14, 3, 7), 0.95, [-0.06, 0.08, 0.15]);
    this.move(this.catHead, { rot: [[-4, [0.25, 0.2, 0]], [-1, [0.2, 0.3, 0]], [0, [-0.35, 0.6, 0]], [0.8, [0, 0.9, 0]], [1.4, [0.1, 1.1, 0]], [2.2, [0.15, 0.9, 0]], [3, [0.1, 0.15, 0]], [3.3, [0.15, 0.7, 0]], [4, [0.4, 0.35, 0]], [6, [0.3, 0, 0]]] });
    this.move(this.paw, { pos: [[2.9, [0.12, 0.1, 0.12]], [3.1, [0.24, 0.26, 0.12]], [3.35, [0.36, 0.2, 0.2]], [3.7, [0.12, 0.1, 0.12]]], rot: [[2.9, [0, 0, 0]], [3.1, [0, 0, -1.2]], [3.35, [0, 0, -1.4]], [3.7, [0, 0, 0]]] });
    this.spot('kat', () => cat.position.clone().add(V(0, 0.35, 0.15)));
  }

  // everything in the air ---------------------------------------------------------------------------
  #flying() {
    const st = this.stage;
    const P = this.people;
    // the fish: far too big for its bowl
    const fish = (this.fish = this.group(0, 0, 0));
    const f = (geo, tone, p, o = {}) => this.mesh('vis', geo, tone, p, { parent: fish, ...o });
    f(new THREE.SphereGeometry(0.24, 16, 10), 0.98, [0, 0, 0], { s: [0.62, 0.95, 1.75], pattern: 0 });
    f(new THREE.SphereGeometry(0.2, 14, 8), 0.3, [0, 0.055, -0.03], { s: [0.66, 0.85, 1.75], part: 1 });
    for (const x of [-1, 1]) {
      f(new THREE.SphereGeometry(0.075, 10, 8), 1, [x * 0.115, 0.06, 0.25], { glow: 0.95 });
      f(new THREE.SphereGeometry(0.036, 8, 6), 0, [x * 0.175, 0.06, 0.265]);
      f(new THREE.ConeGeometry(0.1, 0.24, 4), 0.35, [x * 0.19, -0.05, 0.02], { r: [0.3, 0, x * 1.9], s: [1, 1, 0.3] });
    }
    f(new THREE.TorusGeometry(0.055, 0.025, 6, 10), 0.3, [0, -0.02, 0.41]);
    f(new THREE.ConeGeometry(0.16, 0.36, 4), 0.35, [0, 0.24, -0.05], { r: [-0.7, 0, 0], s: [0.25, 1, 1] });
    this.tail = new THREE.Group(); this.tail.position.set(0, 0, -0.38); fish.add(this.tail);
    for (const y of [-1, 1]) this.mesh('vis', new THREE.ConeGeometry(0.15, 0.42, 4), 0.7, [0, y * 0.12, -0.13], { parent: this.tail, r: [-Math.PI / 2 - y * 0.75, 0, 0], s: [0.28, 1, 1] });
    this.move(fish, {
      pos: [[-4, [0.98, 0.42, 0.75]], [-0.82, [0.98, 0.45, 0.75]], [-0.72, [1.0, 1.4, 0.6]], [-0.55, onRoof(...HOLE, -0.2)], [-0.4, [1.3, 4.75, -0.2]], [-0.28, [1.5, 5.05, -0.1]], [0, onRoof(1.98, 1.35, 0.3)], [0.2, onRoof(2.05, 1.3, 0.22)], [0.55, [2.2, 4.3, 0.2]], [1, onRoof(2.45, 0.75, 0.3)], [1.3, onRoof(2.6, 0.2, 0.25)], [2, [3.5, 3.1, 0.95]], [2.6, [4.6, 3.12, 0.96]], [2.8, [5.05, 3.45, 1.0]], [3, [5.45, 3.35, 1.05]], [3.35, [5.75, 1.6, 1.1]], [3.5, [5.75, 1.3, 1.08]], [4, [5.75, 1.42, 1.02]], [4.5, [5.75, 1.36, 1.02]], [5, [5.75, 1.44, 1.02]], [6, [5.75, 1.4, 1.02]]],
      rot: [[-4, [0, 1.2, 0]], [-0.82, [0, 1.2, 0]], [-0.7, [-1.4, 0, 0]], [-0.5, [-1.3, 0, 0]], [-0.28, [-0.4, 0.6, 0.4]], [0, [-0.25, 1.4, 0]], [0.2, [-0.3, 1.35, 0]], [0.55, [0, 1.4, 0]], [1, [-0.3, 1.8, 0]], [1.3, [-0.6, 1.57, 0]], [2, [0, 1.57, 0]], [2.6, [0, 1.57, -0.0]], [3, [0, 1.57, -0.0]], [3.35, [0, 1.57, 0]], [6, [0, 1.57, 0]]],
    });
    const dive = track([[2.6, 0], [2.8, -0.5], [3, 0.35], [3.35, 1.45], [6, 1.4]]); // nose down into the mailbox
    this.movers.push((t) => {
      fish.rotation.order = 'YXZ';
      if (t > 1.6) fish.rotation.set(dive(t), 1.57, 0);
      else { fish.rotation.order = 'XYZ'; }
      const calm = t < -0.82 ? 0.15 : 1;
      this.tail.rotation.y = Math.sin(t * 17 + 1) * 0.65 * calm;
      fish.scale.setScalar(track([[-0.82, 0.62], [-0.5, 1.35], [3, 1.3], [3.4, 1]])(t));
    });
    this.spot('vis', () => fish.position.clone());

    // the bowl and its water
    const bowl = (this.bowl = this.group(0, 0, 0));
    this.mesh('kom', new THREE.SphereGeometry(0.4, 18, 12, 0, Math.PI * 2, Math.PI * 0.24, Math.PI * 0.76), 0.9, [0, 0, 0], { parent: bowl, beam: true, noShadow: true, glow: 0.2 });
    this.mesh('kom', new THREE.TorusGeometry(0.275, 0.03, 6, 22), 1, [0, 0.29, 0], { parent: bowl, r: [Math.PI / 2, 0, 0], glow: 0.7 });
    this.mesh('kom', new THREE.TorusGeometry(0.4, 0.008, 4, 28), 1, [0, 0, 0], { parent: bowl, glow: 0.7 });
    this.inside = this.mesh('kom', new THREE.CylinderGeometry(0.39, 0.33, 0.22, 16), 0.5, [0, -0.08, 0], { parent: bowl, beam: true, noShadow: true });
    this.movers.push((t) => (this.inside.visible = t < -0.8));
    const headAt = () => P.joost.where('head');
    const fall = track([[-4, [0.98, 0.52, 0.75]], [-0.82, [0.98, 0.54, 0.75]], [-0.55, [0.9, 1.7, 0.6]], [0, [0.8, 2.62, 0.05]], [0.5, [0.7, 2.75, -0.9]], [0.9, [0.5, 2.42, -1.95]], [1.2, [0.48, 2.42, -2.1]], [3.05, [0.48, 2.42, -2.1]], [3.25, [0.45, 2.46, -1.85]], [3.45, [0.1, 2.35, -1.25]], [3.6, [-0.1, 2.0, -1.0]]]);
    const spin = track([[-0.82, [0, 0, 0]], [-0.4, [0.8, 0, 0.5]], [0, [1.6, 0, 0.7]], [0.6, [0.5, 0, 0.3]], [0.9, [0.3, 0, -0.2]], [1.2, [-0.15, 0, 0.1]], [1.6, [0.15, 0, 0]], [2, [-0.1, 0, 0.12]], [2.5, [0, 0, -0.08]], [3.05, [0, 0, 0]], [3.3, [0.9, 0, 0]], [3.55, [2.9, 0, 0]], [3.7, [3.14, 0, 0.12]], [4, [3.14, 0, 0.1]]]);
    this.movers.push((t) => {
      if (t < 3.6) bowl.position.set(...fall(t));
      else bowl.position.copy(headAt()).add(V(0, 0.06, 0.02));
      bowl.rotation.set(...spin(t));
    });
    this.spot('kom', () => bowl.position.clone());
    // drops: thrown at -0.75 s, each with its own path, floor at the end
    const drops = [];
    const drop = (name, tone, from, speed, start, size, stretch = 1) => {
      const m = this.mesh(HOUSE + (name === 'kom' ? 14 : 15), new THREE.IcosahedronGeometry(size, 1), tone, from, { glow: name === 'kom' ? 0.55 : 0 }); // too many to be things
      drops.push({ m, from, speed, start, stretch, floor: from[2] < 1.4 ? 0.02 : -0.2 });
    };
    const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < 30; i++) drop('kom', 0.95, [1, 0.9, 0.7], [(rnd(i, 1) - 0.62) * 1.7, 1.2 + rnd(i, 2) * 3.4, (rnd(i, 3) - 0.35) * 1.4], -0.74, 0.03 + rnd(i, 4) * 0.055, 1.5);
    // coffee: tray, cups and what was in them
    this.tray = this.group(0, 0, 0);
    this.mesh('koffie', new THREE.CylinderGeometry(0.3, 0.28, 0.025, 18), 0.8, [0, 0, 0], { parent: this.tray });
    this.move(this.tray, {
      pos: [[-4, [-2.57, 1.0, -0.92]], [-2, [-2.33, 1.0, -0.52]], [-1, [-2.23, 1.0, -0.37]], [-0.55, [-2.2, 1.35, -0.25]], [0, [-2.25, 2.0, 0.1]], [0.6, [-2.3, 1.2, 0.35]], [1, [-2.35, 0.1, 0.45]], [1.2, [-2.35, 0.03, 0.5]]],
      rot: [[-1, [0, 0, 0]], [0, [-1.0, 0.3, 0.5]], [0.7, [-2.6, 0, 0.6]], [1, [-3.0, 0, 0.2]], [1.2, [-3.14, 0, 0]]],
    });
    const cup = (i, from, mid, end, tEnd, last = [0, 0, 0]) => {
      const g = this.group(...from);
      this.mesh('koffie', new THREE.CylinderGeometry(0.075, 0.05, 0.11, 10, 1, true), 1, [0, 0.055, 0], { parent: g });
      this.mesh('koffie', new THREE.CircleGeometry(0.05, 10), 1, [0, 0.002, 0], { parent: g, r: [Math.PI / 2, 0, 0] });
      this.mesh('koffie', new THREE.TorusGeometry(0.032, 0.01, 5, 9), 1, [0.085, 0.055, 0], { parent: g });
      const base = track([[-4, [-2.57, 1.01, -0.92]], [-2, [-2.33, 1.01, -0.52]], [-1, [-2.23, 1.01, -0.37]]]);
      const path = track([[-1, [from[0] - 0.0, 1.01, from[2]]], [0, mid], [tEnd, end], [6, end]]);
      const turn = track([[-1, [0, 0, 0]], [0, [1.2 + i, i, 0.8 - i * 0.7]], [tEnd, last], [6, last]]);
      this.movers.push((t) => {
        const o = [from[0] + 2.23, from[2] + 0.37];
        if (t < -1) { const b = base(t); g.position.set(b[0] + o[0], b[1], b[2] + o[1]); g.rotation.set(0, 0, 0); }
        else { g.position.set(...path(t)); g.rotation.set(...turn(t)); }
      });
      return g;
    };
    cup(0, [-2.33, 1, -0.45], [-2.75, 2.15, 0.25], [-3.18, 1.5, 0.92], 1.35, [Math.PI - 0.1, 0, 0.3]);
    cup(1, [-2.12, 1, -0.42], [-1.95, 2.3, 0.2], [-1.8, 0.04, 1.8], 1.1, [0, 0, 1.5]);
    cup(2, [-2.24, 1, -0.25], [-2.3, 1.75, 0.55], [-2.5, 0.04, 1.7], 1, [0, 1, 1.5]);
    for (let i = 0; i < 22; i++) drop('koffie', 0.03, [-2.25, 1.15, -0.25], [(rnd(i, 7) - 0.62) * 1.9, 2.1 + rnd(i, 8) * 2.9, 0.35 + rnd(i, 9) * 1.5], -0.85, 0.025 + rnd(i, 10) * 0.05, 2);
    this.spot('koffie', () => this.tray.position.clone().add(V(0, 0.15, 0.1)));
    // roof tiles and dust under the hole
    for (let i = 0; i < 9; i++) {
      const b = this.box('gat', [0.2, 0.04, 0.16], 0.5, [0, 0, 0]);
      const from = onRoof(HOLE[0] + (rnd(i, 11) - 0.5) * 0.5, HOLE[1] + (rnd(i, 12) - 0.5) * 0.8, 0.1);
      drops.push({ m: b, from, speed: [(rnd(i, 13) - 0.5) * 2.4, 2.4 + rnd(i, 14) * 2.2, 0.3 + rnd(i, 15) * 1.4], start: -0.52, stretch: 0, roof: true, spin: rnd(i, 16) * 5 + 2 });
    }
    this.puffs = Array.from({ length: 26 }, (_, i) => {
      const m = this.mesh('stof', new THREE.IcosahedronGeometry(0.05 + rnd(i, 20) * 0.1, 1), 0.95, [0, 0, 0], { beam: false, noShadow: true });
      return { m, x: 1.25 + (rnd(i, 21) - 0.5) * 0.6, z: -0.3 + (rnd(i, 22) - 0.5) * 0.7, y: 1.5 + rnd(i, 23) * 1.25, f: 0.3 + rnd(i, 24) * 0.55, d: rnd(i, 25) - 0.5 };
    });
    this.movers.push((t) => {
      for (const p of this.puffs) {
        const a = t + 0.55;
        p.m.visible = a > 0 && t < 3.4;
        const grow = Math.min(1, a * 3) * (1 - Math.max(0, t - 1.2) / 2.3);
        p.m.position.set(p.x + p.d * a * 0.45, Math.max(0.06, p.y + 0.35 - p.f * a * 0.9), p.z + p.d * a * 0.4 * (p.f > 0.5 ? 1 : -1));
        p.m.scale.setScalar(Math.max(0.01, grow));
      }
      for (const d of drops) {
        const a = t - d.start;
        d.m.visible = a > 0;
        if (a <= 0) continue;
        const g = d.roof ? 5.5 : 3.6; // cartoon gravity, so things hang a little longer
        let x = d.from[0] + d.speed[0] * a, y = d.from[1] + d.speed[1] * a - g * a * a * 0.5, z = d.from[2] + d.speed[2] * a;
        const vy = d.speed[1] - g * a;
        const ground = d.roof ? (z < 0.8 ? EAVE.y + ((EAVE.z - z) / Math.cos(TILT)) * Math.sin(TILT) + 0.2 : 0.03) : 0.015;
        if (y < ground) {
          y = ground;
          d.m.rotation.set(d.roof && z < 0.8 ? TILT : 0, 0, 0);
          d.m.scale.set(d.stretch ? 1.9 : 1, d.stretch ? 0.12 : 1, d.stretch ? 1.9 : 1);
          if (d.rest) [x, z] = d.rest; else if (!d.restT || t >= d.restT) { d.restT = t; }
          const hit = (d.speed[1] + Math.sqrt(Math.max(0, d.speed[1] ** 2 + 2 * g * (d.from[1] - ground)))) / g;
          if (!d.roof) { x = d.from[0] + d.speed[0] * hit; z = d.from[2] + d.speed[2] * hit; }
        } else if (d.stretch) {
          d.m.scale.set(1, 1 + Math.min(1.4, Math.abs(vy) * 0.28 * d.stretch), 1);
          d.m.rotation.set(d.speed[2] * 0.2, 0, -d.speed[0] * 0.25);
        } else { d.m.scale.setScalar(1); d.m.rotation.set(a * d.spin, a * 2, a * d.spin * 0.6); }
        if (d.roof && z > 0.95 && y < 2.4) d.m.visible = y > 0.031;
        d.m.position.set(x, y, z);
      }
    });
    this.spot('stof', () => { const p = V(); let n = 0; for (const q of this.puffs) if (q.m.visible) { p.add(q.m.position); n++; } return n ? p.divideScalar(n) : V(1.2, 1, 0); });

    // moustache
    const tash = (this.tash = this.group(0, 0, 0));
    for (const x of [-1, 1]) {
      this.mesh('snor', new THREE.SphereGeometry(0.075, 10, 7), 0.02, [x * 0.065, 0, 0], { parent: tash, r: [0, 0, x * -0.3], s: [1.35, 0.72, 0.6] });
      this.mesh('snor', new THREE.ConeGeometry(0.036, 0.12, 6), 0.02, [x * 0.185, 0.035, 0], { parent: tash, r: [0, 0, x * -1.0] });
    }
    const drift = track([[-1.15, [0, 0, 0]], [0, [2.3, 1.5, 1.05]], [1, [2.45, 1.0, 1.0]], [2, [2.05, 0.75, 1.0]], [3, [2.1, 0.06, 1.25]], [6, [2.1, 0.06, 1.25]]]);
    this.movers.push((t) => {
      const h = P.henk;
      const on = V(0, -h.headR * 0.3, h.headR * 1.1);
      if (t < -1.15) { tash.position.copy(h.face.localToWorld(on)); h.face.getWorldQuaternion(tash.quaternion); }
      else {
        const start = this.tashFrom ?? (this.tashFrom = V(2.3, 1.7, 0.75));
        const k = Math.min(1, (t + 1.15) / 1.15);
        const to = V(...drift(Math.max(0, t)));
        tash.position.copy(start).lerp(to, k);
        tash.rotation.set(t < 2.9 ? 0 : -1.4 * Math.min(1, (t - 2.9) * 4), 0.15, Math.sin(t * 2.6 + 0.4) * (t < 2.8 ? 0.5 : 0));
      }
      tash.scale.setScalar(t < -1.15 ? 1 : 1.35);
    });
    this.spot('snor', () => tash.position.clone());

    // the fibre cable
    const fibre = st.material(idOf.kabel, 0.03);
    this.cableA = new Strand(st, fibre, { radius: 0.024, steps: 40 });
    this.cableB = new Strand(st, fibre, { radius: 0.024, steps: 70 });
    this.tipA = this.mesh('kabel', new THREE.SphereGeometry(0.045, 8, 6), 1, [0, 0, 0], { glow: 1 });
    this.tipB = this.mesh('kabel', new THREE.SphereGeometry(0.045, 8, 6), 1, [0, 0, 0], { glow: 1 });
    const CUT = [-0.72, 0.84, 0.86];
    const endA = track([[-2.1, CUT], [-1.8, [-1.05, 1.05, 0.95]], [-1.2, [-1.02, 0.95, 1.2]], [0, [-0.98, 0.83, 1.12]], [6, [-0.98, 0.83, 1.12]]]);
    const B = [
      [[-2.1, CUT], [-1.8, [-0.2, 1.3, 0.95]], [-1.2, [0.5, 2.0, 1.1]], [-0.6, [0.3, 1.0, 1.2]], [0, [1.55, 1.75, 1.15]], [0.5, [2.6, 1.9, 0.4]], [1, [3.05, 1.15, -1.15]], [2.3, [3.05, 1.12, -1.2]], [2.7, [2.6, 0.3, -0.6]], [3, [2.3, 0.03, -0.5]]],
      [[-2.1, [-0.3, 0.92, 0.83]], [-1.8, [0.1, 0.95, 0.9]], [-1.2, [0.9, 1.5, 1.1]], [-0.6, [0.9, 1.5, 1.2]], [0, [1.75, 1.2, 1.35]], [0.5, [2.5, 1.2, 0.9]], [1, [2.75, 0.75, -0.4]], [2.3, [2.7, 0.6, -0.5]], [3, [2.0, 0.03, -0.2]]],
      [[-2.1, [0.2, 1.0, 0.8]], [-1.8, [0.6, 1.2, 0.8]], [-1.2, [1.3, 1.2, 1.0]], [-0.6, [1.7, 1.0, 1.2]], [0, [2.1, 0.75, 1.4]], [1, [2.55, 0.25, 0.2]], [2.3, [2.5, 0.2, 0.2]], [3, [2.2, 0.03, 0.3]]],
      [[-2.1, [0.5, 1.05, 0.78]], [-1.8, [1.0, 1.3, 0.8]], [-1.2, [1.8, 1.5, 0.9]], [-0.6, [2.3, 1.35, 1.1]], [0, [2.6, 0.95, 1.35]], [1, [2.8, 0.5, 0.4]], [2.3, [2.75, 0.7, 0.35]], [3, [2.7, 0.03, 0.15]]],
    ].map(track);
    this.movers.push((t) => {
      const a = endA(t);
      const sag = t < -2.1 ? 0 : Math.min(1, (t + 2.1) * 2);
      this.cableA.set([[-4.15, 1.05, 0.35], [-3.75, 0.96 - sag * 0.25, 0.8], [-3.1, 0.9 - sag * 0.12, 1.15 - (1 - sag) * 0.1], [-2.2, 0.85 - sag * 0.03, 1.05 - (1 - sag) * 0.1], [-1.5, 0.84 - sag * 0.02, 1.12 - (1 - sag) * 0.18], a]);
      const hand = P.henk.where('r');
      this.cableB.set([...B.map((b) => b(t)), t < 2.3 ? hand : V(2.95, 0.03, 0.35)]);
      this.tipA.position.set(...a);
      this.tipB.position.set(...B[0](t));
      this.tipA.visible = this.tipB.visible = t > -2.1;
      this.cableSpot = V(...B[2](t));
      this.tip = V(...B[0](t));
    });
    this.spot('kabel', () => this.cableSpot.clone());

    // the spark
    this.bolts = [0, 1, 2].map(() => new Strand(st, st.material(idOf.bliksem, 1, { glow: 1 }), { radius: 0.045, steps: 26, sides: 4 }));
    this.star = this.mesh('bliksem', new THREE.OctahedronGeometry(0.2, 0), 1, [0, 0, 0], { glow: 1, noShadow: true });
    this.movers.push((t) => {
      const on = t > 0.9 && t < 2.28;
      this.star.visible = on;
      this.bolts.forEach((b, i) => {
        b.mesh.visible = on;
        b.mesh.userData.noShadow = true;
        if (!on) return;
        const a = this.accuAt.clone().add(V(0.1, 0.05, 0));
        const e = [this.tip.clone(), V(3.75, 1.75, -1.0), V(3.2, 2.1, -2.35)][i];
        const seed = Math.floor(t * 14) * 7 + i * 13;
        const pts = Array.from({ length: 7 }, (_, k) => a.clone().lerp(e, k / 6).add(k && k < 6 ? V((rnd(seed, k) - 0.5) * 0.42, (rnd(seed, k + 9) - 0.5) * 0.42, (rnd(seed, k + 18) - 0.5) * 0.3) : V()));
        // straight pieces with sharp corners: repeat each corner
        b.set(pts.flatMap((p) => [p, p.clone().add(V(0.001, 0.002, 0))]));
      });
      this.star.position.copy(this.accuAt).add(V(0.1, 0.05, 0.05));
      this.star.rotation.set(t * 20, t * 13, 0);
      this.star.scale.setScalar(0.8 + 0.5 * Math.abs(Math.sin(t * 23)));
    });
    this.spot('bliksem', () => this.accuAt.clone().add(V(0, 0.35, 0.1)));

    // twelve metres of poem
    this.poem = new Strand(st, st.material(idOf.papier, 1, { pattern: 9 }), { width: 0.24, steps: 150 });
    const S = [
      [[-4, [-0.45, 0.55, -0.55]], [-0.8, [-0.45, 0.55, -0.55]], [0, [-0.75, 2.15, -0.7]], [1, [-0.7, 1.95, -0.6]], [2, [-0.75, 2.0, -0.55]], [3, [-0.6, 1.2, -0.5]], [4, [-0.4, 0.4, -0.45]]],
      [[-4, [0.1, 0.05, -0.35]], [-0.8, [0.1, 0.05, -0.35]], [0, [-1.15, 1.95, -0.45]], [1, [-1.15, 2.0, -0.3]], [2, [-1.2, 1.85, -0.15]], [3, [-0.3, 0.7, -0.1]], [4, [-0.1, 0.05, 0]]],
      [[-4, [0.0, 0.12, 0.05]], [-0.8, [0.0, 0.12, 0.05]], [0, [-1.6, 2.5, -0.1]], [1, [-1.65, 2.25, 0.15]], [2, [-1.7, 2.3, 0.35]], [3, [-0.9, 1.1, 1.0]], [4, [-0.45, 0.84, 0.7]]],
      [[-4, [0.35, 0.05, 0.2]], [-0.8, [0.35, 0.05, 0.2]], [0, [-2.05, 2.1, 0.25]], [1, [-2.15, 2.05, 0.4]], [2, [-2.1, 1.7, 0.6]], [3, [-1.8, 0.95, 1.05]], [4, [-1.7, 0.83, 1.08]]],
      [[-4, [0.05, 0.15, 0.25]], [-0.8, [0.05, 0.15, 0.25]], [0, [-2.55, 2.55, 0.45]], [1, [-2.7, 2.15, 0.6]], [2, [-2.8, 1.9, 0.8]], [3, [-2.5, 1.0, 1.15]], [4, [-2.4, 0.5, 1.3]]],
      [[-4, [0.3, 0.05, 0.35]], [-0.8, [0.3, 0.05, 0.35]], [0, [-3.1, 2.1, 0.75]], [1, [-3.35, 1.75, 0.95]], [2, [-3.4, 1.45, 1.1]], [3, [-3.1, 0.85, 1.3]], [4, [-3.0, 0.3, 1.6]]],
      [[-4, [0.1, 0.2, 0.4]], [-0.8, [0.1, 0.2, 0.4]], [0, [-3.7, 2.45, 1.0]], [1, [-3.9, 1.75, 1.3]], [2, [-3.8, 1.0, 1.5]], [3, [-3.7, 0.3, 1.7]], [4, [-3.6, 0.04, 1.85]]],
    ].map(track);
    const wind = track([[-1, 0.1], [0, 1], [2, 0.8], [4, 0.2]]);
    this.movers.push((t) => {
      const a = P.joost.where('r'), b = P.joost.where('l');
      const lost = Math.min(1, Math.max(0, (t - 3.45) * 4));
      const drop = (p) => p.lerp(V(p.x, 0.12, -0.4), lost);
      this.poem.set([drop(a), drop(b), ...S.map((s) => s(t))], wind(t));
      this.poemSpot = V(...S[2](t));
    });
    this.spot('papier', () => this.poemSpot.clone());

    // moonlight through the hole
    const top = V(...onRoof(...HOLE, 0));
    const shape = fishOutline(1.4);
    const pos = [];
    const p0 = shape.map((p) => V(...onRoof(HOLE[0] + p.x, HOLE[1] + p.y, 0)));
    const p1 = p0.map((p) => { const d = V(-0.36, -1, 0.3); return p.clone().addScaledVector(d, p.y - 0.01); });
    shape.forEach((_, i) => { const j = (i + 1) % shape.length; for (const q of [p0[i], p1[i], p0[j], p0[j], p1[i], p1[j]]) pos.push(q.x, q.y, q.z); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.beam = this.mesh('maan', g, 0, [0, 0, 0], { glow: 0.11, beam: true, noShadow: true });
    const floor = new THREE.Shape(p1.map((p) => new THREE.Vector2(p.x, -p.z)));
    this.pool = this.mesh('maan', new THREE.ShapeGeometry(floor), 0, [0, 0.012, 0], { r: [-Math.PI / 2, 0, 0], glow: 0.8, noShadow: true });
    this.top = top;
  }

  // light -------------------------------------------------------------------------------------------
  #light() {
    const day = V(-0.42, 0.62, 0.66).normalize();
    const moon = V(0.55, 0.72, 0.42).normalize();
    this.movers.push((t) => {
      const s = this.stage.shared;
      this.dark = t > 2.25 && t < 4.55;
      const over = t > 0.95 && t < 2.25;
      const flick = over ? 0.85 + 0.15 * Math.sin(Math.floor(t * 16) * 5.1) : 1;
      s.sunDir.value.copy(this.dark ? moon : day);
      s.sun.value = this.dark ? 0.5 : over ? 0.5 : 0.36;
      s.ambient.value = this.dark ? 0.05 : over ? 0.42 : 0.74;
      s.invert.value = this.dark ? 0 : 1;
      const lamp = this.bulb.getWorldPosition(V());
      s.lamps.value[0].set(lamp.x, lamp.y, lamp.z, this.dark ? 0 : over ? 0.75 * flick : 0.35);
      s.reach.value[0] = 0.5;
      const cake = this.cake.position;
      s.lamps.value[1].set(cake.x, cake.y + 0.62, cake.z + 0.12, this.dark ? 1.35 : 0.12);
      s.reach.value[1] = 1.5;
      const a = this.accuAt;
      s.lamps.value[2].set(a.x, a.y + 0.4, a.z + 0.5, over ? 1.1 * flick : 0);
      s.reach.value[2] = 0.35;
      this.bulb.material.uniforms.glow.value = this.dark ? 0 : 1;
      this.tv.material.uniforms.glow.value = this.dark ? 0 : over ? 0.95 : 0.7;
      this.tv.material.uniforms.tone.value = this.dark ? 0.1 : 0.5;
      this.fuse.material.uniforms.glow.value = this.dark ? 0 : 0;
      this.game.forEach((g) => (g.visible = !this.dark));
      this.game[2].position.x = 2 + 0.4 * Math.sin(Math.min(t, 2) * 2.2);
      this.beam.visible = this.pool.visible = this.sky.visible = this.dark;
      this.cells.forEach((c, i) => (c.material.uniforms.glow.value = t < 0.9 ? (i < 2 ? 1 : 0) : t < 2.25 ? 1 : 0));
      this.cells.forEach((c, i) => (c.material.uniforms.tone.value = t < 0.9 ? (i < 2 ? 1 : 0.1) : t < 2.25 ? 1 : 0.05));
      this.flames.forEach((f, i) => { f.visible = t < 4.4; f.scale.set(1, 1.8 + 0.4 * Math.sin(t * 11 + i), 1); });
    });
  }

  set(t) {
    this.t = t;
    for (const p of Object.values(this.people)) p.at(t);
    for (const m of this.movers) m(t);
    this.stage.scene.updateMatrixWorld(true);
  }
}
