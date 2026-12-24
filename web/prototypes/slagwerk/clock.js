// Time. One clock (the audio clock, or a stand-in when there is no sound) and a transport that
// walks through 16th notes a little ahead of what is heard.
const AHEAD = 0.18;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Clock {
  constructor(sound) {
    this.sound = sound;
    this.live = false;
    this.zero = performance.now();
    this.waiting = [];
    this.held = null;
  }

  /** Inside the first tap. Falls back to a silent clock when the browser gives no audio. */
  async unlock() {
    if (this.live) return;
    const ctx = this.sound.ctx;
    await Promise.race([this.sound.unlock(), wait(700)]);
    const from = ctx.currentTime;
    for (let i = 0; i < 12 && ctx.currentTime === from; i++) await wait(40);
    this.live = ctx.state === 'running' && ctx.currentTime > from;
  }

  now() {
    if (this.live) return this.sound.ctx.currentTime;
    return ((this.held ?? performance.now()) - this.zero) / 1000;
  }

  /** What the player hears at this moment was scheduled a little earlier. */
  heard() {
    const lag = this.live ? this.sound.ctx.outputLatency || this.sound.ctx.baseLatency || 0 : 0;
    return this.now() - Math.min(0.25, lag);
  }

  hold() {
    if (this.live) return this.sound.ctx.suspend().catch(() => {});
    this.held ??= performance.now();
  }

  release() {
    if (this.live) return this.sound.ctx.resume().catch(() => {});
    if (this.held !== null) this.zero += performance.now() - this.held;
    this.held = null;
  }

  until(time) {
    return new Promise((done) => this.waiting.push({ time, done }));
  }

  after(seconds) {
    return this.until(this.heard() + seconds);
  }

  tick() {
    const now = this.heard();
    const due = this.waiting.filter((w) => w.time <= now);
    if (!due.length) return;
    this.waiting = this.waiting.filter((w) => w.time > now);
    for (const w of due) w.done(w.time);
  }
}

export class Transport {
  constructor(clock) {
    this.clock = clock;
    this.bpm = 140;
    this.step = 0;
    this.next = null;
    this.marks = []; // recent and near-future steps: {step, time}
    this.jobs = [];
    this.onstep = () => {};
  }

  get sixteenth() { return 15 / this.bpm; }
  get beat() { return 60 / this.bpm; }
  get bar() { return 240 / this.bpm; }

  start(at = this.clock.now() + 0.05) {
    this.step = 0;
    this.next = at;
    this.marks = this.marks.filter((m) => m.time < at);
  }

  tick() {
    if (this.next === null) return;
    const now = this.clock.now();
    if (this.next < now - 0.25) this.next = now + 0.02; // after a hiccup: go on, don't cram
    while (this.next < now + AHEAD) {
      const { step, next: time } = this;
      const now16 = (j) => (j.step === undefined ? step % j.every === 0 : step >= j.step);
      const ready = this.jobs.filter(now16);
      this.jobs = this.jobs.filter((j) => !now16(j));
      for (const j of ready) {
        j.fn?.(time, step);
        j.done(time);
      }
      this.onstep(step, time);
      this.marks.push({ step, time });
      if (this.marks.length > 200) this.marks.splice(0, 80);
      this.next = time + this.sixteenth;
      this.step++;
    }
  }

  /** Run `fn(time)` just before the next bar is written (so music can change on it); resolves with its time. */
  onBar(fn) { return this.#job({ every: 16 }, fn); }
  onBeat(fn) { return this.#job({ every: 4 }, fn); }
  onStep(step, fn) { return this.#job({ step }, fn); }

  #job(when, fn) {
    return new Promise((done) => this.jobs.push({ ...when, fn, done }));
  }

  /** The step that is sounding at `time`. */
  at(time) {
    for (let i = this.marks.length - 1; i >= 0; i--) if (this.marks[i].time <= time) return this.marks[i];
    return null;
  }

  /** The first beat that can still be scheduled. */
  nextBeat() {
    const soon = this.clock.now() + 0.03;
    const mark = this.marks.find((m) => m.step % 4 === 0 && m.time >= soon);
    if (mark) return mark.time;
    return this.next + ((4 - (this.step % 4)) % 4) * this.sixteenth;
  }

  /** Seconds between `time` and the nearest beat: negative is early. */
  offBeat(time) {
    let best = Infinity;
    const beats = this.marks.filter((m) => m.step % 4 === 0).map((m) => m.time);
    beats.push(this.nextBeat());
    for (const b of beats) if (Math.abs(time - b) < Math.abs(best)) best = time - b;
    return best;
  }
}
