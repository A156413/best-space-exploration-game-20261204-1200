// Kestrel's Reach — every pixel the game draws, in one place.
// Canvas 2D only, all art procedural: gradients, arcs and polygons, no images.
// The camera follows the ship; world coordinates are centred on the star.

import { VIEW } from './config.js';
import { planetPosition, stationPosition, rockPosition } from './world.js';
import { formatSol } from './log.js';

const W = VIEW.width;
const H = VIEW.height;
const PANEL = 'rgba(8, 18, 32, 0.85)';
const PANEL_EDGE = '#3a6a8a';
const INK = '#d7e9f5';
const DIM = '#8fb0c4';
const ACCENT = '#7fd4ff';
const AMBER = '#ffc46b';
const GREEN = '#7ddc8a';
const RED = '#ff7a6b';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 9);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 9);
}

/** Shorten a string with an ellipsis so it fits maxWidth at the current font. */
function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text.length;
  while (cut > 1 && ctx.measureText(text.slice(0, cut) + '…').width > maxWidth) cut--;
  return text.slice(0, cut) + '…';
}

/** World -> screen, given the camera centre. */
export function toScreen(cam, x, y) {
  return { x: x - cam.x + W / 2, y: y - cam.y + H / 2 };
}

// ---------------------------------------------------------------- background

function drawBackground(ctx, cam, system, t) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, W, H);

  // Nebulae, parallax 0.25: they barely move, so depth reads.
  for (const n of system.nebulae) {
    const s = toScreen({ x: cam.x * 0.25, y: cam.y * 0.25 }, n.x, n.y);
    if (s.x < -n.radius || s.x > W + n.radius || s.y < -n.radius || s.y > H + n.radius) continue;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, n.radius);
    g.addColorStop(0, n.color + '22');
    g.addColorStop(1, n.color + '00');
    ctx.globalAlpha = n.alpha * 10;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, n.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Stars, three parallax layers.
  for (const s of system.stars) {
    const par = [0.4, 0.65, 0.9][s.layer];
    const p = toScreen({ x: cam.x * par, y: cam.y * par }, s.x, s.y);
    if (p.x < -4 || p.x > W + 4 || p.y < -4 || p.y > H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + s.twinkle);
    ctx.globalAlpha = tw * (0.35 + s.layer * 0.25);
    ctx.fillStyle = s.layer === 2 ? '#cfe8ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- the system

function drawStar(ctx, cam, t) {
  const s = toScreen(cam, 0, 0);
  const pulse = 1 + 0.03 * Math.sin(t * 0.8);
  const glow = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, 150);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 120, 40, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 150, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x - 18, s.y - 18, 4, s.x, s.y, 64 * pulse);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.55, '#ffb347');
  body.addColorStop(1, '#e85d04');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 64 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERHEART', s.x, s.y + 84);
}

function drawPlanet(ctx, cam, planet, t, hovered) {
  const p = planetPosition(planet, t);
  const s = toScreen(cam, p.x, p.y);
  if (s.x < -planet.radius - 80 || s.x > W + planet.radius + 80 || s.y < -planet.radius - 80 || s.y > H + planet.radius + 80) {
    return null;
  }
  // Orbit lane.
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(W / 2 - cam.x, H / 2 - cam.y, planet.orbit, 0, Math.PI * 2);
  ctx.stroke();

  // Body: vertical gradient + seeded surface spots + terminator shadow.
  const g = ctx.createRadialGradient(
    s.x - planet.radius * 0.4, s.y - planet.radius * 0.45, planet.radius * 0.1,
    s.x, s.y, planet.radius,
  );
  g.addColorStop(0, planet.colors[1]);
  g.addColorStop(0.6, planet.colors[0]);
  g.addColorStop(1, planet.colors[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (const spot of planet.spots) {
    const sx = s.x + Math.cos(spot.a) * spot.r * planet.radius;
    const sy = s.y + Math.sin(spot.a) * spot.r * planet.radius;
    ctx.beginPath();
    ctx.arc(sx, sy, spot.s * planet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (planet.kind === 'ice' || planet.kind === 'ocean') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, planet.radius * 1.35, planet.radius * 0.32, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Night side.
  const shade = ctx.createLinearGradient(s.x - planet.radius, s.y, s.x + planet.radius, s.y);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(s.x - planet.radius, s.y - planet.radius, planet.radius * 2, planet.radius * 2);
  ctx.restore();

  // Surveyed planets get a green ring; the hovered one a bright one.
  if (planet.surveyed) {
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, planet.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (hovered) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, planet.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Label.
  ctx.fillStyle = planet.surveyed ? GREEN : INK;
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name.toUpperCase(), s.x, s.y - planet.radius - 16);
  if (planet.scanned && !planet.surveyed) {
    ctx.fillStyle = AMBER;
    ctx.font = '11px "Courier New", monospace';
    ctx.fillText(planet.resourceName + ' · ' + planet.yield + 'u', s.x, s.y + planet.radius + 34);
  }
  return { planet, x: s.x, y: s.y, radius: planet.radius };
}

function drawStation(ctx, cam, station, t) {
  const p = stationPosition(station, t);
  const s = toScreen(cam, p.x, p.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#9fc3d8';
  ctx.lineWidth = 3;
  ctx.strokeRect(-16, -8, 32, 16);
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-16, 0);
  ctx.moveTo(16, 0);
  ctx.lineTo(26, -8);
  ctx.moveTo(16, 0);
  ctx.lineTo(26, 8);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('WAYSTATION', s.x, s.y - 34);
  ctx.fillStyle = DIM;
  ctx.font = '11px "Courier New", monospace';
  ctx.fillText('FUEL · REPAIR · TRADE', s.x, s.y + 36);
  return { x: s.x, y: s.y, radius: station.radius };
}

function drawRocks(ctx, cam, rocks, t) {
  for (const rock of rocks) {
    if (rock.mined) continue;
    const p = rockPosition(rock, t);
    const s = toScreen(cam, p.x, p.y);
    if (s.x < -30 || s.x > W + 30 || s.y < -30 || s.y > H + 30) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rock.rot + rock.spin * t);
    ctx.fillStyle = '#8d7d6b';
    ctx.strokeStyle = '#5d5248';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = rock.radius * (0.75 + 0.25 * Math.sin(i * 2.7 + rock.rot));
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath();
    ctx.arc(rock.radius * 0.25, -rock.radius * 0.2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- the ship

function drawShip(ctx, cam, ship, particles, t) {
  const s = toScreen(cam, ship.x, ship.y);
  // Engine particles trail behind.
  for (const pt of particles) {
    const p = toScreen(cam, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.heading + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(t * 40) * 5;
    const flame = ctx.createLinearGradient(0, 8, 0, 8 + flick + 12);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 8);
    ctx.lineTo(0, 8 + flick + 12);
    ctx.lineTo(5, 8);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey skiff, nose up.
  ctx.fillStyle = '#dfe9f2';
  ctx.strokeStyle = '#7fa8c4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(10, 8);
  ctx.lineTo(5, 12);
  ctx.lineTo(0, 8);
  ctx.lineTo(-5, 12);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Autopilot waypoint marker.
  if (ship.autopilot) {
    const w = toScreen(cam, ship.autopilot.x, ship.autopilot.y);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(w.x, w.y, 12 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = AMBER;
    ctx.font = '11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ship.autopilot.label ?? 'WAYPOINT', w.x, w.y - 20);
  }
  return { x: s.x, y: s.y };
}

function drawScanRing(ctx, cam, target, progress, t) {
  if (!target) return;
  const p = planetPosition(target, t);
  const s = toScreen(cam, p.x, p.y);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, target.radius + 18 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
  ctx.stroke();
  // Progress arc.
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s.x, s.y, target.radius + 26, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  // The percentage sits below the planet, under its resource line, so it never
  // crosses the planet's name or a neighbour's label.
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCANNING ' + Math.floor(progress * 100) + '%', s.x, s.y + target.radius + 54);
}

// ---------------------------------------------------------------- HUD

function drawTopBar(ctx, ship, game) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  roundRect(ctx, 12, 12, 300, 96, 8);
  ctx.fill();
  ctx.stroke();
  bar(ctx, 26, 40, 130, 10, ship.fuel / 100, ship.fuel < 25 ? RED : AMBER, 'FUEL', Math.floor(ship.fuel) + '');
  bar(ctx, 26, 68, 130, 10, ship.hull / 100, ship.hull < 30 ? RED : GREEN, 'HULL', Math.floor(ship.hull) + '');
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CARGO ' + ship.cargoUsed + '/60', 170, 36);
  ctx.fillText('ORE ' + ship.cargo.ore, 170, 54);
  ctx.fillText('ICE ' + ship.cargo.ice, 170, 72);
  ctx.fillText('RELIC ' + ship.cargo.relic, 170, 90);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText('⧫ ' + ship.credits + ' CR', 26, 100);
  ctx.fillStyle = DIM;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText(formatSol(game.time), 170, 100);
}

function drawObjectives(ctx, game) {
  const surveyed = game.system.planets.filter((p) => p.surveyed).length;
  const total = game.system.planets.length;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  roundRect(ctx, 12, H - 64, 330, 52, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CONTRACT: SURVEY THE REACH  ' + surveyed + '/' + total, 24, H - 44);
  ctx.fillStyle = DIM;
  ctx.font = '11px "Courier New", monospace';
  const next = game.system.planets.find((p) => !p.surveyed);
  ctx.fillText(
    next ? 'NEXT: ' + next.name.toUpperCase() + ' — ' + next.blurb : 'ALL SURVEYED — CONTRACT COMPLETE',
    24,
    H - 26,
  );
  // Survey pips.
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = game.system.planets[i].surveyed ? GREEN : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(24 + i * 18, H - 14 + 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMinimap(ctx, game, ship) {
  const mw = 210;
  const mh = 150;
  const x0 = W - mw - 12;
  const y0 = 12;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  roundRect(ctx, x0, y0, mw, mh, 8);
  ctx.fill();
  ctx.stroke();
  const scale = (mw / 2 - 14) / 1000;
  const cx = x0 + mw / 2;
  const cy = y0 + mh / 2;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,212,255,0.25)';
  for (const p of game.system.planets) {
    ctx.beginPath();
    ctx.arc(cx, cy, p.orbit * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of game.system.planets) {
    const pos = planetPosition(p, game.time);
    ctx.fillStyle = p.surveyed ? GREEN : '#d7e9f5';
    ctx.beginPath();
    ctx.arc(cx + pos.x * scale, cy + pos.y * scale, p.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const st = stationPosition(game.system.station, game.time);
  ctx.fillStyle = AMBER;
  ctx.fillRect(cx + st.x * scale - 3, cy + st.y * scale - 3, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = DIM;
  ctx.font = '10px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER REACH — SYSTEM MAP', x0 + 8, y0 + mh - 8);
}

const LOG_ICONS = {
  scan: '◉',
  survey: '★',
  mine: '⛏',
  dock: '⚓',
  event: '✦',
  danger: '⚠',
};

function drawLogPanel(ctx, game) {
  const x0 = W - 322;
  const y0 = 174;
  const w = 310;
  const rows = game.log.entries.slice(0, 8);
  const h = 30 + rows.length * 34 + 8;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  roundRect(ctx, x0, y0, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x0 + 12, y0 + 19);
  ctx.fillStyle = DIM;
  ctx.textAlign = 'right';
  ctx.fillText(game.log.count + ' ENTRIES', x0 + w - 12, y0 + 19);
  rows.forEach((e, i) => {
    const y = y0 + 30 + i * 34;
    const fresh = performance.now() - e.at < 4000;
    ctx.fillStyle = e.kind === 'danger' ? RED : e.kind === 'survey' ? GREEN : e.kind === 'scan' ? ACCENT : INK;
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'left';
    // Leave room for the right-aligned sol stamp so long titles never collide.
    const title = fitText(ctx, (LOG_ICONS[e.kind] ?? '·') + ' ' + e.title, w - 12 - 108);
    ctx.fillText(title, x0 + 12, y + 6);
    ctx.fillStyle = DIM;
    ctx.font = '11px "Courier New", monospace';
    ctx.fillText(fitText(ctx, e.detail, w - 24), x0 + 12, y + 21);
    ctx.textAlign = 'right';
    ctx.fillText(e.sol, x0 + w - 12, y + 6);
    if (fresh) {
      ctx.fillStyle = 'rgba(127, 212, 255, 0.12)';
      ctx.fillRect(x0 + 4, y - 8, w - 8, 32);
    }
  });
  if (rows.length === 0) {
    ctx.fillStyle = DIM;
    ctx.font = '11px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('No discoveries yet. Fly to a planet and scan it.', x0 + 12, y0 + 48);
  }
}

function drawHints(ctx, game) {
  const hints = game.hints;
  if (!hints || hints.length === 0) return;
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px "Courier New", monospace';
  hints.forEach((hint, i) => {
    const y = H - 84 - (hints.length - 1 - i) * 22;
    const w = ctx.measureText(hint.text).width + 24;
    ctx.fillStyle = 'rgba(8, 18, 32, 0.8)';
    roundRect(ctx, W / 2 - w / 2, y - 14, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = hint.urgent ? AMBER : INK;
    ctx.fillText(hint.text, W / 2, y + 1);
  });
}

function drawToasts(ctx, toasts) {
  ctx.textAlign = 'center';
  toasts.forEach((toast, i) => {
    const age = performance.now() - toast.at;
    const alpha = Math.max(0, 1 - age / 2600);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 15px "Courier New", monospace';
    const w = ctx.measureText(toast.text).width + 28;
    const y = 130 + i * 34;
    ctx.fillStyle = 'rgba(8, 18, 32, 0.9)';
    roundRect(ctx, W / 2 - w / 2, y - 16, w, 28, 8);
    ctx.fill();
    ctx.strokeStyle = toast.good === false ? RED : GREEN;
    ctx.stroke();
    ctx.fillStyle = toast.good === false ? RED : INK;
    ctx.fillText(toast.text, W / 2, y + 3);
    ctx.globalAlpha = 1;
  });
}

// ---------------------------------------------------------------- overlays

function overlayDim(ctx) {
  ctx.fillStyle = 'rgba(2, 5, 10, 0.72)';
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, game) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText("KESTREL'S REACH", W / 2, 190);
  ctx.fillStyle = AMBER;
  ctx.font = '18px "Courier New", monospace';
  ctx.fillText('A SURVEY OF THE EMBER REACH', W / 2, 228);
  ctx.fillStyle = INK;
  ctx.font = '15px "Courier New", monospace';
  const lines = [
    'You are the survey skiff Kestrel, alone in a star system nobody has mapped.',
    'Scan all six worlds, mine the belt, and bring the Reach home — before your fuel runs out.',
    '',
    'W A S D / ARROWS — thrust & steer      MOUSE CLICK — autopilot to a point',
    'E — scan a planet in range      SPACE (hold) — mine a rock in range',
    'F — dock, sell cargo & refuel at the Waystation      P — pause      M — mute',
    '',
    'Fuel is the decision. Every burn spends it; the Waystation is the only place to buy more.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, 288 + i * 26);
  });
  ctx.fillStyle = GREEN;
  ctx.font = 'bold 20px "Courier New", monospace';
  const blink = 0.6 + 0.4 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = blink;
  ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', W / 2, 560);
  ctx.globalAlpha = 1;
  ctx.fillStyle = DIM;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText('A completely original game · art, sound and names made for this bounty', W / 2, 600);
}

function drawPaused(ctx) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.fillStyle = DIM;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('Press P to resume · H for help', W / 2, H / 2 + 30);
}

function drawHelp(ctx) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('HOW TO FLY THE KESTREL', W / 2, 150);
  ctx.fillStyle = INK;
  ctx.font = '15px "Courier New", monospace';
  const lines = [
    'THRUST  W / ↑ — burn forward (uses fuel)      STEER  A D / ← →',
    'BRAKE  S / ↓ — retro burn to kill drift',
    'AUTOPILOT — click anywhere on the map; the Kestrel steers itself there',
    'SCAN — get within the ring of a planet and press E (or click the planet)',
    'MINE — drift within reach of a belt rock and hold SPACE',
    'DOCK — fly to the Waystation and press F: sell cargo, refuel, repair',
    'SURVEY — scan all six worlds to complete the contract and win',
    'STRANDED — out of fuel far from the station? A rescue tug costs 200 points',
    '',
    'Press H to close this panel.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, 210 + i * 30);
  });
}

function drawGameOver(ctx, game) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = RED;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('ADRIFT IN THE DARK', W / 2, 240);
  ctx.fillStyle = INK;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText(game.endReason, W / 2, 290);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillText('SCORE ' + game.score + '  ·  SURVEYED ' + game.surveyedCount + '/6  ·  ' + game.log.count + ' DISCOVERIES', W / 2, 340);
  ctx.fillStyle = DIM;
  ctx.font = '15px "Courier New", monospace';
  ctx.fillText('Press R to fly again', W / 2, 400);
}

function drawVictory(ctx, game) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = GREEN;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('THE REACH IS MAPPED', W / 2, 220);
  ctx.fillStyle = INK;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('All six worlds surveyed. The Kestrel brings the Ember Reach home.', W / 2, 270);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 22px "Courier New", monospace';
  ctx.fillText('FINAL SCORE ' + game.score, W / 2, 320);
  ctx.fillStyle = INK;
  ctx.font = '15px "Courier New", monospace';
  ctx.fillText(
    'CREDITS ' + game.ship.credits + '  ·  DISCOVERIES ' + game.log.count + '  ·  TIME ' + formatSol(game.time),
    W / 2,
    360,
  );
  ctx.fillStyle = DIM;
  ctx.fillText('Press R to survey it all again', W / 2, 410);
}

// ---------------------------------------------------------------- main entry

/** Draw one frame. `game` carries system, ship, log, time, phase, hints, toasts. */
export function render(ctx, game) {
  const t = game.time;
  const cam = game.camera;
  drawBackground(ctx, cam, game.system, t);
  drawStar(ctx, cam, t);

  let hovered = null;
  if (game.phase === 'play') {
    const m = game.input.mouse;
    const wx = m.x - W / 2 + cam.x;
    const wy = m.y - H / 2 + cam.y;
    for (const p of game.system.planets) {
      const pos = planetPosition(p, t);
      if (Math.hypot(pos.x - wx, pos.y - wy) < p.radius + 14) hovered = p;
    }
  }
  const planetScreens = game.system.planets.map((p) => drawPlanet(ctx, cam, p, t, hovered === p));
  const stationScreen = drawStation(ctx, cam, game.system.station, t);
  drawRocks(ctx, cam, game.system.rocks, t);
  drawShip(ctx, cam, game.ship, game.particles, t);
  if (game.ship.scanTarget) {
    drawScanRing(ctx, cam, game.ship.scanTarget, game.ship.scanTarget.scanProgress, t);
  }

  if (game.phase === 'play' || game.phase === 'paused' || game.phase === 'help') {
    drawTopBar(ctx, game.ship, game);
    drawObjectives(ctx, game);
    drawMinimap(ctx, game, game.ship);
    drawLogPanel(ctx, game);
    drawHints(ctx, game);
    drawToasts(ctx, game.toasts);
  }

  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'paused') drawPaused(ctx);
  if (game.phase === 'help') drawHelp(ctx);
  if (game.phase === 'over') drawGameOver(ctx, game);
  if (game.phase === 'win') drawVictory(ctx, game);

  return { planetScreens, stationScreen, hovered };
}
