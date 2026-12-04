// Kestrel's Reach — a small seeded random generator (mulberry32).
// One seed drives the whole star system, so a screenshot URL with ?seed=
// reproduces the exact same Reach every time.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a rng. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Float in [min, max) from a rng. */
export function randFloat(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array from a rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Read ?seed= from the page URL; fall back to a fixed seed so the game is deterministic. */
export function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = Number.parseInt(params.get('seed') ?? '', 10);
  return Number.isFinite(raw) ? raw : 20261204;
}
