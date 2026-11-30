// 1-fighter.js — the two fighters of BLADE & PETAL: who they are, how they move,
// and how they are drawn. Ronin (katana, fast, long reach) vs Oni Brute (kanabo,
// slow, heavy, armoured). All art is procedural canvas shapes, original to this game.

export const FLOOR_Y = 600;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;

/** Visual-only draw scale: fighters render ~1.45x bigger on screen. Hitboxes,
 *  ranges and all mechanics still use the logical height / halfWidth. */
export const FIGHTER_DRAW_SCALE = 1.45;

/** Seeded random so screenshot scenes are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function randomSeeded() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shared fighter shape: position, health, posture, animation state. */
export function createFighter(kind, x, facing) {
  const base = {
    kind,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    maxHp: 100,
    posture: 0,
    maxPosture: 100,
    wins: 0,
    state: 'idle', // idle | walk | jump | attack | block | hit | stagger | ko | win
    stateT: 0,
    attack: null, // active move record from 2-combat.js
    attackCooldown: 0,
    specialCooldown: 0,
    blocking: false,
    blockStartedAt: -1,
    parryFlash: 0,
    hitFlash: 0,
    onGround: true,
    walkPhase: 0,
    idleSeed: Math.random() * Math.PI * 2,
  };
  if (kind === 'ronin') {
    return Object.assign(base, {
      name: 'RONIN',
      title: 'Blade of the Moon',
      height: 228,
      halfWidth: 34,
      walkSpeed: 300,
      jumpSpeed: 760,
      colors: {
        robe: '#33418c', robeDark: '#232c5e', sash: '#e8e4d8',
        skin: '#e8b98d', hat: '#d8c98a', hatBand: '#7a2e2e',
        blade: '#e8f0ff', bladeGlow: '#9db8ff', pants: '#1d2440',
      },
    });
  }
  return Object.assign(base, {
    name: 'ONI BRUTE',
    title: 'Kanabo of the Mountain',
    height: 258,
    halfWidth: 48,
    walkSpeed: 210,
    jumpSpeed: 640,
    colors: {
      robe: '#a83226', robeDark: '#6e1f16', sash: '#2b2b33',
      skin: '#c65a3c', hat: '#3a2a1c', hatBand: '#d8a03a',
      blade: '#8a6a3a', bladeGlow: '#ffb347', pants: '#33241e',
    },
  });
}

export function createRonin(x, facing) { return createFighter('ronin', x, facing); }
export function createOniBrute(x, facing) { return createFighter('oni', x, facing); }

/** Move the fighter with simple platform physics (gravity + floor + arena walls). */
export function integrateFighterMotion(f, dt) {
  const GRAVITY = 2200;
  if (!f.onGround) f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; f.onGround = true; }
  if (f.x < ARENA_LEFT + f.halfWidth) f.x = ARENA_LEFT + f.halfWidth;
  if (f.x > ARENA_RIGHT - f.halfWidth) f.x = ARENA_RIGHT - f.halfWidth;
}

/** Keep the two fighters from walking through each other. */
export function separateFighters(a, b) {
  const minGap = a.halfWidth + b.halfWidth - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }
}

/** Face each other: fighters always turn toward their foe. */
export function faceOpponent(f, foe) {
  if (f.state !== 'ko') f.facing = foe.x >= f.x ? 1 : -1;
}

// ---- drawing ----

/** Draw one fighter, pose chosen from its state. All poses are drawn facing right
 *  and mirrored with a scale when the fighter faces left. */
export function drawFighter(ctx, f, time) {
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    drawKnockedOutFighter(ctx, f);
    ctx.restore();
    return;
  }
  ctx.scale(f.facing * FIGHTER_DRAW_SCALE, FIGHTER_DRAW_SCALE);
  const bob = Math.sin(time * 2.2 + f.idleSeed) * 2;
  const flash = f.hitFlash > 0;
  if (f.state === 'attack' && f.attack) drawAttackingFighter(ctx, f, bob, flash);
  else if (f.state === 'block' || f.blocking) drawBlockingFighter(ctx, f, bob, flash);
  else if (f.state === 'stagger') drawStaggeredFighter(ctx, f, bob);
  else if (f.state === 'win') drawVictoriousFighter(ctx, f, time, bob);
  else drawStandingFighter(ctx, f, time, bob, flash);
  if (f.parryFlash > 0) drawParryRing(ctx, f);
  ctx.restore();
}

/** Three vertical gi folds down the robe, so the torso is not a flat box. */
function drawGiFolds(ctx, f, top, lean, flash) {
  ctx.strokeStyle = flash ? '#ffffff' : f.colors.robeDark;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  for (const fx of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.moveTo(fx + lean, top + 58);
    ctx.lineTo(fx + lean * 0.5, -70);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Rim light on the robe's edge, so the silhouette reads against the stage. */
function rimLight(ctx, f, flash) {
  ctx.strokeStyle = flash ? '#ffffff' : (f.kind === 'ronin' ? '#7d9bff' : '#ff9a7a');
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawStandingFighter(ctx, f, time, bob, flash) {
  const c = f.colors;
  const walking = f.state === 'walk';
  const legSwing = walking ? Math.sin(f.walkPhase) * 14 : 0;
  const airLift = f.onGround ? 0 : -14;
  const top = -f.height + bob + airLift;
  // legs with feet
  ctx.fillStyle = flash ? '#ffffff' : c.pants;
  ctx.fillRect(-16, -78, 13, 78);
  ctx.fillRect(4 + legSwing * 0.4, -78, 13, 78);
  ctx.fillStyle = flash ? '#ffffff' : '#141a33';
  ctx.beginPath();
  ctx.ellipse(-9, -3, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(11 + legSwing * 0.4, -3, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // robe torso with rim light and gi folds
  ctx.fillStyle = flash ? '#ffffff' : c.robe;
  ctx.beginPath();
  ctx.moveTo(-26, top + 52);
  ctx.lineTo(26, top + 52);
  ctx.lineTo(20, -72);
  ctx.lineTo(-20, -72);
  ctx.closePath();
  ctx.fill();
  rimLight(ctx, f, flash);
  drawGiFolds(ctx, f, top, 0, flash);
  ctx.fillStyle = flash ? '#ffffff' : c.robeDark;
  ctx.fillRect(-26, top + 52, 52, 10);
  // sash belt
  ctx.fillStyle = flash ? '#ffffff' : c.sash;
  ctx.fillRect(-24, -92, 48, 10);
  // front arm reaching to the weapon's grip; Oni's arm is thick and muscled
  ctx.strokeStyle = flash ? '#ffffff' : c.robeDark;
  ctx.lineWidth = f.kind === 'oni' ? 17 : 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, top + 66);
  ctx.lineTo(f.kind === 'oni' ? 34 : 24, f.kind === 'oni' ? -40 : -62);
  ctx.stroke();
  if (f.kind === 'oni') {
    ctx.fillStyle = flash ? '#ffffff' : c.robeDark;
    ctx.beginPath();
    ctx.arc(24, -52, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  drawWeaponAtRest(ctx, f, top);
  // head
  ctx.fillStyle = flash ? '#ffffff' : c.skin;
  ctx.beginPath();
  ctx.arc(2, top + 26, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.kind === 'ronin') drawStrawHat(ctx, f, top);
  else drawOniHorns(ctx, f, top);
  // headband tails fluttering (ronin) / topknot (oni)
  if (f.kind === 'ronin') {
    ctx.strokeStyle = c.hatBand;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, top + 22);
    ctx.quadraticCurveTo(-30, top + 30 + Math.sin(time * 5) * 4, -38, top + 44);
    ctx.stroke();
  }
}

function drawStrawHat(ctx, f, top) {
  const c = f.colors;
  ctx.fillStyle = c.hat;
  ctx.beginPath();
  ctx.ellipse(2, top + 12, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2, top + 6, 14, 8, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = c.hatBand;
  ctx.fillRect(-12, top + 8, 28, 4);
  // hachimaki headband peeking below the brim
  ctx.fillStyle = c.hatBand;
  ctx.fillRect(-15, top + 17, 32, 4);
  // face: eyes and a set mouth under the brim
  ctx.fillStyle = '#1d2440';
  ctx.beginPath();
  ctx.arc(-3, top + 26, 2.4, 0, Math.PI * 2);
  ctx.arc(9, top + 26, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d2440';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, top + 36);
  ctx.lineTo(8, top + 36);
  ctx.stroke();
}

function drawOniHorns(ctx, f, top) {
  const c = f.colors;
  // big horns curving high over the head
  ctx.fillStyle = '#e8d8b0';
  ctx.beginPath();
  ctx.moveTo(-12, top + 18);
  ctx.quadraticCurveTo(-32, top - 12, -24, top - 32);
  ctx.quadraticCurveTo(-14, top - 14, -6, top + 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, top + 18);
  ctx.quadraticCurveTo(36, top - 12, 28, top - 32);
  ctx.quadraticCurveTo(18, top - 14, 10, top + 12);
  ctx.closePath();
  ctx.fill();
  // glowing amber eyes under a heavy, angry brow
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(-6, top + 26, 3.2, 0, Math.PI * 2);
  ctx.arc(8, top + 26, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1210';
  ctx.beginPath();
  ctx.arc(-6, top + 26, 1.5, 0, Math.PI * 2);
  ctx.arc(8, top + 26, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b1210';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, top + 20);
  ctx.lineTo(0, top + 25);
  ctx.moveTo(14, top + 20);
  ctx.lineTo(4, top + 25);
  ctx.stroke();
  // two fangs
  ctx.fillStyle = '#ffffff';
  for (const fx of [-7, 5]) {
    ctx.beginPath();
    ctx.moveTo(fx - 4, top + 36);
    ctx.lineTo(fx, top + 44);
    ctx.lineTo(fx + 4, top + 36);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWeaponAtRest(ctx, f, top) {
  const c = f.colors;
  ctx.save();
  if (f.kind === 'ronin') {
    // katana drawn and held ready across the front, both hands on the grip
    ctx.translate(24, -64);
    ctx.rotate(-0.62);
    ctx.strokeStyle = 'rgba(157,184,255,0.4)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(104, 0);
    ctx.stroke();
    ctx.strokeStyle = c.blade;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(104, 0);
    ctx.stroke();
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
  } else {
    // kanabo resting on the shoulder: thicker shaft, bigger studded head
    ctx.translate(-14, -66);
    ctx.rotate(0.5);
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(-10, -96, 20, 96);
    ctx.fillStyle = '#8a6a3a';
    ctx.beginPath();
    ctx.arc(0, -96, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    for (const [sx, sy] of [[-12, -104], [10, -100], [0, -112], [-8, -88], [12, -88]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAttackingFighter(ctx, f, bob, flash) {
  const c = f.colors;
  const atk = f.attack;
  const move = atk ? atk.move : null;
  const duration = move ? move.startup + move.active + move.recover : 1;
  const progress = atk ? Math.min(1, atk.t / duration) : 0;
  const lunge = atk ? atk.move.lunge * Math.sin(progress * Math.PI) : 0;
  const top = -f.height + bob;
  // legs in a lunge
  ctx.fillStyle = flash ? '#ffffff' : c.pants;
  ctx.fillRect(-22 - lunge * 0.2, -78, 13, 78);
  ctx.fillRect(10 + lunge * 0.5, -78, 13, 78);
  // torso leaning into the strike
  ctx.fillStyle = flash ? '#ffffff' : c.robe;
  ctx.beginPath();
  ctx.moveTo(-26 + lunge * 0.3, top + 52);
  ctx.lineTo(26 + lunge * 0.3, top + 52);
  ctx.lineTo(22 + lunge * 0.3, -72);
  ctx.lineTo(-18 + lunge * 0.3, -72);
  ctx.closePath();
  ctx.fill();
  rimLight(ctx, f, flash);
  drawGiFolds(ctx, f, top, lunge * 0.3, flash);
  ctx.fillStyle = flash ? '#ffffff' : c.sash;
  ctx.fillRect(-24 + lunge * 0.3, -92, 48, 10);
  // head
  ctx.fillStyle = flash ? '#ffffff' : c.skin;
  ctx.beginPath();
  ctx.arc(6 + lunge * 0.3, top + 26, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.kind === 'ronin') drawStrawHat(ctx, f, top);
  else drawOniHorns(ctx, f, top);
  drawWeaponSwing(ctx, f, top, progress);
}

function drawWeaponSwing(ctx, f, top, progress) {
  const c = f.colors;
  const sweep = -1.2 + progress * 2.4; // weapon sweeps from high to low
  ctx.save();
  ctx.translate(16, top + 62);
  ctx.rotate(sweep);
  if (f.kind === 'ronin') {
    // slash arc trail
    ctx.strokeStyle = 'rgba(157,184,255,0.55)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 120, -0.4, 0.5);
    ctx.stroke();
    ctx.strokeStyle = c.bladeGlow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(118, 0);
    ctx.stroke();
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
  } else {
    // kanabo overhead swing
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(-10, -30, 20, 130);
    ctx.fillStyle = c.blade;
    ctx.beginPath();
    ctx.arc(0, 108, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    for (const [sx, sy] of [[-14, 98], [12, 110], [0, 122], [-10, 118], [14, 96]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBlockingFighter(ctx, f, bob, flash) {
  const c = f.colors;
  const top = -f.height + bob + 6;
  ctx.fillStyle = flash ? '#ffffff' : c.pants;
  ctx.fillRect(-18, -78, 13, 78);
  ctx.fillRect(6, -78, 13, 78);
  ctx.fillStyle = flash ? '#ffffff' : c.robe;
  ctx.beginPath();
  ctx.moveTo(-26, top + 52);
  ctx.lineTo(26, top + 52);
  ctx.lineTo(20, -72);
  ctx.lineTo(-20, -72);
  ctx.closePath();
  ctx.fill();
  rimLight(ctx, f, flash);
  drawGiFolds(ctx, f, top, 0, flash);
  ctx.fillStyle = flash ? '#ffffff' : c.sash;
  ctx.fillRect(-24, -92, 48, 10);
  // guard: weapon held vertical in front of the body
  ctx.save();
  ctx.translate(30, top + 60);
  if (f.kind === 'ronin') {
    ctx.strokeStyle = c.bladeGlow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 46);
    ctx.lineTo(0, -84);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(-10, -90, 20, 130);
    ctx.fillStyle = c.blade;
    ctx.beginPath();
    ctx.arc(0, -90, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    for (const [sx, sy] of [[-10, -98], [10, -84], [0, -104]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = flash ? '#ffffff' : c.skin;
  ctx.beginPath();
  ctx.arc(2, top + 26, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.kind === 'ronin') drawStrawHat(ctx, f, top);
  else drawOniHorns(ctx, f, top);
  // block shield shimmer
  ctx.strokeStyle = 'rgba(157,184,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(34, top + 60, 46, -1.1, 1.1);
  ctx.stroke();
}

function drawStaggeredFighter(ctx, f, bob) {
  const c = f.colors;
  const top = -f.height + bob;
  ctx.save();
  ctx.rotate(-0.16);
  ctx.fillStyle = c.pants;
  ctx.fillRect(-16, -78, 13, 78);
  ctx.fillRect(4, -78, 13, 78);
  ctx.fillStyle = c.robe;
  ctx.beginPath();
  ctx.moveTo(-26, top + 52);
  ctx.lineTo(26, top + 52);
  ctx.lineTo(20, -72);
  ctx.lineTo(-20, -72);
  ctx.closePath();
  ctx.fill();
  rimLight(ctx, f, false);
  drawGiFolds(ctx, f, top, 0, false);
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(2, top + 26, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.kind === 'ronin') drawStrawHat(ctx, f, top);
  else drawOniHorns(ctx, f, top);
  ctx.restore();
  // dizzy stars circling the head
  ctx.fillStyle = '#ffd94a';
  for (let i = 0; i < 3; i++) {
    const a = bob * 0.4 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 30, top + 10 + Math.sin(a) * 10, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVictoriousFighter(ctx, f, time, bob) {
  const c = f.colors;
  const top = -f.height + bob - 4;
  ctx.fillStyle = c.pants;
  ctx.fillRect(-16, -78, 13, 78);
  ctx.fillRect(4, -78, 13, 78);
  ctx.fillStyle = c.robe;
  ctx.beginPath();
  ctx.moveTo(-26, top + 52);
  ctx.lineTo(26, top + 52);
  ctx.lineTo(20, -72);
  ctx.lineTo(-20, -72);
  ctx.closePath();
  ctx.fill();
  rimLight(ctx, f, false);
  drawGiFolds(ctx, f, top, 0, false);
  ctx.fillStyle = c.sash;
  ctx.fillRect(-24, -92, 48, 10);
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(2, top + 26, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.kind === 'ronin') drawStrawHat(ctx, f, top);
  else drawOniHorns(ctx, f, top);
  // weapon raised high
  ctx.save();
  ctx.translate(14, top + 60);
  ctx.rotate(-0.9 + Math.sin(time * 2) * 0.06);
  if (f.kind === 'ronin') {
    ctx.strokeStyle = c.bladeGlow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -120);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(-9, -130, 18, 130);
    ctx.fillStyle = c.blade;
    ctx.beginPath();
    ctx.arc(0, -130, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawKnockedOutFighter(ctx, f) {
  const c = f.colors;
  ctx.save();
  // Lying flat on the floor, knocked backwards with a slight slump, head away
  // from the winner. (Was: a near-90-degree rotation that stood the body
  // upright and buried the head below the floor line.)
  ctx.rotate(f.facing * -0.06);
  ctx.translate(0, -f.height * 0.1);
  ctx.fillStyle = c.pants;
  ctx.fillRect(-40, -14, 80, 26);
  ctx.fillStyle = c.robe;
  ctx.fillRect(-70, -30, 120, 58);
  ctx.fillStyle = c.sash;
  ctx.fillRect(-10, -30, 16, 58);
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(66, -2, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.kind === 'ronin') {
    ctx.fillStyle = c.hat;
    ctx.beginPath();
    ctx.ellipse(66, -14, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e8d8b0';
    ctx.beginPath();
    ctx.moveTo(56, -14);
    ctx.lineTo(48, -34);
    ctx.lineTo(62, -16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawParryRing(ctx, f) {
  const alpha = Math.min(1, f.parryFlash * 4);
  ctx.strokeStyle = `rgba(120,220,255,${alpha})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -f.height / 2, 120 + (1 - alpha) * 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -f.height / 2, 132 + (1 - alpha) * 40, 0, Math.PI * 2);
  ctx.stroke();
}
