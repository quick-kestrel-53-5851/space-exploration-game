// Cinder Survey — game loop and state machine.
// Title -> play -> end. The loop runs on requestAnimationFrame with a
// clamped delta so a slow frame never jumps the simulation.

import { createWorld } from './moon.js';
import { createRover, updateRover } from './rover.js';
import { createLog, logAdd } from './log.js';
import { createInput, consume, endFrame } from './input.js';
import { prerenderTerrain, drawGame, drawTitle, drawEnd, VIEW_W, VIEW_H } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261204;

let world = createWorld(seed);
let terrain = prerenderTerrain(world);
let log = createLog();
let rover = createRover(world);
let screen = 'title';
let time = 0;

const input = createInput(canvas);

// Camera follows the rover, clamped to the world.
function cameraFor() {
  const cx = Math.max(0, Math.min(world.lander.x * 0 + (2560 - VIEW_W), rover.x - VIEW_W / 2));
  const cy = Math.max(0, Math.min(1900 - VIEW_H, rover.y - VIEW_H / 2));
  return { x: cx, y: cy, w: VIEW_W, h: VIEW_H };
}

function startExpedition() {
  world = createWorld(seed);
  terrain = prerenderTerrain(world);
  log = createLog();
  rover = createRover(world);
  screen = 'play';
  logAdd(log, 1, 'Rover away from the lander. Six sites to survey, six sols to do it.');
}

if (shotMode === 'start' || shotMode === 'play' || shotMode === 'end') {
  const shot = applyShot(shotMode, world, log);
  rover = shot.rover;
  screen = shot.screen;
  time = shot.time;
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000);
  frame.last = now;

  if (screen === 'title') {
    time += dt;
    if (consume(input, 'enter')) startExpedition();
    drawTitle(g, world, time);
  } else if (screen === 'play') {
    time += dt;
    // Clicking the map sets an autopilot waypoint (world coordinates).
    if (consume(input, 'click')) {
      const cam = cameraFor();
      rover.target = { x: input.mouse.x + cam.x, y: input.mouse.y + cam.y };
    }
    updateRover(rover, world, log, input, dt);
    if (rover.won || rover.dead) screen = 'end';
    drawGame(g, world, rover, log, terrain, cameraFor(), time);
  } else {
    if (consume(input, 'restart')) startExpedition();
    // Keep the world visible behind the end screen, so the result reads
    // as the end of an expedition, not a blank page.
    drawGame(g, world, rover, log, terrain, cameraFor(), time);
    drawEnd(g, rover, log, rover.won);
  }

  endFrame(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
