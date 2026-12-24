// Little people with jointed arms and legs. Tell them where hands and feet are; elbows follow.
import { THREE } from './stage.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Values over time, [[t, value], ...]. Smooth, and really still where two neighbours are equal. */
export function track(keys) {
  const list = Array.isArray(keys?.[0]) ? keys : [[0, keys]];
  const many = Array.isArray(list[0][1]);
  const rows = list.map(([t, v]) => [t, many ? v : [v]]);
  const slope = (i, k) => {
    const a = rows[i - 1], b = rows[i], c = rows[i + 1];
    if (!a || !c || a[1][k] === b[1][k] || b[1][k] === c[1][k]) return 0;
    return (c[1][k] - a[1][k]) / (c[0] - a[0]);
  };
  return (t) => {
    let i = 0;
    while (i < rows.length - 1 && rows[i + 1][0] <= t) i++;
    const a = rows[i], b = rows[i + 1];
    let out;
    if (!b || t <= a[0]) out = a[1];
    else {
      const h = b[0] - a[0], s = (t - a[0]) / h, s2 = s * s, s3 = s2 * s;
      out = a[1].map((v, k) => (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * h * slope(i, k) + (3 * s2 - 2 * s3) * b[1][k] + (s3 - s2) * h * slope(i + 1, k));
    }
    return many ? out : out[0];
  };
}

/** Put a unit-high cylinder between two points. */
export function span(mesh, a, b) {
  const d = b.clone().sub(a);
  const n = d.length() || 1e-4;
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(n));
  mesh.scale.y = n;
}

const REST = {
  root: [0, 0, 0], yaw: 0, hip: 0.86, lean: [0, 0, 0], head: [0, 0, 0],
  l: [-0.3, 0.85, 0.08], r: [0.3, 0.85, 0.08], fl: [-0.12, 0, 0], fr: [0.12, 0, 0], mouth: 0, eyes: 1, smile: 0,
};

export class Person {
  /**
   * look: { size, girth, skin, top, topPattern, legs, shoes, skirt } tones 0-1.
   * dress(person, add) adds hair, hats and glasses. moves: tracks by name (see REST).
   */
  constructor(stage, id, look, moves, dress) {
    const { size = 1, girth = 1, skin = 0.92, top = 0.5, topPattern = 0, legs = 0.2, shoes = 0.05, skirt = null } = look;
    this.s = size;
    this.group = new THREE.Group();
    this.mat = (tone, o) => stage.material(id, tone, o);
    const add = (this.add = (geo, tone, parent, p = [0, 0, 0], r = [0, 0, 0], sc = [1, 1, 1], o = {}) => {
      const m = new THREE.Mesh(geo, tone.isMaterial ? tone : this.mat(tone, o));
      m.position.set(...p); m.rotation.set(...r); m.scale.set(...sc);
      parent.add(m);
      return m;
    });
    const s = size;
    const g = girth;
    const tube = (a, b) => new THREE.CylinderGeometry(a * s, b * s, 1, 9);
    this.trunk = new THREE.Group();
    this.group.add(this.trunk);
    this.long = 0.5 * s;
    add(new THREE.CylinderGeometry(0.13 * s * g, 0.19 * s * g, 0.56 * s, 12), top, this.trunk, [0, 0.25 * s, 0], [0, 0, 0], [1, 1, 0.8], { pattern: topPattern });
    add(new THREE.SphereGeometry(0.135 * s * g, 12, 6), top, this.trunk, [0, 0.52 * s, 0], [0, 0, 0], [1.25, 0.55, 0.85], { pattern: topPattern });
    add(new THREE.SphereGeometry(0.19 * s * g, 12, 8), skirt ?? legs, this.trunk, [0, 0, 0], [0, 0, 0], [1, 0.75, 0.85]);
    if (skirt !== null) add(new THREE.CylinderGeometry(0.18 * s * g, 0.3 * s * g, 0.5 * s, 12, 1, true), skirt, this.trunk, [0, -0.2 * s, 0.02], [0, 0, 0], [1, 1, 0.85], { pattern: topPattern });
    this.skull = new THREE.Group();
    this.skull.position.y = 0.6 * s;
    this.trunk.add(this.skull);
    const head = (this.headR = 0.2 * s);
    add(new THREE.CylinderGeometry(0.055 * s, 0.06 * s, 0.16 * s, 8), skin, this.skull, [0, 0, 0]);
    this.face = new THREE.Group();
    this.face.position.y = 0.21 * s;
    this.skull.add(this.face);
    add(new THREE.SphereGeometry(head, 18, 14), skin, this.face, [0, 0, 0], [0, 0, 0], [0.92, 1.08, 0.95]);
    add(new THREE.SphereGeometry(head * 0.2, 8, 6), skin, this.face, [0, -head * 0.05, head * 1.02], [0, 0, 0], [0.9, 1, 1.25]);
    for (const x of [-1, 1]) add(new THREE.SphereGeometry(head * 0.2, 6, 6), skin, this.face, [x * head * 0.93, 0, 0], [0, 0, 0], [0.5, 1.1, 0.8]);
    this.eye = [-1, 1].map((x) => {
      const e = new THREE.Group();
      e.position.set(x * head * 0.36, head * 0.22, head * 0.78);
      this.face.add(e);
      add(new THREE.SphereGeometry(head * 0.27, 12, 8), 1, e, [0, 0, 0], [0, 0, 0], [0.9, 1.1, 0.7], { glow: 0.9 });
      e.pupil = add(new THREE.SphereGeometry(head * 0.12, 8, 6), 0, e, [0, 0, head * 0.16]);
      return e;
    });
    this.lids = [-1, 1].map((x) => add(new THREE.TorusGeometry(head * 0.17, head * 0.035, 4, 8, Math.PI), 0, this.face, [x * head * 0.36, head * 0.2, head * 0.9], [0.1, x * 0.35, Math.PI]));
    this.mouth = add(new THREE.SphereGeometry(head * 0.36, 12, 8), 0, this.face, [0, -head * 0.5, head * 0.76], [0.35, 0, 0], [1, 1, 0.45]);
    this.grin = add(new THREE.TorusGeometry(head * 0.36, head * 0.05, 4, 12, Math.PI), 0, this.face, [0, -head * 0.34, head * 0.86], [0.35, 0, Math.PI]);
    // limbs
    this.reach = [0.29 * s, 0.29 * s];
    this.stride = [0.43 * s, 0.43 * s];
    this.arms = ['l', 'r'].map((k, i) => ({
      k, x: (i ? 1 : -1) * 0.17 * s * Math.sqrt(g), a: add(tube(0.052, 0.045), top, this.group, undefined, undefined, undefined, { pattern: topPattern }), b: add(tube(0.045, 0.036), look.bare ? skin : top, this.group, undefined, undefined, undefined, { pattern: look.bare ? 0 : topPattern }),
      end: add(new THREE.SphereGeometry(0.062 * s, 8, 6), skin, this.group),
    }));
    this.legs = ['fl', 'fr'].map((k, i) => ({
      k, x: (i ? 1 : -1) * 0.09 * s * g, a: add(tube(0.085, 0.066), legs, this.group), b: add(tube(0.066, 0.05), legs, this.group),
      end: add(new THREE.SphereGeometry(0.1 * s, 10, 6), shoes, this.group, [0, 0, 0], [0, 0, 0], [0.8, 0.6, 1.5]),
    }));
    let part = 0;
    dress?.(this, (geo, tone, parent, p, r, sc, o) => add(geo, tone, parent, p, r, sc, { part: (part++ % 6) + 1, ...o }), head);
    this.moves = {};
    for (const k of Object.keys(REST)) this.moves[k] = track(moves[k] ?? REST[k]);
    this.hands = { l: V(), r: V() };
    stage.scene.add(this.group);
  }

  at(t) {
    const m = {};
    for (const k in this.moves) m[k] = this.moves[k](t);
    const s = this.s;
    this.group.position.set(...m.root);
    this.group.rotation.y = m.yaw;
    this.trunk.position.set(0, m.hip * s, 0);
    this.trunk.rotation.set(m.lean[0], m.lean[1], m.lean[2]);
    this.skull.rotation.set(m.head[0], m.head[1], m.head[2]);
    this.trunk.updateMatrix();
    const open = Math.max(0.02, m.eyes);
    this.eye.forEach((e) => { e.visible = m.eyes > 0.15; e.scale.set(0.8 + 0.2 * open, Math.min(1.35, open), 1); e.pupil.scale.setScalar(open > 1.1 ? 0.6 : 1); });
    this.lids.forEach((l) => (l.visible = m.eyes <= 0.15));
    this.mouth.visible = m.mouth > 0.06;
    this.mouth.scale.set(0.55 + 0.45 * m.mouth, Math.max(0.05, m.mouth), 0.45);
    this.grin.visible = m.mouth <= 0.06;
    this.grin.scale.set(0.5 + 0.5 * Math.abs(m.smile), m.smile || 0.08, 1);
    for (const arm of this.arms) {
      const a = V(arm.x, 0.5 * s, 0).applyMatrix4(this.trunk.matrix);
      const b = V(...m[arm.k]).multiplyScalar(s);
      this.#limb(arm, a, b, this.reach, V(arm.x * 3, -0.6 * s, -0.5 * s));
      this.hands[arm.k].copy(b);
    }
    for (const leg of this.legs) {
      const a = V(leg.x, -0.02, 0).applyMatrix4(this.trunk.matrix);
      const b = V(...m[leg.k]).multiplyScalar(s).add(V(0, 0.07 * s, 0));
      const knee = this.#limb(leg, a, b, this.stride, V(leg.x, 0.35 * s, s));
      const shin = knee.sub(b).normalize();
      leg.end.quaternion.setFromUnitVectors(UP, shin);
      leg.end.position.add(V(0, -0.02 * s, 0.05 * s).applyQuaternion(leg.end.quaternion));
    }
    this.group.updateMatrixWorld(true);
    return m;
  }

  #limb(limb, a, b, [l1, l2], pole) {
    const d = b.clone().sub(a);
    const n = Math.max(d.length(), 1e-3);
    const f = Math.max(1, n / (l1 + l2) + 0.002); // arms may stretch a little: this is a cartoon
    const p = l1 * f, q = l2 * f;
    const along = (p * p - q * q + n * n) / (2 * n);
    const out = Math.sqrt(Math.max(0, p * p - along * along));
    const axis = d.clone().divideScalar(n);
    const side = pole.clone().addScaledVector(axis, -pole.dot(axis)).normalize();
    const joint = a.clone().addScaledVector(axis, along).addScaledVector(side, out);
    span(limb.a, a, joint);
    span(limb.b, joint, b);
    limb.end.position.copy(b);
    return joint;
  }

  /** World position of a hand ('l' or 'r'), or of the head. */
  where(part) {
    if (part === 'head') return this.face.getWorldPosition(V());
    return this.group.localToWorld(this.hands[part].clone());
  }
}
