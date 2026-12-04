// Kestrel's Reach — the Ember Reach star system: star, planets, asteroid belt,
// waystation and the live positions of everything that orbits.
// Positions are pure functions of mission time, so the system never drifts
// out of sync with itself.

import { WORLD } from './config.js';
import { makeRng, randFloat } from './rng.js';

export function buildSystem(seed) {
  const rng = makeRng(seed);

  // The background starfield: three parallax layers, fixed in world space.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 150, 70][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: randFloat(rng, -2600, 2600),
        y: randFloat(rng, -2600, 2600),
        layer,
        size: randFloat(rng, 0.6, 1.4 + layer * 0.7),
        twinkle: randFloat(rng, 0, Math.PI * 2),
      });
    }
  }

  // A few coloured nebula blobs for depth, placed far from the lanes.
  const nebulae = [];
  const nebulaColors = ['#3a2a6b', '#1d4a5e', '#6b2a3a', '#2a4a1d'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: randFloat(rng, -2200, 2200),
      y: randFloat(rng, -2200, 2200),
      radius: randFloat(rng, 260, 520),
      color: nebulaColors[i % nebulaColors.length],
      alpha: randFloat(rng, 0.05, 0.11),
    });
  }

  const planets = WORLD.planets.map((def) => ({
    ...def,
    angle: def.angle,
    // Surface detail seeded once per planet: crater / band / storm spots.
    spots: Array.from({ length: 9 }, () => ({
      a: randFloat(rng, 0, Math.PI * 2),
      r: randFloat(rng, 0.15, 0.8),
      s: randFloat(rng, 0.08, 0.22),
    })),
    surveyed: false,
    scanned: false,
    scanProgress: 0,
  }));

  // The asteroid belt: rocks on near-circular orbits between the lanes.
  const rocks = [];
  for (let i = 0; i < WORLD.beltRocks; i++) {
    const angle = randFloat(rng, 0, Math.PI * 2);
    const orbit = randFloat(rng, WORLD.beltInner, WORLD.beltOuter);
    rocks.push({
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      orbit,
      angle,
      speed: randFloat(rng, 0.008, 0.02) * (rng() < 0.5 ? 1 : -1),
      radius: randFloat(rng, 7, 18),
      ore: randFloat(rng, 6, 16),
      spin: randFloat(rng, -0.6, 0.6),
      rot: randFloat(rng, 0, Math.PI * 2),
      mined: false,
    });
  }

  // Waystation Kestrel: the only fuel and repair dock in the Reach.
  const station = {
    name: 'Waystation Kestrel',
    orbit: WORLD.stationOrbit,
    angle: planets[1].angle + WORLD.stationAngleOffset,
    speed: planets[1].speed,
    radius: 22,
  };

  return { stars, nebulae, planets, rocks, station, seed };
}

/** A planet's world position at mission time t (seconds). */
export function planetPosition(planet, t) {
  const a = planet.angle + planet.speed * t;
  return { x: Math.cos(a) * planet.orbit, y: Math.sin(a) * planet.orbit };
}

/** The waystation's world position at mission time t. */
export function stationPosition(station, t) {
  const a = station.angle + station.speed * t;
  return { x: Math.cos(a) * station.orbit, y: Math.sin(a) * station.orbit };
}

/** A belt rock's world position at mission time t. */
export function rockPosition(rock, t) {
  const a = rock.angle + rock.speed * t;
  return { x: Math.cos(a) * rock.orbit, y: Math.sin(a) * rock.orbit };
}

/** Distance between two world points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
