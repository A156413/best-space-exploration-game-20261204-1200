// Kestrel's Reach — the game itself: state machine, flight, scanning, mining,
// docking, scoring and the staged scenes screenshots are taken from.
// Boots from index.html, runs on requestAnimationFrame, no network anywhere.

import { VIEW, SHIP, ECONOMY, SCORING, KEYS } from './config.js';
import { makeRng, seedFromUrl } from './rng.js';
import { buildSystem, planetPosition, stationPosition, rockPosition, distance } from './world.js';
import { Ship } from './ship.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { DiscoveryLog, formatSol } from './log.js';
import { render, toScreen } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const seed = seedFromUrl();
const rng = makeRng(seed);
const system = buildSystem(seed);
const input = new Input(canvas);
const sounds = new SoundBank();
const log = new DiscoveryLog();

const game = {
  phase: 'title', // title | play | paused | help | over | win
  system,
  ship: null,
  log,
  input,
  sounds,
  time: 0,
  camera: { x: 0, y: 0 },
  particles: [],
  toasts: [],
  hints: [],
  score: 0,
  surveyedCount: 0,
  endReason: '',
  mineCooldown: 0,
  mineAcc: 0, // fractional ore mined this frame, banked until a whole unit lands
  heatWarnedAt: -99,
  startedAt: 0,
};

function newShip() {
  // Start parked beside the Waystation, nose toward Thalassa.
  const st = stationPosition(system.station, 0);
  const ship = new Ship(st.x + 70, st.y + 40);
  ship.heading = Math.atan2(-st.y, -st.x);
  return ship;
}

game.ship = newShip();

function toast(text, good = true) {
  game.toasts.push({ text, at: performance.now(), good });
  if (game.toasts.length > 3) game.toasts.shift();
}

function addScore(n) {
  game.score = Math.max(0, game.score + n);
}

// ---------------------------------------------------------------- interactions

function nearestPlanetInRange(range) {
  let best = null;
  let bestD = Infinity;
  for (const p of system.planets) {
    if (p.surveyed) continue;
    const pos = planetPosition(p, game.time);
    const d = distance(game.ship.x, game.ship.y, pos.x, pos.y) - p.radius;
    if (d < range && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

function nearestRockInRange() {
  let best = null;
  let bestD = Infinity;
  for (const r of system.rocks) {
    if (r.mined || r.ore <= 0) continue;
    const pos = rockPosition(r, game.time);
    const d = distance(game.ship.x, game.ship.y, pos.x, pos.y) - r.radius;
    if (d < SHIP.mineRange && d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

function startScan(planet) {
  if (planet.surveyed || game.ship.scanTarget === planet) return;
  game.ship.scanTarget = planet;
  sounds.scanPing();
}

function completeScan(planet) {
  planet.scanned = true;
  planet.surveyed = true;
  planet.scanProgress = 0;
  game.ship.scanTarget = null;
  // The tracking autopilot that held station on this planet stands down now.
  if (game.ship.autopilot?.planet === planet) game.ship.autopilot = null;
  game.surveyedCount++;
  addScore(SCORING.survey);
  game.ship.credits += ECONOMY.surveyBonus;
  log.add('survey', 'SURVEYED ' + planet.name.toUpperCase(), planet.blurb, formatSol(game.time));
  addScore(SCORING.discovery);
  toast('SURVEY COMPLETE: ' + planet.name.toUpperCase() + '  +' + SCORING.survey + ' PTS  +' + ECONOMY.surveyBonus + ' CR');
  sounds.surveyComplete();
  if (game.surveyedCount >= system.planets.length) {
    game.phase = 'win';
    sounds.surveyComplete();
  }
}

function dockAtStation() {
  const ship = game.ship;
  const earned = ship.sellAll(ECONOMY);
  if (earned > 0) {
    addScore(earned * SCORING.credit);
    toast('CARGO SOLD  +' + earned + ' CR');
  }
  // Refuel as far as credits allow. Fuel is a float, so floor the fill: the
  // price is charged per whole unit and credits stay whole numbers.
  const want = Math.floor(SHIP.fuelCapacity - ship.fuel);
  const afford = Math.min(want, Math.floor(ship.credits / ECONOMY.fuelPrice));
  if (afford > 0) {
    ship.fuel += afford;
    ship.credits -= afford * ECONOMY.fuelPrice;
    toast('REFUELLED +' + afford + '  (−' + afford * ECONOMY.fuelPrice + ' CR)');
  } else if (want > 0) {
    toast('NOT ENOUGH CREDITS FOR FUEL', false);
  }
  // Repair as far as credits allow. Hull damage is fractional (heat drains it
  // continuously), so floor it: credits stay whole numbers.
  const dmg = SHIP.hullMax - ship.hull;
  const fix = Math.min(Math.floor(dmg), Math.floor(ship.credits / ECONOMY.repairPrice));
  if (fix > 0) {
    ship.hull += fix;
    ship.credits -= fix * ECONOMY.repairPrice;
    toast('HULL REPAIRED +' + fix);
  }
  log.add('dock', 'DOCKED: WAYSTATION KESTREL', earned > 0 ? 'Sold cargo for ' + earned + ' CR' : 'Resupplied at the station', formatSol(game.time));
  addScore(SCORING.discovery);
  sounds.dockThunk();
}

function callRescue() {
  const st = stationPosition(system.station, game.time);
  game.ship.x = st.x + 70;
  game.ship.y = st.y + 40;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.fuel = 30;
  game.ship.autopilot = null;
  game.ship.scanTarget = null;
  addScore(-SCORING.rescuePenalty);
  log.add('event', 'RESCUE TUG CALLED', 'Towed back to the Waystation (−' + SCORING.rescuePenalty + ' pts)', formatSol(game.time));
  toast('RESCUE TUG DELIVERED YOU TO THE WAYSTATION', false);
  sounds.alarm();
}

function spawnParticles(x, y, n, color, speed) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = speed * (0.3 + rng() * 0.7);
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.5 + rng() * 0.5,
      maxLife: 1,
      size: 1.5 + rng() * 2.5,
      color,
    });
  }
}

// ---------------------------------------------------------------- update

function updatePlay(dt) {
  const ship = game.ship;

  // Pause / help / mute.
  if (input.tappedAny(KEYS.pause)) {
    game.phase = 'paused';
    sounds.thrust(false);
    return;
  }
  if (input.tappedAny(KEYS.help)) {
    game.phase = 'help';
    return;
  }
  if (input.tappedAny(KEYS.mute)) {
    sounds.muted = !sounds.muted;
    toast(sounds.muted ? 'SOUND MUTED' : 'SOUND ON');
  }

  game.time += dt;

  // Clicks: a planet click sets an approach + auto-scan; anywhere else is a waypoint.
  // The hit area is generous (planet radius + 40): planets drift and the camera
  // chases a fast ship, so a click aimed at a planet should land on it.
  let click;
  while ((click = input.nextClick()) !== null) {
    sounds.ensure();
    const wx = click.x - VIEW.width / 2 + game.camera.x;
    const wy = click.y - VIEW.height / 2 + game.camera.y;
    let hitPlanet = null;
    for (const p of system.planets) {
      const pos = planetPosition(p, game.time);
      if (Math.hypot(pos.x - wx, pos.y - wy) < p.radius + 40) hitPlanet = p;
    }
    if (hitPlanet) {
      const pos = planetPosition(hitPlanet, game.time);
      const d = Math.hypot(ship.x - pos.x, ship.y - pos.y);
      const nx = d > 0 ? (ship.x - pos.x) / d : 1;
      const ny = d > 0 ? (ship.y - pos.y) / d : 0;
      ship.autopilot = {
        x: pos.x + nx * (hitPlanet.radius + 95),
        y: pos.y + ny * (hitPlanet.radius + 95),
        label: hitPlanet.name.toUpperCase(),
        // Track a planet that still needs surveying; a surveyed one is a
        // fixed waypoint, and the ship stops there.
        planet: hitPlanet.surveyed ? null : hitPlanet,
      };
      sounds.click();
    } else {
      ship.autopilot = { x: wx, y: wy, label: 'WAYPOINT' };
      sounds.click();
    }
  }

  // Flight: manual keys cancel the autopilot; otherwise the autopilot flies.
  const manual = {
    thrust: input.held(KEYS.thrust),
    brake: input.held(KEYS.brake),
    left: input.held(KEYS.left),
    right: input.held(KEYS.right),
  };
  if (manual.thrust || manual.brake || manual.left || manual.right) {
    ship.autopilot = null;
    ship.flyManual(manual, dt);
  } else {
    // While a scan runs, hold station on the planet so it cannot drift away.
    if (ship.scanTarget && !ship.autopilot) {
      ship.autopilot = {
        x: ship.x,
        y: ship.y,
        label: ship.scanTarget.name.toUpperCase(),
        planet: ship.scanTarget,
      };
    }
    // A planet target moves along its orbit: re-aim the approach point at its
    // live position every frame, so the autopilot chases the planet, not a
    // stale point the planet has already left behind.
    if (ship.autopilot?.planet) {
      const target = ship.autopilot.planet;
      const pos = planetPosition(target, game.time);
      const d = Math.hypot(ship.x - pos.x, ship.y - pos.y);
      const nx = d > 0 ? (ship.x - pos.x) / d : 1;
      const ny = d > 0 ? (ship.y - pos.y) / d : 0;
      ship.autopilot.x = pos.x + nx * (target.radius + 95);
      ship.autopilot.y = pos.y + ny * (target.radius + 95);
    }
    if (ship.autopilot) ship.flyAutopilot(dt);
  }
  ship.integrate(dt);
  sounds.thrust(ship.thrusting);

  // Exhaust particles while thrusting.
  if (ship.thrusting) {
    const bx = ship.x - Math.cos(ship.heading) * 14;
    const by = ship.y - Math.sin(ship.heading) * 14;
    game.particles.push({
      x: bx + (rng() - 0.5) * 6,
      y: by + (rng() - 0.5) * 6,
      vx: -Math.cos(ship.heading) * 60 + (rng() - 0.5) * 30,
      vy: -Math.sin(ship.heading) * 60 + (rng() - 0.5) * 30,
      life: 0.4,
      maxLife: 0.4,
      size: 2 + rng() * 2,
      color: '#ffb347',
    });
  }

  // Camera follows the ship, fast enough to keep up at full thrust so clicks
  // aimed at a planet land on it.
  game.camera.x += (ship.x - game.camera.x) * Math.min(1, dt * 5);
  game.camera.y += (ship.y - game.camera.y) * Math.min(1, dt * 5);

  // Scanning: E starts it, and drifting into range of an unsurveyed planet
  // starts it too. A scan interrupted by leaving range simply waits: the
  // next time the ship is in range it resumes, so a fast fly-by can never
  // eat the one chance to scan a planet.
  if (input.tappedAny(KEYS.scan)) {
    const near = nearestPlanetInRange(SHIP.scanRange);
    if (near) startScan(near);
  }
  if (!ship.scanTarget) {
    const near = nearestPlanetInRange(SHIP.scanRange);
    if (near) startScan(near);
  }
  if (ship.scanTarget) {
    const target = ship.scanTarget;
    const pos = planetPosition(target, game.time);
    const d = distance(ship.x, ship.y, pos.x, pos.y) - target.radius;
    if (d < SHIP.scanRange) {
      target.scanProgress += dt / 2.5;
      if (target.scanProgress >= 1) completeScan(target);
    } else {
      target.scanProgress = Math.max(0, target.scanProgress - dt / 2);
      if (target.scanProgress === 0) ship.scanTarget = null;
    }
  }

  // Mining: hold SPACE near a rock. Ore trickles in fractions of a unit per
  // frame, so bank the fractions and load whole units as they accumulate.
  game.mineCooldown -= dt;
  if (input.held(KEYS.mine)) {
    const rock = nearestRockInRange();
    if (rock) {
      const pos = rockPosition(rock, game.time);
      game.mineAcc += 7 * dt;
      const whole = Math.floor(game.mineAcc);
      if (whole > 0) {
        const got = ship.load('ore', whole);
        game.mineAcc -= got;
        rock.ore -= got;
        if (rock.ore <= 0) {
          rock.mined = true;
          log.add('mine', 'ROCK DEPLETED', 'A belt rock gives up its last ore', formatSol(game.time));
          addScore(SCORING.discovery);
          toast('BELT ROCK MINED OUT');
        }
      }
      if (game.mineCooldown <= 0) {
        sounds.mineClink();
        game.mineCooldown = 0.35;
        spawnParticles(pos.x, pos.y, 4, '#ffc46b', 50);
      }
    } else {
      game.mineAcc = 0;
    }
  } else {
    game.mineAcc = 0;
  }

  // Rock collisions: fast impacts cost hull.
  if (ship.invulnerable <= 0) {
    for (const rock of system.rocks) {
      if (rock.mined) continue;
      const pos = rockPosition(rock, game.time);
      const d = distance(ship.x, ship.y, pos.x, pos.y);
      if (d < rock.radius + SHIP.radius - 2 && ship.speed > 60) {
        ship.hull -= 8;
        ship.invulnerable = 1.2;
        const nx = (ship.x - pos.x) / d;
        const ny = (ship.y - pos.y) / d;
        ship.vx = nx * 120;
        ship.vy = ny * 120;
        spawnParticles(ship.x, ship.y, 14, '#ff7a6b', 120);
        log.add('danger', 'HULL IMPACT', 'Struck a belt rock at speed (−8 hull)', formatSol(game.time));
        toast('HULL IMPACT — 8 DAMAGE', false);
        sounds.alarm();
        break;
      }
    }
  }

  // The star burns: drift too close and the hull cooks.
  const starD = Math.hypot(ship.x, ship.y);
  if (starD < 150) {
    ship.hull -= 6 * dt;
    if (game.time - game.heatWarnedAt > 6) {
      game.heatWarnedAt = game.time;
      log.add('danger', 'HEAT WARNING', 'Emberheart is cooking the hull — pull away', formatSol(game.time));
      toast('HEAT WARNING — TOO CLOSE TO THE STAR', false);
      sounds.alarm();
    }
  }

  // Docking: F at the Waystation sells, refuels and repairs.
  const stPos = stationPosition(system.station, game.time);
  const nearStation = distance(ship.x, ship.y, stPos.x, stPos.y) < SHIP.dockRange;
  if (nearStation && input.tappedAny(KEYS.interact)) dockAtStation();

  // Stranded: out of fuel, adrift, far from help — offer the rescue tug.
  if (ship.isStranded(stPos)) {
    if (input.tappedAny(KEYS.interact)) callRescue();
  }

  // Particles age and die.
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);

  // Toasts age out.
  game.toasts = game.toasts.filter((t) => performance.now() - t.at < 2800);

  // Context hints, bottom centre.
  const hints = [];
  if (ship.isStranded(stPos)) {
    hints.push({ text: 'ADRIFT — PRESS F TO CALL A RESCUE TUG (−200 PTS)', urgent: true });
  } else {
    if (ship.fuel < 25) hints.push({ text: 'LOW FUEL — FLY TO THE WAYSTATION (AMBER MARKER)', urgent: true });
    const nearPlanet = nearestPlanetInRange(SHIP.scanRange);
    if (nearPlanet && !ship.scanTarget) hints.push({ text: 'PRESS E TO SCAN ' + nearPlanet.name.toUpperCase() });
    const nearRock = nearestRockInRange();
    if (nearRock && ship.cargoFree > 0) hints.push({ text: 'HOLD SPACE TO MINE THIS ROCK' });
    if (nearStation) hints.push({ text: 'PRESS F TO DOCK — SELL · REFUEL · REPAIR' });
    if (ship.autopilot) hints.push({ text: 'AUTOPILOT TO ' + (ship.autopilot.label ?? 'WAYPOINT') + ' — STEER TO TAKE OVER' });
  }
  game.hints = hints.slice(0, 2);

  // Lose conditions.
  if (ship.hull <= 0) {
    game.phase = 'over';
    game.endReason = 'The Kestrel’s hull gave out under the Reach’s hard lessons.';
    sounds.thrust(false);
    sounds.alarm();
  }
}

function updateTitle(dt) {
  game.time += dt * 0.2;
  if (input.tapped('Enter') || input.nextClick() !== null) {
    game.phase = 'play';
    game.startedAt = game.time;
    log.add('event', 'LAUNCH', 'The Kestrel leaves Waystation Kestrel for the open Reach', formatSol(game.time));
    sounds.ensure();
    sounds.discovery();
  }
}

function update(dt) {
  if (game.phase === 'title') updateTitle(dt);
  else if (game.phase === 'play') updatePlay(dt);
  else if (game.phase === 'paused') {
    if (input.tappedAny(KEYS.pause)) game.phase = 'play';
    if (input.tappedAny(KEYS.help)) game.phase = 'help';
  } else if (game.phase === 'help') {
    if (input.tappedAny(KEYS.help) || input.tappedAny(KEYS.pause)) game.phase = 'play';
  } else if (game.phase === 'over' || game.phase === 'win') {
    if (input.tappedAny(KEYS.restart)) restart();
  }
  input.endFrame();
}

function restart() {
  const fresh = buildSystem(seed);
  game.system = fresh;
  game.ship = newShip();
  game.log.entries.length = 0;
  game.time = 0;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  game.particles = [];
  game.toasts = [];
  game.score = 0;
  game.surveyedCount = 0;
  game.endReason = '';
  game.phase = 'title';
}

// ---------------------------------------------------------------- screenshot staging

/** Deterministic staged scenes for screenshots: ?shot=flight|scan|survey. */
function stageShot(name) {
  const ship = game.ship;
  const t0 = 120;
  game.time = t0;
  const cinder = system.planets[0];
  const thalassa = system.planets[1];
  const rustfall = system.planets[2];
  const verdania = system.planets[4];

  const seedLog = () => {
    // Keep the staged log consistent with the staged world: Cinder is scanned,
    // so its resource line shows under the planet on the map.
    cinder.scanned = true;
    log.add('scan', 'SCANNED CINDER', 'Ferric ore veins, 34u — worth a mining run', formatSol(38));
    log.add('mine', 'MINED BELT ROCK', '9u ferric ore loaded into the hold', formatSol(61));
    log.add('dock', 'DOCKED: WAYSTATION KESTREL', 'Sold cargo for 54 CR', formatSol(84));
  };

  if (name === 'flight') {
    game.phase = 'play';
    seedLog();
    const tp = planetPosition(thalassa, t0);
    ship.x = tp.x - 260;
    ship.y = tp.y + 190;
    ship.vx = 150;
    ship.vy = -60;
    ship.heading = Math.atan2(-60, 150);
    ship.thrusting = true;
    ship.fuel = 62;
    ship.load('ore', 18);
    ship.credits = 94;
    const rp = planetPosition(rustfall, t0);
    ship.autopilot = { x: rp.x, y: rp.y, label: 'RUSTFALL' };
    addScore(150);
    game.camera.x = ship.x;
    game.camera.y = ship.y;
  } else if (name === 'scan') {
    game.phase = 'play';
    seedLog();
    const rp = planetPosition(rustfall, t0);
    ship.x = rp.x + rustfall.radius + 110;
    ship.y = rp.y + 30;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = Math.atan2(rp.y - ship.y, rp.x - ship.x);
    ship.fuel = 71;
    ship.load('ore', 11);
    ship.credits = 94;
    rustfall.scanned = true;
    ship.scanTarget = rustfall;
    rustfall.scanProgress = 0.55;
    addScore(150);
    game.camera.x = ship.x;
    game.camera.y = ship.y;
  } else if (name === 'survey') {
    game.phase = 'win';
    seedLog();
    for (const p of system.planets) {
      p.surveyed = true;
      p.scanned = true;
    }
    game.surveyedCount = system.planets.length;
    const vp = planetPosition(verdania, t0);
    ship.x = vp.x + 200;
    ship.y = vp.y - 140;
    ship.heading = Math.atan2(vp.y - ship.y, vp.x - ship.x);
    ship.fuel = 44;
    ship.credits = 812;
    log.add('survey', 'SURVEYED VERDANIA', 'A garden world breathing oxygen — the prize of the Reach', formatSol(118));
    game.score = 1240;
    game.camera.x = ship.x;
    game.camera.y = ship.y;
  }
  // 'start' and anything else: leave the title screen as it is.
}

// ---------------------------------------------------------------- boot

game.camera.x = game.ship.x;
game.camera.y = game.ship.y;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

// A test hook, only with ?debug=1: expose the live game object so an automated
// playtest can read state and drive inputs. It changes nothing about the game.
if (params.get('debug') === '1') window.__kestrel = game;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
