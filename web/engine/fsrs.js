// FSRS-6 memory model with its published default weights, for two outcomes: remembered or not.
// Checked against the reference Python package in web/engine/test/fsrs.test.mjs.
const W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835,
  0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];
const DECAY = -W[20];
const FACTOR = 0.9 ** (1 / DECAY) - 1;
export const DAY = 86400000;

const clampD = (d) => Math.min(10, Math.max(1, d));
const clampS = (s) => Math.max(0.001, s);
const firstDifficulty = (grade) => W[4] - Math.exp(W[5] * (grade - 1)) + 1;

/** Chance (0-1) that a word is still remembered `days` after its last review. */
export const recallChance = (stability, days) => (1 + (FACTOR * Math.max(0, days)) / stability) ** DECAY;

/** Days until the chance of remembering drops to `retention`. */
export const intervalDays = (stability, retention = 0.9) =>
  Math.min(3650, Math.max(1, Math.round((stability / FACTOR) * (retention ** (1 / DECAY) - 1))));

/** Memory after a review. `memory` is null for a first review, else {s, d}. */
export function review(memory, correct, days) {
  const grade = correct ? 3 : 1;
  if (!memory) return { s: clampS(W[grade - 1]), d: clampD(firstDifficulty(grade)) };
  const { s, d } = memory;
  let next;
  if (days < 1) {
    let gain = Math.exp(W[17] * (grade - 3 + W[18])) * s ** -W[19];
    if (correct) gain = Math.max(1, gain);
    next = s * gain;
  } else {
    const r = recallChance(s, days);
    next = correct
      ? s * (1 + Math.exp(W[8]) * (11 - d) * s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1))
      : Math.min(
          W[11] * d ** -W[12] * ((s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)),
          s / Math.exp(W[17] * W[18]),
        );
  }
  const moved = d + ((10 - d) * (-W[6] * (grade - 3))) / 9;
  return { s: clampS(next), d: clampD(W[7] * firstDifficulty(4) + (1 - W[7]) * moved) };
}
