// Kestrel's Reach — tuning constants and the Ember Reach star system definition.
// Every number the game balances on lives here, so a balance pass touches one file.

export const VIEW = {
  width: 1280,
  height: 720,
};

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2 of acceleration while a thruster key is held
  maxSpeed: 320, // px/s, soft-capped by drag
  drag: 0.12, // per-second velocity damping, the drift you can feel
  turnRate: 3.4, // rad/s when steering with A/D or the mouse
  fuelCapacity: 100,
  fuelBurn: 2.6, // fuel per second of thrust
  autopilotBurn: 1.8, // fuel per second while the autopilot steers
  hullMax: 100,
  cargoCapacity: 60,
  scanRange: 170, // px: how close you must be to scan a planet
  mineRange: 120, // px: how close you must be to mine an asteroid
  dockRange: 110, // px: how close you must be to dock with the waystation
};

export const ECONOMY = {
  orePrice: 6, // credits per unit of ferric ore
  icePrice: 8, // credits per unit of water ice
  relicPrice: 40, // credits per unit of precursor relic
  fuelPrice: 2, // credits per unit of fuel
  repairPrice: 1, // credits per hull point
  surveyBonus: 120, // credits paid when a planet's survey is logged
};

export const WORLD = {
  starRadius: 64,
  // Orbit radii (px from the star) and sizes for the six survey targets.
  planets: [
    {
      id: 'cinder',
      name: 'Cinder',
      kind: 'scorched',
      orbit: 240,
      radius: 30,
      speed: 0.055,
      angle: 0.6,
      colors: ['#7a2e12', '#c65a1e', '#3d1508'],
      blurb: 'A scorched rock, its canyons veined with ferric ore.',
      resource: 'ore',
      resourceName: 'Ferric Ore',
      yield: 34,
    },
    {
      id: 'thalassa',
      name: 'Thalassa',
      kind: 'ocean',
      orbit: 380,
      radius: 42,
      speed: 0.038,
      angle: 2.4,
      colors: ['#0b3d66', '#1e7fa8', '#0a2a44'],
      blurb: 'A blue ocean world, its poles locked in water ice.',
      resource: 'ice',
      resourceName: 'Water Ice',
      yield: 30,
    },
    {
      id: 'rustfall',
      name: 'Rustfall',
      kind: 'desert',
      orbit: 520,
      radius: 36,
      speed: 0.028,
      angle: 4.1,
      colors: ['#8a4a1d', '#c98a3f', '#5c2c10'],
      blurb: 'Dune seas of rust-red sand hide rare-metal lodes.',
      resource: 'ore',
      resourceName: 'Rare Metals',
      yield: 26,
    },
    {
      id: 'glacies',
      name: 'Glacies',
      kind: 'ice',
      orbit: 660,
      radius: 34,
      speed: 0.021,
      angle: 5.3,
      colors: ['#bfe3f2', '#6fa8c9', '#dceef7'],
      blurb: 'A frozen giant whose rings glitter with helium ice.',
      resource: 'ice',
      resourceName: 'Helium Ice',
      yield: 28,
    },
    {
      id: 'verdania',
      name: 'Verdania',
      kind: 'garden',
      orbit: 800,
      radius: 46,
      speed: 0.016,
      angle: 1.2,
      colors: ['#1d6b34', '#4da85c', '#0e3a1c'],
      blurb: 'A garden world breathing oxygen — the prize of the Reach.',
      resource: 'relic',
      resourceName: 'Biosamples',
      yield: 12,
    },
    {
      id: 'hollow',
      name: 'The Hollow',
      kind: 'derelict',
      orbit: 940,
      radius: 26,
      speed: 0.012,
      angle: 3.5,
      colors: ['#4a4a55', '#8a8a99', '#23232c'],
      blurb: 'A dead precursor station, cold and patient, at the edge.',
      resource: 'relic',
      resourceName: 'Precursor Relic',
      yield: 10,
    },
  ],
  beltInner: 560,
  beltOuter: 640,
  beltRocks: 26,
  stationOrbit: 380, // the waystation shares Thalassa's orbit, trailing behind
  stationAngleOffset: 0.5,
};

export const SCORING = {
  discovery: 25, // points per new discovery-log entry
  survey: 150, // points per completed planet survey
  credit: 1, // points per credit earned
  rescuePenalty: 200,
};

export const KEYS = {
  thrust: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  scan: ['KeyE'],
  mine: ['Space'],
  interact: ['KeyF'],
  refuel: ['KeyR'],
  pause: ['KeyP'],
  mute: ['KeyM'],
  restart: ['KeyR'],
  help: ['KeyH'],
};
