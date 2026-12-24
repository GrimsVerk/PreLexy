// Hundreds of little boxes and balls are easy to write and slow to draw. This glues together
// whatever never moves relative to its neighbours, so a phone draws a few dozen things instead.
import { THREE } from './stage.js';

const print = (o) => {
  o.updateMatrix();
  const u = o.material?.uniforms;
  return [...o.matrix.elements].map((x) => x.toFixed(4)).join() + o.visible + (u ? `${u.tone.value},${u.glow.value}` : '');
};

export function bake(stage, world, from = -4, to = 6) {
  // 1. what stays the same, compared with its parent, during all ten seconds?
  const nodes = [];
  stage.scene.traverse((o) => { if (o !== stage.scene) nodes.push({ o, still: true, first: null }); });
  for (let t = from; t <= to; t += 0.23) {
    world.set(t);
    for (const n of nodes) {
      if (!n.still) continue;
      const p = print(n.o);
      if (n.first === null) n.first = p;
      else if (p !== n.first) n.still = false;
    }
  }
  const still = new Map(nodes.map((n) => [n.o, n.still]));
  // 2. glue meshes with the same surface to the nearest thing that does move
  const heaps = new Map();
  for (const { o, still: s } of nodes) {
    if (!o.isMesh || !s || !o.frustumCulled || o.parent.isMesh || !o.visible) continue;
    let base = o.parent;
    while (base !== stage.scene && still.get(base)) base = base.parent;
    const u = o.material.uniforms;
    const key = [base.uuid, u.pattern.value, u.grain.value.toArray(), u.beam.value, o.material.side, Boolean(o.userData.noShadow)].join('|');
    if (!heaps.has(key)) heaps.set(key, { base, list: [] });
    heaps.get(key).list.push(o);
  }
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const size = new THREE.Vector3();
  for (const { base, list } of heaps.values()) {
    if (list.length < 2) continue;
    const pos = [], own = [], data = [], uv = [];
    for (const o of list) {
      m.copy(o.matrix);
      for (let p = o.parent; p !== base; p = p.parent) m.premultiply(p.matrix);
      size.setFromMatrixScale(o.matrixWorld);
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      const a = g.attributes.position, b = g.attributes.uv, u = o.material.uniforms;
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i);
        own.push(v.x * size.x, v.y * size.y, v.z * size.z);
        v.applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        data.push(u.tone.value, u.glow.value, u.id.value, u.part.value);
        uv.push(b?.getX(i) ?? 0, b?.getY(i) ?? 0);
      }
      o.visible = false;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3));
    g.setAttribute('data', new THREE.Float32BufferAttribute(data, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const u = list[0].material.uniforms;
    const mesh = new THREE.Mesh(g, stage.material(0, 1, { pattern: u.pattern.value, grain: u.grain.value.toArray(), beam: u.beam.value > 0.5, side: list[0].material.side, baked: true }));
    mesh.userData.noShadow = list[0].userData.noShadow;
    base.add(mesh);
  }
}
