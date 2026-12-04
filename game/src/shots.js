// Deterministic screenshot states for Cinder Survey.
// ?shot=start shows the title vista, ?shot=play a mid-expedition frame,
// ?shot=end the completed expedition. Fixed states, no randomness, so the
// screenshots are byte-stable renders of the game's own code.

import { createRover } from './rover.js';
import { logAdd } from './log.js';

export function applyShot(mode, world, log) {
  const rover = createRover(world);
  if (mode === 'start') {
    return { rover, screen: 'title', time: 1.2 };
  }
  if (mode === 'end') {
    rover.samples = 6;
    rover.scanDone = 6;
    rover.sol = 4;
    rover.solTime = 41;
    rover.elapsed = 3 * 75 + 41;
    rover.power = 72;
    rover.hull = 88;
    rover.x = world.lander.x + 70;
    rover.y = world.lander.y + 40;
    rover.angle = -0.6;
    rover.won = true;
    for (const s of world.sites) s.surveyed = true;
    logAdd(log, 1, 'Surveyed Glass Crater — Impact glass glitters like a frozen sea.');
    logAdd(log, 2, 'Surveyed The Singing Vent — Gas hisses through basalt pipes; the ground hums.');
    logAdd(log, 2, 'Surveyed Old Lander Wreck — A probe from the first expedition, half-buried.');
    logAdd(log, 3, 'Surveyed Ice Cavern — Water ice under a basalt arch, blue as a glacier.');
    logAdd(log, 3, 'Surveyed Obsidian Spire — A black glass needle, forty metres tall.');
    logAdd(log, 4, 'Surveyed Ashfall Basin — Soft grey ash, deep as snow, still warm.');
    logAdd(log, 4, 'All six sites surveyed. Rover home. Expedition complete.');
    return { rover, screen: 'end', time: 1.2 };
  }
  // play: mid-expedition, three sites done, a storm closing in.
  rover.samples = 3;
  rover.scanDone = 3;
  rover.sol = 3;
  rover.solTime = 38;
  rover.elapsed = 2 * 75 + 38;
  rover.power = 64;
  rover.hull = 82;
  const done = world.sites.slice(0, 3);
  for (const s of done) s.surveyed = true;
  // Park the rover between the third site and the fourth, heading for it.
  const next = world.sites[3];
  rover.x = (done[2].x + next.x) / 2;
  rover.y = (done[2].y + next.y) / 2;
  rover.angle = Math.atan2(next.y - rover.y, next.x - rover.x);
  rover.target = { x: next.x, y: next.y };
  logAdd(log, 1, 'Surveyed Glass Crater — Impact glass glitters like a frozen sea.');
  logAdd(log, 2, 'Surveyed The Singing Vent — Gas hisses through basalt pipes; the ground hums.');
  logAdd(log, 2, 'Surveyed Old Lander Wreck — A probe from the first expedition, half-buried.');
  logAdd(log, 3, `En route to ${next.name} — storm on the horizon.`);
  return { rover, screen: 'play', time: 1.2 };
}
