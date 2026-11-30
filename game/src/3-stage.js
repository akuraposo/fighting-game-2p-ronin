// 3-stage.js — the moonlit temple stage: a full moon, a torii gate, stone
// lanterns and falling sakura petals. Muted and dark on purpose, so the two
// bright fighters always read first.

import { FLOOR_Y, mulberry32 } from './1-fighter.js';

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;

/** Create the petal field with a seeded random so every render matches. */
export function createPetalField(count, seed) {
  const random = mulberry32(seed);
  const petals = [];
  for (let i = 0; i < count; i++) {
    petals.push({
      x: random() * STAGE_WIDTH,
      y: random() * STAGE_HEIGHT,
      size: 5 + random() * 6,
      drift: 12 + random() * 26,
      fall: 16 + random() * 30,
      sway: random() * Math.PI * 2,
      swaySpeed: 0.8 + random() * 1.4,
      spin: random() * Math.PI,
      spinSpeed: (random() - 0.5) * 3,
      pink: 0.65 + random() * 0.35,
    });
  }
  return petals;
}

/** Drift the petals down and sideways, wrapping around the screen edges. */
export function updatePetals(petals, dt, time) {
  for (const p of petals) {
    p.y += p.fall * dt;
    p.x += (p.drift + Math.sin(time * p.swaySpeed + p.sway) * 18) * dt;
    p.spin += p.spinSpeed * dt;
    if (p.y > STAGE_HEIGHT + 12) { p.y = -12; p.x = Math.random() * STAGE_WIDTH; }
    if (p.x > STAGE_WIDTH + 12) p.x = -12;
    if (p.x < -12) p.x = STAGE_WIDTH + 12;
  }
}

/** Draw the whole stage behind the fighters: sky, sunset glow, moon, mountains, temple. */
export function drawTempleStage(ctx, petals, time) {
  drawNightSky(ctx, time);
  drawSunsetGlow(ctx);
  drawFullMoon(ctx);
  drawDistantMountains(ctx);
  drawToriiGate(ctx);
  drawStoneLanterns(ctx, time);
  drawTempleFloor(ctx);
  drawFallingPetals(ctx, petals);
}

/** Warm dusk light pooling behind the fighters, plus soft clouds breaking up
 *  the empty upper sky — the stage glows instead of swallowing the fighters. */
function drawSunsetGlow(ctx) {
  const glow = ctx.createRadialGradient(640, 460, 40, 640, 460, 620);
  glow.addColorStop(0, 'rgba(255,158,72,0.5)');
  glow.addColorStop(0.45, 'rgba(214,94,110,0.30)');
  glow.addColorStop(0.8, 'rgba(120,60,140,0.12)');
  glow.addColorStop(1, 'rgba(120,60,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  // soft dusk clouds in the upper third
  ctx.fillStyle = 'rgba(255,170,120,0.10)';
  for (const [cx, cy, rx] of [[300, 150, 190], [700, 108, 230], [1060, 190, 170], [120, 210, 130]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNightSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE_HEIGHT);
  sky.addColorStop(0, '#171233');
  sky.addColorStop(0.55, '#2c2148');
  sky.addColorStop(1, '#4a2a44');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  // stars, twinkling slowly
  ctx.fillStyle = '#ffffff';
  const stars = [
    [90, 60], [210, 110], [330, 48], [470, 90], [590, 40], [700, 130],
    [820, 70], [950, 44], [1080, 100], [1180, 60], [150, 180], [420, 160],
    [760, 190], [1010, 170], [60, 260], [1240, 240],
  ];
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy] = stars[i];
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 1.4 + i * 1.7);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawFullMoon(ctx) {
  // halo, then the disc, then two soft craters
  const glow = ctx.createRadialGradient(1010, 128, 20, 1010, 128, 190);
  glow.addColorStop(0, 'rgba(244,238,214,0.5)');
  glow.addColorStop(1, 'rgba(244,238,214,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(820, -60, 380, 380);
  ctx.fillStyle = '#f4eecf';
  ctx.beginPath();
  ctx.arc(1010, 128, 74, 0, Math.PI * 2);
  ctx.fill();
  // faint, asymmetric craters — never two eyes and a mouth; each its own path
  // so the fill never joins them into a shape
  ctx.fillStyle = 'rgba(226,217,180,0.55)';
  for (const [cx, cy, r] of [[978, 152, 9], [1044, 104, 6], [1036, 158, 4]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDistantMountains(ctx) {
  ctx.fillStyle = '#1a2040';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(180, 330);
  ctx.lineTo(340, 470);
  ctx.lineTo(520, 360);
  ctx.lineTo(700, 470);
  ctx.lineTo(880, 350);
  ctx.lineTo(1060, 470);
  ctx.lineTo(1280, 380);
  ctx.lineTo(1280, 470);
  ctx.closePath();
  ctx.fill();
  // pine silhouettes on the ridge
  ctx.fillStyle = '#121831';
  for (const [px, py, s] of [[120, 452, 1], [640, 448, 1.2], [1180, 440, 0.9], [300, 458, 0.8]]) {
    ctx.beginPath();
    ctx.moveTo(px, py - 46 * s);
    ctx.lineTo(px - 18 * s, py);
    ctx.lineTo(px + 18 * s, py);
    ctx.closePath();
    ctx.fill();
  }
}

function drawToriiGate(ctx) {
  // a dark-red torii gate framing the moon, drawn behind the fighters
  ctx.save();
  ctx.translate(1010, 0);
  ctx.fillStyle = '#8a2f24';
  ctx.fillRect(-150, 300, 300, 18); // top lintel
  ctx.fillRect(-128, 326, 256, 12); // second lintel
  ctx.fillStyle = '#6e231b';
  ctx.fillRect(-96, 344, 16, 256);
  ctx.fillRect(80, 344, 16, 256);
  ctx.fillStyle = '#8a2f24';
  ctx.fillRect(-116, 430, 232, 12); // tie beam
  ctx.restore();
}

function drawStoneLanterns(ctx, time) {
  for (const lx of [96, 1184]) {
    const flicker = 0.75 + Math.sin(time * 6 + lx) * 0.12;
    // glow
    const glow = ctx.createRadialGradient(lx, 470, 4, lx, 470, 70);
    glow.addColorStop(0, `rgba(255,190,90,${0.35 * flicker})`);
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 70, 400, 140, 140);
    // stone body
    ctx.fillStyle = '#3a3a44';
    ctx.fillRect(lx - 8, 520, 16, 80);
    ctx.fillRect(lx - 26, 500, 52, 20);
    ctx.fillRect(lx - 20, 452, 40, 48);
    ctx.fillStyle = `rgba(255,205,110,${flicker})`;
    ctx.fillRect(lx - 12, 464, 24, 24);
    ctx.fillStyle = '#2c2c34';
    ctx.beginPath();
    ctx.moveTo(lx - 30, 452);
    ctx.lineTo(lx, 424);
    ctx.lineTo(lx + 30, 452);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTempleFloor(ctx) {
  // wooden veranda boards with a stone edge
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(0, FLOOR_Y, STAGE_WIDTH, STAGE_HEIGHT - FLOOR_Y);
  ctx.fillStyle = '#5a4028';
  for (let x = 0; x < STAGE_WIDTH; x += 86) {
    ctx.fillRect(x, FLOOR_Y, 80, 10);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < STAGE_WIDTH; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x + 80, FLOOR_Y);
    ctx.lineTo(x + 80, FLOOR_Y + 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b5138';
  ctx.fillRect(0, FLOOR_Y, STAGE_WIDTH, 4);
  // soft contact shadows under the fighters are drawn by the main loop
}

function drawFallingPetals(ctx, petals) {
  for (const p of petals) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = `rgba(255,${Math.round(150 + p.pink * 60)},${Math.round(170 + p.pink * 40)},0.85)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
