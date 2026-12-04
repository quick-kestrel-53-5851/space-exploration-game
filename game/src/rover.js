// The rover: driving, power, hull, scanning and the sol clock.
// One expedition lasts 6 sols. Survey all six sites and bring the rover home
// to the lander before the window closes.

import { lavaAt, iceAt, beaconNear, siteNear, WORLD_W, WORLD_H } from './moon.js';
import { logAdd } from './log.js';

export const SOL_SECONDS = 75;
export const TOTAL_SOLS = 6;

export function createRover(world) {
  return {
    x: world.lander.x + 70,
    y: world.lander.y + 40,
    angle: -0.6,
    speed: 0,
    power: 100,
    hull: 100,
    samples: 0,
    sol: 1,
    solTime: 0,
    elapsed: 0,
    scanning: null, // { site, progress } while a survey is running
    scanDone: 0,
    target: null, // autopilot waypoint { x, y }
    inStorm: false,
    onLava: false,
    charging: false,
    dead: false,
    deadReason: '',
    won: false,
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function updateRover(rover, world, log, input, dt) {
  if (rover.dead || rover.won) return;

  rover.elapsed += dt;
  rover.solTime += dt;
  if (rover.solTime >= SOL_SECONDS) {
    rover.solTime -= SOL_SECONDS;
    rover.sol += 1;
    if (rover.sol > TOTAL_SOLS) {
      rover.dead = true;
      rover.deadReason = 'The 6-sol window closed with sites still unsurveyed.';
      return;
    }
    logAdd(log, rover.sol, `Sol ${rover.sol} begins — ${TOTAL_SOLS - rover.sol + 1} sols left in the window.`);
  }

  // --- Steering: keyboard, or autopilot toward a clicked waypoint. ---
  let steer = 0;
  let throttle = 0;
  if (input.keys.has('left')) steer -= 1;
  if (input.keys.has('right')) steer += 1;
  if (input.keys.has('up')) throttle += 1;
  if (input.keys.has('down')) throttle -= 0.6;

  if (rover.target && !input.keys.has('up') && !input.keys.has('down')) {
    const dx = rover.target.x - rover.x;
    const dy = rover.target.y - rover.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 24) {
      rover.target = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - rover.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = clamp(diff * 2.2, -1, 1);
      throttle = dist > 120 ? 1 : 0.55;
    }
  }

  const inIce = iceAt(world, rover.x, rover.y);
  const topSpeed = inIce ? 95 : 150;
  const accel = inIce ? 90 : 170;
  rover.angle += steer * 2.6 * dt * (rover.speed >= 0 ? 1 : -1);
  rover.speed += throttle * accel * dt;
  rover.speed *= Math.pow(0.35, dt); // rolling drag
  rover.speed = clamp(rover.speed, -60, topSpeed);
  rover.x += Math.cos(rover.angle) * rover.speed * dt;
  rover.y += Math.sin(rover.angle) * rover.speed * dt;
  rover.x = clamp(rover.x, 30, WORLD_W - 30);
  rover.y = clamp(rover.y, 30, WORLD_H - 30);

  // --- Power: driving drains, beacons and the lander recharge. ---
  const moving = Math.abs(rover.speed) > 8;
  if (moving) rover.power -= 0.55 * dt;
  else rover.power -= 0.12 * dt;
  const beacon = beaconNear(world, rover.x, rover.y);
  const homeDist = Math.hypot(rover.x - world.lander.x, rover.y - world.lander.y);
  rover.charging = false;
  if (beacon || homeDist < 90) {
    rover.power = Math.min(100, rover.power + 26 * dt);
    rover.charging = true;
  }
  if (rover.power <= 0) {
    rover.power = 0;
    rover.dead = true;
    rover.deadReason = 'Power ran out far from any beacon. The rover went dark.';
    return;
  }

  // --- Hull: lava cracks burn through it. ---
  rover.onLava = lavaAt(world, rover.x, rover.y);
  if (rover.onLava) {
    rover.hull -= 13 * dt;
    if (rover.hull <= 0) {
      rover.hull = 0;
      rover.dead = true;
      rover.deadReason = 'The hull gave out crossing a lava crack.';
      return;
    }
  }

  // --- Dust storms: slow the rover and cut visibility. ---
  rover.inStorm = world.storms.some((s) => {
    const sx = s.x + s.vx * rover.elapsed;
    const sy = s.y + s.vy * rover.elapsed;
    return Math.hypot(rover.x - sx, rover.y - sy) < s.r;
  });
  if (rover.inStorm) rover.speed *= Math.pow(0.85, dt * 10);

  // --- Scanning: hold E near an unsurveyed site to survey it. ---
  const near = siteNear(world, rover.x, rover.y);
  if (near && input.keys.has('scan') && !rover.scanning) {
    rover.scanning = { site: near, progress: 0 };
  }
  if (rover.scanning) {
    const s = rover.scanning;
    const stillNear = Math.hypot(rover.x - s.site.x, rover.y - s.site.y) < 130;
    const holding = input.keys.has('scan');
    if (!stillNear || !holding) {
      rover.scanning = null;
    } else {
      s.progress += dt / 1.6;
      rover.power = Math.max(0, rover.power - 2.2 * dt);
      if (s.progress >= 1) {
        s.site.surveyed = true;
        rover.samples += 1;
        rover.scanDone += 1;
        logAdd(log, rover.sol, `Surveyed ${s.site.name} — ${s.site.note}`);
        rover.scanning = null;
      }
    }
  }

  // --- Win: every site surveyed and back at the lander. ---
  if (rover.samples >= world.sites.length && homeDist < 90) {
    rover.won = true;
    logAdd(log, rover.sol, 'All six sites surveyed. Rover home. Expedition complete.');
  }
}
