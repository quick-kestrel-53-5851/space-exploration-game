// Rendering for Cinder Survey: terrain, rover, HUD, minimap, title and end.
// The terrain is painted once to an offscreen canvas from the seeded world;
// everything else is drawn each frame from live state.

import { WORLD_W, WORLD_H, ashTone } from './moon.js';
import { TOTAL_SOLS, SOL_SECONDS } from './rover.js';
import { logLast } from './log.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

// --- Terrain prerender -----------------------------------------------------

export function prerenderTerrain(world) {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const g = c.getContext('2d');

  // Ash plains with seeded tonal variation, painted in 6px blocks.
  const block = 6;
  for (let y = 0; y < WORLD_H; y += block) {
    for (let x = 0; x < WORLD_W; x += block) {
      const t = ashTone(world, x, y);
      const base = 52 + t * 16;
      g.fillStyle = `rgb(${base + 6 | 0},${base | 0},${base - 6 | 0})`;
      g.fillRect(x, y, block, block);
    }
  }

  // Soft ash drifts: pale, wind-blown streaks.
  g.globalAlpha = 0.10;
  for (let i = 0; i < 90; i++) {
    const x = (i * 271) % WORLD_W;
    const y = (i * 173) % WORLD_H;
    g.fillStyle = '#b8ab98';
    g.beginPath();
    g.ellipse(x, y, 90 + (i % 5) * 40, 14 + (i % 3) * 8, (i % 7) * 0.3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // Ice patches: pale blue discs with a bright rim.
  for (const p of world.ice) {
    g.fillStyle = '#9fc4d8';
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(220,240,255,0.7)';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = 'rgba(230,245,255,0.5)';
    g.beginPath();
    g.arc(p.x - p.r * 0.25, p.y - p.r * 0.3, p.r * 0.35, 0, Math.PI * 2);
    g.fill();
  }

  // Craters: dark bowl, bright sunlit rim on one side.
  for (const cr of world.craters) {
    g.fillStyle = 'rgba(20,16,12,0.55)';
    g.beginPath();
    g.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(190,170,145,0.5)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cr.x, cr.y, cr.r, Math.PI * 0.9, Math.PI * 1.7);
    g.stroke();
  }

  // Lava cracks: black fissure with a glowing orange heart.
  for (const crack of world.cracks) {
    const pts = crack.pts;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,90,20,0.35)';
    g.lineWidth = 12;
    g.beginPath();
    pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.stroke();
    g.strokeStyle = '#1a0d08';
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = '#ff7a26';
    g.lineWidth = 2.5;
    g.stroke();
  }

  return c;
}

// --- Small drawing helpers -------------------------------------------------

function bar(g, x, y, w, h, frac, fill, label, text) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(x, y, w, h);
  g.fillStyle = fill;
  g.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, w, h);
  g.fillStyle = '#fff';
  g.font = 'bold 12px monospace';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(label, x + 8, y + h / 2 + 0.5);
  g.textAlign = 'right';
  g.fillText(text, x + w - 8, y + h / 2 + 0.5);
  g.textAlign = 'left';
}

function drawSiteMarker(g, s, time) {
  const pulse = 1 + 0.12 * Math.sin(time * 3 + s.x);
  const color = s.surveyed ? '#58d68d' : '#ffd24d';
  g.save();
  g.translate(s.x, s.y);
  g.strokeStyle = color;
  g.globalAlpha = 0.55;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
  g.fillStyle = color;
  g.beginPath();
  g.arc(0, 0, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#101010';
  g.font = 'bold 13px monospace';
  g.textAlign = 'center';
  g.fillText(s.surveyed ? '✓' : '◆', 0, 4.5);
  g.fillStyle = '#fff';
  g.font = 'bold 14px monospace';
  g.strokeStyle = 'rgba(0,0,0,0.8)';
  g.lineWidth = 4;
  g.strokeText(s.name, 0, -52);
  g.fillText(s.name, 0, -52);
  g.restore();
}

function drawRover(g, rover, time) {
  g.save();
  g.translate(rover.x, rover.y);
  g.rotate(rover.angle);
  // Headlight cone.
  const grad = g.createLinearGradient(28, 0, 190, 0);
  grad.addColorStop(0, 'rgba(255,240,180,0.20)');
  grad.addColorStop(1, 'rgba(255,240,180,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(26, -8);
  g.lineTo(190, -46);
  g.lineTo(190, 46);
  g.lineTo(26, 8);
  g.closePath();
  g.fill();
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(2, 4, 34, 22, 0, 0, Math.PI * 2);
  g.fill();
  // Wheels.
  g.fillStyle = '#151515';
  for (const wy of [-20, 0, 20]) {
    g.fillRect(-26, wy - 7, 52, 9);
  }
  // Body.
  g.fillStyle = '#c8b06a';
  g.beginPath();
  g.roundRect(-28, -15, 56, 30, 8);
  g.fill();
  g.fillStyle = '#8a7434';
  g.beginPath();
  g.roundRect(-28, -15, 56, 10, 6);
  g.fill();
  // Deck + mast.
  g.fillStyle = '#e8d9a0';
  g.fillRect(-8, -8, 20, 16);
  g.strokeStyle = '#ddd';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(6, -6);
  g.lineTo(14, -30);
  g.stroke();
  g.fillStyle = '#ff5a3c';
  g.beginPath();
  g.arc(14, -32, 5, 0, Math.PI * 2);
  g.fill();
  // Scan ring while surveying.
  if (rover.scanning) {
    const p = rover.scanning.progress;
    g.rotate(-rover.angle);
    g.strokeStyle = '#ffd24d';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 52, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    g.stroke();
    g.rotate(rover.angle);
  }
  g.restore();
}

function drawMinimap(g, world, rover, cam) {
  const mw = 216;
  const mh = 158;
  const x = VIEW_W - mw - 16;
  const y = VIEW_H - mh - 16;
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  g.save();
  g.fillStyle = 'rgba(8,8,10,0.72)';
  g.fillRect(x, y, mw, mh);
  g.strokeStyle = 'rgba(255,255,255,0.4)';
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, mw, mh);
  // Lava cracks.
  g.strokeStyle = '#ff7a26';
  g.lineWidth = 1;
  for (const crack of world.cracks) {
    g.beginPath();
    crack.pts.forEach((p, i) => (i === 0 ? g.moveTo(x + p.x * sx, y + p.y * sy) : g.lineTo(x + p.x * sx, y + p.y * sy)));
    g.stroke();
  }
  // Sites.
  for (const s of world.sites) {
    g.fillStyle = s.surveyed ? '#58d68d' : '#ffd24d';
    g.beginPath();
    g.arc(x + s.x * sx, y + s.y * sy, 4, 0, Math.PI * 2);
    g.fill();
  }
  // Beacons.
  g.fillStyle = '#7fd4ff';
  for (const b of world.beacons) {
    g.fillRect(x + b.x * sx - 2, y + b.y * sy - 2, 4, 4);
  }
  // Lander.
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x + world.lander.x * sx, y + world.lander.y * sy, 4.5, 0, Math.PI * 2);
  g.fill();
  // Viewport.
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.strokeRect(x + cam.x * sx, y + cam.y * sy, cam.w * sx, cam.h * sy);
  // Rover arrow.
  g.save();
  g.translate(x + rover.x * sx, y + rover.y * sy);
  g.rotate(rover.angle);
  g.fillStyle = '#ff5a3c';
  g.beginPath();
  g.moveTo(7, 0);
  g.lineTo(-5, -5);
  g.lineTo(-5, 5);
  g.closePath();
  g.fill();
  g.restore();
  g.restore();
}

// --- Main frame ------------------------------------------------------------

export function drawGame(g, world, rover, log, terrain, cam, time) {
  g.clearRect(0, 0, VIEW_W, VIEW_H);
  g.save();
  g.translate(-cam.x, -cam.y);
  g.drawImage(terrain, 0, 0);

  // Solar beacons.
  for (const b of world.beacons) {
    const glow = 0.5 + 0.3 * Math.sin(time * 2 + b.x);
    g.fillStyle = `rgba(127,212,255,${0.25 * glow})`;
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#7fd4ff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(b.x, b.y, 10, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#bfe9ff';
    g.beginPath();
    g.arc(b.x, b.y, 4, 0, Math.PI * 2);
    g.fill();
  }

  // Lander.
  g.fillStyle = '#dfe6ee';
  g.beginPath();
  g.arc(world.lander.x, world.lander.y, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#5a6b7d';
  g.beginPath();
  g.arc(world.lander.x, world.lander.y, 18, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ff5a3c';
  g.beginPath();
  g.arc(world.lander.x, world.lander.y, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff';
  g.font = 'bold 13px monospace';
  g.textAlign = 'center';
  g.strokeStyle = 'rgba(0,0,0,0.8)';
  g.lineWidth = 4;
  g.strokeText('LANDER — HOME', world.lander.x, world.lander.y - 40);
  g.fillText('LANDER — HOME', world.lander.x, world.lander.y - 40);

  for (const s of world.sites) drawSiteMarker(g, s, time);

  // Waypoint marker.
  if (rover.target) {
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(rover.target.x, rover.target.y, 12, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(rover.target.x - 18, rover.target.y);
    g.lineTo(rover.target.x + 18, rover.target.y);
    g.moveTo(rover.target.x, rover.target.y - 18);
    g.lineTo(rover.target.x, rover.target.y + 18);
    g.stroke();
  }

  drawRover(g, rover, time);

  // Dust storms: drifting translucent clouds over the terrain.
  for (const s of world.storms) {
    const sx = s.x + s.vx * rover.elapsed;
    const sy = s.y + s.vy * rover.elapsed;
    const grad = g.createRadialGradient(sx, sy, 10, sx, sy, s.r);
    grad.addColorStop(0, 'rgba(150,130,105,0.34)');
    grad.addColorStop(1, 'rgba(150,130,105,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(sx, sy, s.r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Storm haze over the whole view when inside one.
  if (rover.inStorm) {
    g.fillStyle = 'rgba(150,130,105,0.16)';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = '#fff';
    g.font = 'bold 15px monospace';
    g.textAlign = 'center';
    g.fillText('— DUST STORM — visibility low, drive slow —', VIEW_W / 2, 92);
    g.textAlign = 'left';
  }

  // --- HUD ---
  g.fillStyle = 'rgba(8,8,10,0.66)';
  g.fillRect(0, 0, VIEW_W, 62);
  g.fillStyle = '#ffd24d';
  g.font = 'bold 20px monospace';
  g.fillText('CINDER SURVEY', 16, 26);
  g.fillStyle = '#bbb';
  g.font = '13px monospace';
  g.fillText('ash moon · 6 sites · 6 sols', 16, 48);

  bar(g, 300, 14, 220, 18, rover.power / 100, rover.power < 25 ? '#ff5a3c' : '#7fd4ff', 'POWER', `${Math.round(rover.power)}%`);
  bar(g, 300, 38, 220, 18, rover.hull / 100, rover.hull < 30 ? '#ff5a3c' : '#58d68d', 'HULL', `${Math.round(rover.hull)}%`);
  bar(g, 540, 14, 180, 18, rover.samples / world.sites.length, '#ffd24d', 'SAMPLES', `${rover.samples}/${world.sites.length}`);
  const solLeft = Math.max(0, SOL_SECONDS - rover.solTime);
  bar(g, 540, 38, 180, 18, solLeft / SOL_SECONDS, '#c9a7ff', `SOL ${Math.min(rover.sol, TOTAL_SOLS)}/${TOTAL_SOLS}`, `${Math.ceil(solLeft)}s`);

  g.fillStyle = '#fff';
  g.font = 'bold 14px monospace';
  g.textAlign = 'right';
  const near = world.sites.find((s) => !s.surveyed && Math.hypot(rover.x - s.x, rover.y - s.y) < 130);
  if (rover.scanning) {
    g.fillText(`SCANNING ${rover.scanning.site.name}… ${Math.round(rover.scanning.progress * 100)}%`, VIEW_W - 16, 26);
  } else if (near) {
    g.fillText(`HOLD E — survey ${near.name}`, VIEW_W - 16, 26);
  } else if (rover.charging) {
    g.fillText('⚡ CHARGING', VIEW_W - 16, 26);
  } else if (rover.onLava) {
    g.fillStyle = '#ff8a5c';
    g.fillText('⚠ LAVA — HULL BURNING', VIEW_W - 16, 26);
  } else {
    g.fillText('WASD drive · click to set waypoint · E scan', VIEW_W - 16, 26);
  }
  g.fillStyle = '#bbb';
  g.font = '13px monospace';
  const left = world.sites.length - rover.samples;
  g.fillText(left === 0 ? 'All sites surveyed — return to the LANDER' : `${left} site${left === 1 ? '' : 's'} left to survey`, VIEW_W - 16, 48);
  g.textAlign = 'left';

  // Discovery log, bottom-left.
  const entries = logLast(log, 4);
  g.font = '13px monospace';
  entries.forEach((e, i) => {
    const y = VIEW_H - 24 - (entries.length - 1 - i) * 20;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    const w = g.measureText(`SOL ${e.sol} — ${e.text}`).width + 16;
    g.fillRect(14, y - 14, w, 19);
    g.fillStyle = '#ffe9a8';
    g.fillText(`SOL ${e.sol} — ${e.text}`, 22, y);
  });

  drawMinimap(g, world, rover, cam);
}

// --- Title vista (cover shot) ------------------------------------------------

export function drawTitle(g, world, time) {
  // Dusk sky over the ash moon, a ringed planet hanging low.
  const sky = g.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#1b1030');
  sky.addColorStop(0.55, '#5b2b4a');
  sky.addColorStop(0.8, '#c65f33');
  sky.addColorStop(1, '#2a1a12');
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars.
  g.fillStyle = '#fff';
  for (let i = 0; i < 130; i++) {
    const x = (i * 977) % VIEW_W;
    const y = (i * 571) % 380;
    g.globalAlpha = 0.35 + ((i * 37) % 60) / 100;
    g.fillRect(x, y, 2, 2);
  }
  g.globalAlpha = 1;

  // Ringed planet.
  const px = 930;
  const py = 210;
  const planet = g.createRadialGradient(px - 40, py - 50, 20, px, py, 150);
  planet.addColorStop(0, '#e8c9a0');
  planet.addColorStop(0.6, '#b07a4e');
  planet.addColorStop(1, '#5e3520');
  g.fillStyle = planet;
  g.beginPath();
  g.arc(px, py, 120, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(232,201,160,0.75)';
  g.lineWidth = 10;
  g.beginPath();
  g.ellipse(px, py, 215, 42, -0.28, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(232,201,160,0.4)';
  g.lineWidth = 5;
  g.beginPath();
  g.ellipse(px, py, 245, 52, -0.28, 0, Math.PI * 2);
  g.stroke();

  // Ridge silhouette with the rover on it.
  g.fillStyle = '#17100b';
  g.beginPath();
  g.moveTo(0, VIEW_H);
  g.lineTo(0, 560);
  const ridge = [560, 520, 545, 500, 530, 505, 540, 515, 560, 590, 620, 600, 640, 610, 660];
  ridge.forEach((y, i) => g.lineTo((i * VIEW_W) / (ridge.length - 1), y));
  g.lineTo(VIEW_W, VIEW_H);
  g.closePath();
  g.fill();
  // Rover silhouette.
  g.save();
  g.translate(300, 512);
  g.fillStyle = '#0a0605';
  g.fillRect(-30, -14, 60, 20);
  g.fillRect(-6, -34, 6, 20);
  g.beginPath();
  g.arc(0, -38, 6, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Title block.
  g.textAlign = 'center';
  g.fillStyle = '#ffd24d';
  g.font = 'bold 74px monospace';
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 8;
  g.strokeText('CINDER SURVEY', VIEW_W / 2, 330);
  g.fillText('CINDER SURVEY', VIEW_W / 2, 330);
  g.fillStyle = '#fff';
  g.font = '22px monospace';
  g.fillText('A rover expedition on the ash moon', VIEW_W / 2, 372);
  g.font = '16px monospace';
  g.fillStyle = '#ffe9a8';
  g.fillText('Survey 6 sites · survive 6 sols · bring the rover home', VIEW_W / 2, 410);
  const blink = 0.55 + 0.45 * Math.sin(time * 3);
  g.globalAlpha = blink;
  g.fillStyle = '#fff';
  g.font = 'bold 20px monospace';
  g.fillText('— PRESS ENTER TO BEGIN —', VIEW_W / 2, 480);
  g.globalAlpha = 1;
  g.font = '14px monospace';
  g.fillStyle = '#ccc';
  g.fillText('WASD / arrows drive · click map to set a waypoint · hold E to scan · beacons recharge power', VIEW_W / 2, 740);
  g.textAlign = 'left';
}

// --- End screen ----------------------------------------------------------------

export function drawEnd(g, rover, log, won) {
  g.fillStyle = 'rgba(5,5,8,0.78)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  g.fillStyle = won ? '#58d68d' : '#ff8a5c';
  g.font = 'bold 56px monospace';
  g.fillText(won ? 'SURVEY COMPLETE' : 'ROVER LOST', VIEW_W / 2, 220);
  g.fillStyle = '#fff';
  g.font = '20px monospace';
  if (won) {
    g.fillText('All six sites surveyed — the rover is home.', VIEW_W / 2, 268);
  } else {
    g.fillText(rover.deadReason, VIEW_W / 2, 268);
  }
  g.font = '16px monospace';
  g.fillStyle = '#ffe9a8';
  g.fillText(
    `Sites ${rover.samples}/6 · Sols used ${Math.min(rover.sol, TOTAL_SOLS)}/6 · Hull ${Math.round(rover.hull)}% · Power ${Math.round(rover.power)}%`,
    VIEW_W / 2, 320,
  );
  // Full discovery log.
  g.font = '14px monospace';
  g.fillStyle = '#ddd';
  const entries = log.entries.slice(-8);
  entries.forEach((e, i) => {
    g.fillText(`SOL ${e.sol} — ${e.text}`, VIEW_W / 2, 380 + i * 24);
  });
  const blink = 0.55 + 0.45 * Math.sin(performance.now() / 300);
  g.globalAlpha = blink;
  g.fillStyle = '#fff';
  g.font = 'bold 18px monospace';
  g.fillText('— PRESS R TO SURVEY AGAIN —', VIEW_W / 2, 640);
  g.globalAlpha = 1;
  g.textAlign = 'left';
}
