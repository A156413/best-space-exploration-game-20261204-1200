// Kestrel's Reach — the survey skiff: thrust, drift, fuel, hull, cargo and the
// autopilot that flies you to a clicked point on the map.
// Physics are deliberately floaty: thrust is the only force, drag is light,
// so every burn is a decision about where you will end up.

import { SHIP } from './config.js';
import { distance } from './world.js';

export class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.heading = -Math.PI / 2; // nose up
    this.fuel = SHIP.fuelCapacity;
    this.hull = SHIP.hullMax;
    this.cargo = { ore: 0, ice: 0, relic: 0 };
    this.cargoUsed = 0;
    this.credits = 40; // the survey advance, enough for one tank of fuel
    this.thrusting = false;
    this.autopilot = null; // {x, y, label, planet?} or null
    this.scanTarget = null; // planet being scanned, or null
    this.invulnerable = 0; // seconds of post-collision grace
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get cargoFree() {
    return SHIP.cargoCapacity - this.cargoUsed;
  }

  /** Steer toward a point and burn; returns true while the autopilot is working. */
  flyAutopilot(dt) {
    if (!this.autopilot) return false;
    const dx = this.autopilot.x - this.x;
    const dy = this.autopilot.y - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) {
      // Arrived: kill the remaining drift gently.
      this.vx *= 0.9;
      this.vy *= 0.9;
      // A fixed waypoint stands down once we are slow. A planet target keeps
      // moving, so a tracking autopilot stays engaged and holds formation;
      // the scan that ends it clears it (see completeScan in main.js).
      if (this.speed < 12 && !this.autopilot.planet) {
        this.autopilot = null;
        this.thrusting = false;
      } else {
        this.thrusting = false;
      }
      return true;
    }
    const want = Math.atan2(dy, dx);
    let diff = want - this.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
    this.heading += turn;
    // Burn only while roughly facing the target, and ease off as we close in.
    if (Math.abs(diff) < 0.7 && this.fuel > 0) {
      const throttle = d < 160 ? 0.45 : 1;
      this.vx += Math.cos(this.heading) * SHIP.thrust * throttle * dt;
      this.vy += Math.sin(this.heading) * SHIP.thrust * throttle * dt;
      this.fuel = Math.max(0, this.fuel - SHIP.autopilotBurn * throttle * dt);
      this.thrusting = true;
    } else {
      this.thrusting = false;
    }
    return true;
  }

  /** Manual flight: keys is {thrust, brake, left, right}. */
  flyManual(keys, dt) {
    this.thrusting = false;
    if (keys.left) this.heading -= SHIP.turnRate * dt;
    if (keys.right) this.heading += SHIP.turnRate * dt;
    if (keys.thrust && this.fuel > 0) {
      this.vx += Math.cos(this.heading) * SHIP.thrust * dt;
      this.vy += Math.sin(this.heading) * SHIP.thrust * dt;
      this.fuel = Math.max(0, this.fuel - SHIP.fuelBurn * dt);
      this.thrusting = true;
    }
    if (keys.brake) {
      // Retro burn: spend a little fuel to kill velocity fast.
      const sp = this.speed;
      if (sp > 1 && this.fuel > 0) {
        const kill = Math.min(sp, SHIP.thrust * 0.9 * dt);
        this.vx -= (this.vx / sp) * kill;
        this.vy -= (this.vy / sp) * kill;
        this.fuel = Math.max(0, this.fuel - SHIP.fuelBurn * 0.5 * dt);
        this.thrusting = true;
      }
    }
  }

  /** Integrate motion with soft drag; keeps the ship inside the Reach. */
  integrate(dt) {
    const damp = Math.exp(-SHIP.drag * dt);
    this.vx *= damp;
    this.vy *= damp;
    const sp = this.speed;
    if (sp > SHIP.maxSpeed) {
      this.vx = (this.vx / sp) * SHIP.maxSpeed;
      this.vy = (this.vy / sp) * SHIP.maxSpeed;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // The Reach ends at 1300 px from the star: bounce softly, don't trap the ship.
    const d = Math.hypot(this.x, this.y);
    if (d > 1300) {
      const nx = this.x / d;
      const ny = this.y / d;
      this.x = nx * 1300;
      this.y = ny * 1300;
      const into = this.vx * nx + this.vy * ny;
      if (into > 0) {
        this.vx -= into * nx * 1.6;
        this.vy -= into * ny * 1.6;
      }
    }
    if (this.invulnerable > 0) this.invulnerable -= dt;
  }

  /** Add cargo; returns how much actually fit. */
  load(kind, amount) {
    const room = this.cargoFree;
    const take = Math.min(room, Math.floor(amount));
    if (take > 0) {
      this.cargo[kind] += take;
      this.cargoUsed += take;
    }
    return take;
  }

  /** Sell everything at the waystation; returns credits earned. */
  sellAll(prices) {
    const earned =
      this.cargo.ore * prices.orePrice +
      this.cargo.ice * prices.icePrice +
      this.cargo.relic * prices.relicPrice;
    this.cargo = { ore: 0, ice: 0, relic: 0 };
    this.cargoUsed = 0;
    this.credits += earned;
    return earned;
  }

  /** True when the ship is adrift with no fuel and no station in reach. */
  isStranded(stationPos) {
    return (
      this.fuel <= 0 &&
      this.speed < 8 &&
      distance(this.x, this.y, stationPos.x, stationPos.y) > 240
    );
  }
}
