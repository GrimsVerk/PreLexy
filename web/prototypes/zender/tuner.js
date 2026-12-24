// Hands on the dial: turn it like a knob, point into the band, hold an arrow key or scroll.
import { bandAt } from './geo.js';
import { CATCH } from './radio.js';

export class Tuner {
  constructor(surface, { onTouch, onKey }) {
    this.u = 0; this.v = 0; this.goal = null; this.keys = 0; this.held = 0; this.free = true;
    this.idle = 0; this.moved = 0;
    const local = (e) => { const b = surface.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const angle = (x, y) => Math.atan2(x - this.g.cx, -(y - this.g.cy));
    surface.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, .paper, a')) return;
      onTouch(e);
      if (!this.free) return;
      const [x, y] = local(e), r = Math.hypot(x - this.g.cx, y - this.g.cy);
      this.drag = { id: e.pointerId, knob: r < this.g.r1 || y > this.g.cy, last: angle(x, y), x, y };
      if (!this.drag.knob) this.goal = clamp(bandAt(this.g, x, y));
      surface.setPointerCapture?.(e.pointerId);
      surface.classList.add('turning');
    });
    surface.addEventListener('pointermove', (e) => {
      if (this.drag?.id !== e.pointerId) return;
      const [x, y] = local(e);
      if (this.drag.knob) {
        const a = angle(x, y);
        let d = a - this.drag.last;
        if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        this.drag.last = a;
        this.goal = clamp((this.goal ?? this.u) + d / this.g.half);
      } else this.goal = clamp(bandAt(this.g, x, y));
    });
    const up = (e) => { if (this.drag?.id === e.pointerId) { this.drag = null; surface.classList.remove('turning'); } };
    surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
    surface.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.free) { this.goal = null; this.v = Math.max(-1.6, Math.min(1.6, this.v + Math.sign(e.deltaY || e.deltaX) * Math.min(0.22, Math.abs(e.deltaY || e.deltaX) * 0.003))); }
    }, { passive: false });
    const side = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, a: -1, d: 1 };
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (side[e.key]) {
        e.preventDefault(); onTouch(e);
        if (this.keys !== side[e.key]) { this.keys = side[e.key]; this.held = 0; }
        this.goal = null;
      } else onKey(e);
    });
    addEventListener('keyup', (e) => { if (side[e.key] === this.keys) this.keys = 0; });
    addEventListener('blur', () => { this.keys = 0; this.drag = null; });
  }

  /** Let the set turn its own dial. Resolves on arrival. */
  sweep(u) { this.free = false; this.drag = null; this.keys = 0; this.goal = u; return new Promise((r) => (this.there = r)); }
  release() { this.free = true; this.goal = null; this.v = 0; }

  update(dt, stations) {
    const before = this.u;
    if (this.goal !== null) {
      const top = this.free ? 2.6 : 1.7, want = Math.max(-top, Math.min(top, (this.goal - this.u) * (this.free ? 16 : 7)));
      this.v += (want - this.v) * Math.min(1, dt * 22);
    } else if (this.keys && this.free) {
      this.held += dt;
      this.v += (this.keys * (0.16 + Math.min(0.75, this.held * 1.1)) - this.v) * Math.min(1, dt * 14);
    } else {
      this.v *= Math.exp(-dt * 3.4); // flywheel
      // the set pulls a nearly tuned station in by itself and follows it when it drifts
      const near = this.free && Math.abs(this.v) < 0.35 && stations.find((s) => s.want && s.on > 0.3 && Math.abs(s.u - this.u) < CATCH * 0.8);
      if (near) this.v += ((near.u - this.u) * 6 - this.v) * Math.min(1, dt * 9);
    }
    this.u += this.v * dt;
    if (Math.abs(this.u) > 1) { this.u = Math.sign(this.u); this.v *= -0.25; }
    if (!this.drag && this.free && this.goal !== null && Math.abs(this.goal - this.u) < 0.004) this.goal = null;
    if (this.there && Math.abs(this.goal - this.u) < 0.006) { this.there(); this.there = null; }
    this.moved += Math.abs(this.u - before);
  }
}
const clamp = (u) => Math.max(-1, Math.min(1, u));
