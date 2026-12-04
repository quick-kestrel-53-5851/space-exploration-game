// World generation for Cinder Survey: a seeded volcanic ash moon.
// Everything is placed once from the seed: the lander, six named survey sites,
// craters, lava cracks, ice patches, solar beacons and drifting dust storms.

import { makeRng, fbm, distToSegment } from './rng.js';

export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const SEED = 20261204;

export const SITES = [
  { key: 'glass', name: 'Glass Crater', note: 'Impact glass glitters like a frozen sea.' },
  { key: 'vent', name: 'The Singing Vent', note: 'Gas hisses through basalt pipes; the ground hums.' },
  { key: 'wreck', name: 'Old Lander Wreck', note: 'A probe from the first expedition, half-buried.' },
  { key: 'ice', name: 'Ice Cavern', note: 'Water ice under a basalt arch, blue as a glacier.' },
  { key: 'spire', name: 'Obsidian Spire', note: 'A black glass needle, forty metres tall.' },
  { key: 'basin', name: 'Ashfall Basin', note: 'Soft grey ash, deep as snow, still warm.' },
];

export function createWorld(seed = SEED) {
  const rng = makeRng(seed);
  const lander = { x: WORLD_W / 2, y: WORLD_H / 2 };

  // Six sites, spread out: each at least 380 from the others and from the lander.
  const sites = [];
  let guard = 0;
  while (sites.length < SITES.length && guard < 4000) {
    guard++;
    const x = rng.range(180, WORLD_W - 180);
    const y = rng.range(180, WORLD_H - 180);
    if (Math.hypot(x - lander.x, y - lander.y) < 300) continue;
    if (sites.some((s) => Math.hypot(x - s.x, y - s.y) < 380)) continue;
    const def = SITES[sites.length];
    sites.push({ ...def, x, y, r: 46, surveyed: false });
  }

  const craters = [];
  for (let i = 0; i < 26; i++) {
    craters.push({
      x: rng.range(80, WORLD_W - 80),
      y: rng.range(80, WORLD_H - 80),
      r: rng.range(42, 130),
    });
  }

  // Lava cracks: jagged polylines that damage the rover's hull.
  const cracks = [];
  for (let i = 0; i < 14; i++) {
    let x = rng.range(120, WORLD_W - 120);
    let y = rng.range(120, WORLD_H - 120);
    let angle = rng.range(0, Math.PI * 2);
    const pts = [{ x, y }];
    const steps = rng.int(5, 9);
    for (let s = 0; s < steps; s++) {
      angle += rng.range(-0.7, 0.7);
      const len = rng.range(50, 110);
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      pts.push({ x, y });
    }
    cracks.push({ pts });
  }

  const ice = [];
  for (let i = 0; i < 10; i++) {
    ice.push({
      x: rng.range(120, WORLD_W - 120),
      y: rng.range(120, WORLD_H - 120),
      r: rng.range(55, 120),
    });
  }

  // Solar beacons recharge power; kept away from sites and the lander.
  const beacons = [];
  guard = 0;
  while (beacons.length < 5 && guard < 2000) {
    guard++;
    const x = rng.range(160, WORLD_W - 160);
    const y = rng.range(160, WORLD_H - 160);
    if (Math.hypot(x - lander.x, y - lander.y) < 260) continue;
    if (sites.some((s) => Math.hypot(x - s.x, y - s.y) < 220)) continue;
    if (beacons.some((b) => Math.hypot(x - b.x, y - b.y) < 300)) continue;
    beacons.push({ x, y, r: 60 });
  }

  // Dust storms drift slowly across the moon and cut visibility.
  const storms = [];
  for (let i = 0; i < 3; i++) {
    storms.push({
      x: rng.range(300, WORLD_W - 300),
      y: rng.range(300, WORLD_H - 300),
      r: rng.range(180, 260),
      vx: rng.range(-7, 7),
      vy: rng.range(-5, 5),
    });
  }

  return { seed, lander, sites, craters, cracks, ice, beacons, storms };
}

// --- Queries used by the rover and the renderer ---------------------------

export function lavaAt(world, x, y) {
  for (const crack of world.cracks) {
    const pts = crack.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) < 15) return true;
    }
  }
  return false;
}

export function iceAt(world, x, y) {
  return world.ice.some((p) => Math.hypot(x - p.x, y - p.y) < p.r);
}

export function beaconNear(world, x, y) {
  return world.beacons.find((b) => Math.hypot(x - b.x, y - b.y) < b.r) ?? null;
}

export function siteNear(world, x, y, range = 95) {
  return world.sites.find((s) => !s.surveyed && Math.hypot(x - s.x, y - s.y) < range) ?? null;
}

export function ashTone(world, x, y) {
  // -1..1 tonal variation for the terrain painter.
  return fbm(x / 260, y / 260, world.seed, 3);
}
