// 6-main.js — BLADE & PETAL: the game loop, input, match flow (menu → intro →
// fight → round end → match end) and the screenshot / self-test hooks. The two
// fighters come from 1-fighter.js, the fighting from 2-combat.js, the temple
// from 3-stage.js, the HUD from 4-hud.js, the AI from 5-ai.js, sound from
// 7-sound.js and the deterministic screenshot scenes from 8-shots.js.

import {
  createRonin, createOniBrute, integrateFighterMotion, separateFighters,
  faceOpponent, drawFighter, FLOOR_Y, FIGHTER_DRAW_SCALE,
} from './1-fighter.js';
import {
  getMove, canStartAttack, startAttack, updateAttack, attackIsActive,
  attackHitbox, hitboxOverlapsDefender, createProjectile, updateProjectile,
  projectileHitsFighter, resolveStrike, resolveProjectileHit,
} from './2-combat.js';
import { createPetalField, updatePetals, drawTempleStage } from './3-stage.js';
import {
  drawHealthBars, drawCentreBanner, drawTitleMenu, drawMatchEndScreen,
  drawSpecialReadiness,
} from './4-hud.js';
import { createAiBrain, decideAiAction } from './5-ai.js';
import { unlockGameAudio, playGameSound } from './7-sound.js';
import { stageShotScene } from './8-shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const testResult = document.getElementById('test-result');

const ROUND_TIME = 60;
const WINS_TO_TAKE_MATCH = 2;

/** The whole match state in one object. */
const game = {
  time: 0,
  phase: 'menu', // menu | intro | fight | roundEnd | matchEnd
  phaseT: 0,
  mode: 'demo', // demo | versus | cpu1 (you are Ronin) | cpu2 (you are Oni)
  round: 1,
  timer: ROUND_TIME,
  fighters: [createRonin(430, 1), createOniBrute(850, -1)],
  brains: [createAiBrain(), createAiBrain()],
  particles: [],
  projectiles: [],
  petals: createPetalField(42, 20261130),
  hitstop: 0,
  shake: 0,
  banner: null,
  roundWinner: null,
  frozen: false,
  keys: {},
  selftest: null,
};

const [ronin, oni] = game.fighters;
ronin.displayHp = 100;
oni.displayHp = 100;

window.__bladePetal = { game };

// ---- input ----

const KEYMAP = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', medium: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'Comma', medium: 'Period', special: 'Slash' },
};

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Slash'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  game.keys[event.code] = true;
  unlockGameAudio();
  handleMenuKey(event.code);
});

window.addEventListener('keyup', (event) => {
  game.keys[event.code] = false;
});

canvas.addEventListener('mousedown', () => {
  unlockGameAudio();
  if (game.phase === 'menu') startMatch('versus');
  else if (game.phase === 'matchEnd') backToMenu();
});

function handleMenuKey(code) {
  if (game.phase === 'menu') {
    if (code === 'Enter') startMatch('versus');
    else if (code === 'Digit1') startMatch('cpu1');
    else if (code === 'Digit2') startMatch('cpu2');
    else if (code === 'KeyD') startMatch('demo');
  } else if (game.phase === 'matchEnd') {
    if (code === 'Enter') backToMenu();
  }
}

// ---- match flow ----

function startMatch(mode) {
  game.mode = mode;
  game.round = 1;
  for (const f of game.fighters) {
    f.wins = 0;
    f.hp = 100;
    f.displayHp = 100;
    f.posture = 0;
    f.specialCooldown = 0;
  }
  resetRoundPositions();
  startIntro();
}

function backToMenu() {
  game.phase = 'menu';
  game.phaseT = 0;
  game.mode = 'demo';
  for (const f of game.fighters) {
    f.wins = 0;
    f.hp = 100;
    f.displayHp = 100;
    f.posture = 0;
  }
  resetRoundPositions();
  setStatus('BLADE & PETAL — title screen. Press Enter to fight.');
}

function resetRoundPositions() {
  ronin.x = 430; ronin.y = FLOOR_Y; ronin.vx = 0; ronin.vy = 0;
  oni.x = 850; oni.y = FLOOR_Y; oni.vx = 0; oni.vy = 0;
  for (const f of game.fighters) {
    f.state = 'idle';
    f.stateT = 0;
    f.attack = null;
    f.blocking = false;
    f.onGround = true;
    f.parryFlash = 0;
    f.hitFlash = 0;
  }
  game.projectiles = [];
  game.particles = [];
  game.timer = ROUND_TIME;
  game.banner = null;
}

function startIntro() {
  game.phase = 'intro';
  game.phaseT = 0;
  game.banner = { text: `ROUND ${game.round}`, sub: 'Ronin vs Oni Brute', t: 0, dur: 1.1, color: '#f4eecf' };
}

function beginFight() {
  game.phase = 'fight';
  game.phaseT = 0;
  game.banner = { text: 'FIGHT!', sub: '', t: 0, dur: 0.6, color: '#ff5c5c' };
  playGameSound('roundStart');
  setStatus(`Round ${game.round}. Ronin versus Oni Brute.`);
}

function endRound(winner, loser, reason) {
  game.phase = 'roundEnd';
  game.phaseT = 0;
  game.roundWinner = winner;
  loser.state = 'ko';
  loser.stateT = 0;
  loser.attack = null;
  winner.state = 'win';
  winner.stateT = 0;
  winner.attack = null;
  game.banner = {
    text: reason === 'time' ? 'TIME UP!' : 'K.O.!',
    sub: `${winner.name} takes round ${game.round}`,
    t: 0, dur: 1.6, color: '#ffd94a',
  };
  game.shake = 12;
  playGameSound('ko');
  setStatus(`${winner.name} wins round ${game.round}.`);
}

function finishRound() {
  const winner = game.roundWinner;
  winner.wins += 1;
  if (winner.wins >= WINS_TO_TAKE_MATCH) {
    game.phase = 'matchEnd';
    game.phaseT = 0;
    game.banner = null;
    setStatus(`${winner.name} wins the match ${game.fighters[0].wins}–${game.fighters[1].wins}.`);
    return;
  }
  game.round += 1;
  resetRoundPositions();
  startIntro();
}

// ---- per-frame fighter control ----

/** Read one fighter's inputs: human keys, or the AI brain, or nothing. */
function readFighterInput(index) {
  const f = game.fighters[index];
  const foe = game.fighters[1 - index];
  const human = (game.mode === 'versus')
    || (game.mode === 'cpu1' && index === 0)
    || (game.mode === 'cpu2' && index === 1);
  if (game.phase === 'menu' || game.phase === 'matchEnd') {
    // Attract mode: the AI fights itself behind the menu.
    return decideAiAction(game.brains[index], f, foe, game, 1 / 60);
  }
  if (!human) return decideAiAction(game.brains[index], f, foe, game, 1 / 60);
  const map = index === 0 ? KEYMAP.p1 : KEYMAP.p2;
  const k = game.keys;
  return {
    move: (k[map.right] ? 1 : 0) - (k[map.left] ? 1 : 0),
    jump: !!k[map.jump],
    block: !!k[map.block],
    attack: k[map.light] ? 'light' : k[map.medium] ? 'medium' : k[map.special] ? 'special' : null,
  };
}

function updateFighter(f, foe, input, dt) {
  f.stateT += dt;
  f.parryFlash = Math.max(0, f.parryFlash - dt);
  f.hitFlash = Math.max(0, f.hitFlash - dt);
  f.specialCooldown = Math.max(0, f.specialCooldown - dt);
  f.displayHp += (f.hp - f.displayHp) * Math.min(1, dt * 6);
  if (Math.abs(f.hp - f.displayHp) < 0.3) f.displayHp = f.hp;

  // Blocking: held, on the ground, not mid-attack. The moment blocking starts
  // is recorded, because a hit inside 0.12s of it is a parry.
  const wasBlocking = f.blocking;
  f.blocking = input.block && f.onGround && f.state !== 'attack'
    && f.state !== 'hit' && f.state !== 'stagger' && f.state !== 'ko';
  if (f.blocking && !wasBlocking) f.blockStartedAt = game.time;
  if (f.blocking && f.state !== 'block') { f.state = 'block'; f.stateT = 0; }
  if (!f.blocking && f.state === 'block') { f.state = 'idle'; f.stateT = 0; }

  // States that play out on their own timer.
  if (f.state === 'hit' && f.stateT > 0.24) { f.state = 'idle'; f.stateT = 0; }
  if (f.state === 'stagger' && f.stateT > (f.staggerTime || 0.7)) {
    f.state = 'idle'; f.stateT = 0;
  }

  // Attacking.
  if (f.state === 'attack' && f.attack) {
    const launched = updateAttack(f, dt, (owner, move) => {
      game.projectiles.push(createProjectile(owner, move));
      playGameSound('swing');
    });
    if (launched) playGameSound('swing');
    if (attackIsActive(f) && !f.attack.hasHit) {
      const box = attackHitbox(f);
      if (hitboxOverlapsDefender(box, foe)) {
        f.attack.hasHit = true;
        const event = resolveStrike(f, foe, game);
        playStrikeSound(event);
      }
    }
    if (f.state === 'attack') {
      // still attacking: no walking this frame
    }
  } else if (f.state === 'idle' || f.state === 'walk' || f.state === 'block' || f.state === 'jump') {
    // Movement and new attacks.
    if (f.blocking) {
      f.vx = 0;
    } else if (input.move !== 0) {
      f.vx = input.move * f.walkSpeed;
      if (f.onGround && f.state !== 'jump') f.state = 'walk';
      f.walkPhase += dt * 11;
    } else {
      f.vx = 0;
      if (f.onGround && f.state === 'walk') f.state = 'idle';
    }
    if (input.jump && f.onGround && f.state !== 'block') {
      f.vy = -f.jumpSpeed;
      f.onGround = false;
      f.state = 'jump';
      playGameSound('jump');
    }
    if (input.attack && canStartAttack(f)) {
      const atk = startAttack(f, input.attack);
      if (atk) playGameSound('swing');
    }
  }
  if (f.onGround && f.state === 'jump') f.state = 'idle';
  integrateFighterMotion(f, dt);
}

function playStrikeSound(event) {
  if (event.type === 'parry') playGameSound('parry');
  else if (event.type === 'guardbreak') playGameSound('guardBreak');
  else if (event.type === 'block') playGameSound('block');
  else if (event.type === 'hit') playGameSound(event.damage >= 14 ? 'heavyHit' : 'hit');
}

// ---- particles ----

function updateParticles(dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') p.vy += 500 * dt;
    if (p.kind === 'ring') p.size += 260 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function drawParticles() {
  for (const p of game.particles) {
    const frac = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.globalAlpha = frac;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * frac + 1, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flash') {
      ctx.globalAlpha = frac * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - frac), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'arc') {
      ctx.globalAlpha = frac;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.2 - frac * 0.4), -1.2, 0.9);
      ctx.stroke();
    } else if (p.kind === 'ring') {
      ctx.globalAlpha = frac;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// ---- projectiles ----

function updateProjectiles(dt) {
  for (const p of game.projectiles) {
    updateProjectile(p, dt);
    const defender = p.owner === ronin ? oni : ronin;
    if (defender.state !== 'ko' && projectileHitsFighter(p, defender)) {
      const event = resolveProjectileHit(p, defender, game);
      playStrikeSound(event);
      p.life = 0;
      if (defender.hp <= 0 && game.phase === 'fight') {
        endRound(p.owner, defender, 'ko');
      }
    }
    if (p.x < 0 || p.x > 1280) p.life = 0;
  }
  game.projectiles = game.projectiles.filter((p) => p.life > 0);
}

function drawProjectiles() {
  for (const p of game.projectiles) {
    if (p.kind === 'crescent') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.vx > 0 ? 0.5 : Math.PI - 0.5);
      ctx.strokeStyle = '#bfe0ff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -1.5, 1.5);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -1.2, 1.2);
      ctx.stroke();
      ctx.restore();
    } else {
      // quake: a rolling shockwave of dust and stone
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath();
      ctx.ellipse(p.x, FLOOR_Y - 12, 34, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6a3a';
      ctx.beginPath();
      ctx.ellipse(p.x, FLOOR_Y - 26, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(p.x - 18, FLOOR_Y - 30, 4, 0, Math.PI * 2);
      ctx.arc(p.x + 14, FLOOR_Y - 36, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- main loop ----

let lastNow = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (game.frozen) dt = 0;
  step(dt);
  render();
}

function step(dt) {
  game.time += dt;
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t >= game.banner.dur) game.banner = null;
  }
  if (game.frozen) return;
  updatePetals(game.petals, dt, game.time);
  updateParticles(dt);
  game.shake = Math.max(0, game.shake - dt * 40);

  if (game.phase === 'menu') {
    // Attract mode behind the title: the AI fights itself.
    stepFight(dt, true);
    return;
  }
  if (game.phase === 'intro') {
    game.phaseT += dt;
    if (game.phaseT > 1.15) beginFight();
    stepIdleFighters(dt);
    return;
  }
  if (game.phase === 'fight') {
    game.phaseT += dt;
    game.timer -= dt;
    if (game.timer <= 0) {
      game.timer = 0;
      const winner = ronin.hp === oni.hp ? null : (ronin.hp > oni.hp ? ronin : oni);
      if (winner) endRound(winner, winner === ronin ? oni : ronin, 'time');
      else { game.round += 1; resetRoundPositions(); startIntro(); }
      return;
    }
    stepFight(dt, false);
    return;
  }
  if (game.phase === 'roundEnd') {
    game.phaseT += dt;
    stepIdleFighters(dt);
    if (game.phaseT > 2.1) finishRound();
    return;
  }
  if (game.phase === 'matchEnd') {
    game.phaseT += dt;
    stepIdleFighters(dt);
  }
}

/** Advance fighters, projectiles and KO checks during a live fight. */
function stepFight(dt, attract) {
  if (game.hitstop > 0) {
    game.hitstop -= dt;
    return;
  }
  const input0 = readFighterInput(0);
  const input1 = readFighterInput(1);
  updateFighter(ronin, oni, input0, dt);
  updateFighter(oni, ronin, input1, dt);
  faceOpponent(ronin, oni);
  faceOpponent(oni, ronin);
  separateFighters(ronin, oni);
  updateProjectiles(dt);
  if (!attract && game.phase === 'fight') {
    if (ronin.hp <= 0) endRound(oni, ronin, 'ko');
    else if (oni.hp <= 0) endRound(ronin, oni, 'ko');
  }
  if (attract) {
    // In attract mode the round never ends: top the fighters back up.
    if (ronin.hp <= 0 || oni.hp <= 0) {
      ronin.hp = 100; oni.hp = 100;
      ronin.displayHp = 100; oni.displayHp = 100;
      resetRoundPositions();
    }
  }
}

/** Idle fighters (intro / round end): they stand, breathe and settle. */
function stepIdleFighters(dt) {
  for (const f of game.fighters) {
    f.stateT += dt;
    f.parryFlash = Math.max(0, f.parryFlash - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    f.displayHp += (f.hp - f.displayHp) * Math.min(1, dt * 6);
    if (f.state === 'ko') continue;
    if (f.state !== 'win') { f.state = 'idle'; f.attack = null; }
    f.vx = 0;
    integrateFighterMotion(f, dt);
  }
  updateProjectiles(dt);
}

function render() {
  ctx.save();
  if (game.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawTempleStage(ctx, game.petals, game.time);
  // soft contact shadows
  for (const f of game.fighters) {
    if (f.state === 'ko') continue;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y + 8, (f.halfWidth + 22) * FIGHTER_DRAW_SCALE, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawProjectiles();
  drawFighter(ctx, ronin, game.time);
  drawFighter(ctx, oni, game.time);
  drawParticles();
  ctx.restore();
  if (game.phase !== 'menu') {
    drawHealthBars(ctx, game);
    drawSpecialReadiness(ctx, game);
  }
  drawCentreBanner(ctx, game.banner, game.time);
  if (game.phase === 'menu') drawTitleMenu(ctx, game, game.time);
  if (game.phase === 'matchEnd') drawMatchEndScreen(ctx, game, game.time);
  if (game.selftest) runSelftestFrame();
}

function setStatus(text) {
  if (statusLine) statusLine.textContent = text;
}

// ---- self-test hook: ?selftest=ko drives Ronin to a real KO ----

function armSelftest() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('selftest') !== 'ko') return;
  game.selftest = { frames: 0, done: false, log: [] };
  startMatch('versus');
}

function runSelftestFrame() {
  const st = game.selftest;
  if (!st || st.done) return;
  st.frames += 1;
  if (game.phase === 'fight') {
    // Drive Ronin toward Oni and swing whenever in range; Oni stands still.
    const dist = Math.abs(oni.x - ronin.x);
    game.keys.KeyD = oni.x > ronin.x;
    game.keys.KeyA = oni.x < ronin.x;
    game.keys.KeyF = dist < 200;
    game.keys.KeyG = dist >= 140 && dist < 260;
    game.keys.KeyH = false;
    game.keys.KeyS = false;
    if (st.frames % 60 === 0) st.log.push(`t=${game.time.toFixed(1)} ronin=${ronin.hp} oni=${oni.hp} phase=${game.phase}`);
  }
  if (game.phase === 'roundEnd' || game.phase === 'matchEnd' || st.frames > 60 * 30) {
    st.done = true;
    const result = {
      selftest: 'ko',
      passed: game.phase === 'roundEnd' || game.phase === 'matchEnd',
      phase: game.phase,
      frames: st.frames,
      roninHp: ronin.hp,
      oniHp: oni.hp,
      roninWins: ronin.wins,
      log: st.log,
    };
    if (testResult) testResult.textContent = JSON.stringify(result);
    document.title = `SELFTEST ${result.passed ? 'PASS' : 'FAIL'}`;
  }
}

// ---- boot ----

window.addEventListener('error', (event) => {
  if (testResult && !testResult.textContent) {
    testResult.textContent = JSON.stringify({ selftest: 'error', message: String(event.message) });
  }
});

(function boot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShotScene(game, shot);
  } else {
    armSelftest();
  }
  setStatus('BLADE & PETAL — Ronin versus Oni Brute under the full moon.');
  requestAnimationFrame(frame);
})();
