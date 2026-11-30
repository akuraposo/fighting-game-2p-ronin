// 2-combat.js — the fighting itself: every move, its reach and recovery, hit
// detection, blocking, the perfectly-timed parry, posture (guard) break, hitstop
// and hit sparks. Ronin wins by reach and speed; Oni wins by weight and armour.

import { FLOOR_Y } from './1-fighter.js';

/** The move table. Each move has a distinct reach, damage, speed and recovery:
 *  light is short and fast, medium reaches further, special travels the screen
 *  but needs a long cooldown. */
export const MOVES = {
  ronin: {
    light: {
      key: 'light', name: 'Quick Cut', range: 105, damage: 6,
      startup: 0.06, active: 0.09, recover: 0.17, lunge: 26,
      hitstop: 0.06, knockback: 90, heavy: false,
    },
    medium: {
      key: 'medium', name: 'Iaido Slash', range: 158, damage: 11,
      startup: 0.14, active: 0.10, recover: 0.30, lunge: 52,
      hitstop: 0.09, knockback: 170, heavy: false,
    },
    special: {
      key: 'special', name: 'Moon Crescent', range: 430, damage: 14,
      startup: 0.30, active: 0.10, recover: 0.42, lunge: 12,
      hitstop: 0.10, knockback: 200, heavy: true, cooldown: 5,
      projectile: 'crescent',
    },
  },
  oni: {
    light: {
      key: 'light', name: 'Club Jab', range: 96, damage: 7,
      startup: 0.09, active: 0.09, recover: 0.20, lunge: 20,
      hitstop: 0.06, knockback: 110, heavy: false,
    },
    medium: {
      key: 'medium', name: 'Overhead Smash', range: 148, damage: 16,
      startup: 0.22, active: 0.11, recover: 0.42, lunge: 34,
      hitstop: 0.13, knockback: 260, heavy: true, armour: true,
    },
    special: {
      key: 'special', name: 'Quake Slam', range: 400, damage: 15,
      startup: 0.35, active: 0.10, recover: 0.48, lunge: 8,
      hitstop: 0.12, knockback: 240, heavy: true, cooldown: 5.5,
      projectile: 'quake',
    },
  },
};

export function getMove(fighter, key) {
  return MOVES[fighter.kind][key];
}

/** Can this fighter start a move right now? */
export function canStartAttack(fighter) {
  if (fighter.state === 'ko' || fighter.state === 'stagger') return false;
  if (fighter.state === 'attack' || fighter.state === 'hit') return false;
  if (!fighter.onGround) return false;
  return true;
}

/** Begin a move. Returns the move record, or null when the move cannot start
 *  (special on cooldown, or the fighter is busy). */
export function startAttack(fighter, key) {
  if (!canStartAttack(fighter)) return null;
  const move = getMove(fighter, key);
  if (key === 'special' && fighter.specialCooldown > 0) return null;
  if (key === 'special') fighter.specialCooldown = move.cooldown;
  fighter.state = 'attack';
  fighter.stateT = 0;
  fighter.attack = { move, t: 0, hasHit: false, launchedProjectile: false };
  fighter.vx = 0;
  return fighter.attack;
}

/** Advance an active attack: lunge forward during startup, launch the special's
 *  projectile at the active frame. Returns 'projectile' when one is launched. */
export function updateAttack(fighter, dt, spawnProjectile) {
  const atk = fighter.attack;
  if (!atk) return null;
  atk.t += dt;
  const move = atk.move;
  const duration = move.startup + move.active + move.recover;
  if (atk.t < move.startup) {
    fighter.vx = fighter.facing * move.lunge * 3.2;
  } else {
    fighter.vx = 0;
  }
  if (move.projectile && !atk.launchedProjectile && atk.t >= move.startup) {
    atk.launchedProjectile = true;
    spawnProjectile(fighter, move);
    return 'projectile';
  }
  if (atk.t >= duration) {
    fighter.attack = null;
    fighter.state = 'idle';
    fighter.stateT = 0;
  }
  return null;
}

/** Is the move in its active (hitting) window right now? */
export function attackIsActive(fighter) {
  const atk = fighter.attack;
  if (!atk) return false;
  return atk.t >= atk.move.startup && atk.t < atk.move.startup + atk.move.active;
}

/** The hitbox of the active strike: a reach in front of the attacker. */
export function attackHitbox(fighter) {
  const atk = fighter.attack;
  const move = atk.move;
  const front = fighter.x + fighter.facing * fighter.halfWidth;
  return {
    x1: fighter.facing > 0 ? front : front - move.range,
    x2: fighter.facing > 0 ? front + move.range : front,
    top: fighter.y - fighter.height,
    bottom: fighter.y,
  };
}

/** Does the strike's hitbox overlap the defender's body? */
export function hitboxOverlapsDefender(box, defender) {
  const dLeft = defender.x - defender.halfWidth;
  const dRight = defender.x + defender.halfWidth;
  const dTop = defender.y - defender.height;
  const dBottom = defender.y;
  return box.x1 < dRight && box.x2 > dLeft && box.top < dBottom && box.bottom > dTop;
}

// ---- sparks and projectiles ----

/** Spawn a hit spark: a star burst plus a slash arc, at the point of impact. */
export function spawnHitSpark(particles, x, y, heavy) {
  const count = heavy ? 16 : 10;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = heavy ? 260 + Math.random() * 220 : 170 + Math.random() * 160;
    particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.28 + Math.random() * 0.14, maxLife: 0.42,
      size: heavy ? 5 : 3.5, color: heavy ? '#ffd94a' : '#fff3b0',
    });
  }
  particles.push({
    kind: 'flash', x, y, vx: 0, vy: 0,
    life: 0.14, maxLife: 0.14, size: heavy ? 64 : 42, color: '#ffffff',
  });
  particles.push({
    kind: 'arc', x, y, vx: 0, vy: 0,
    life: 0.22, maxLife: 0.22, size: heavy ? 90 : 66, color: '#9db8ff',
  });
}

/** Spawn a block spark: small blue chips, no damage flash. */
export function spawnBlockSpark(particles, x, y) {
  for (let i = 0; i < 7; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
    const speed = 120 + Math.random() * 140;
    particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.2, maxLife: 0.2, size: 3, color: '#7ac8ff',
    });
  }
}

/** Spawn a parry burst: a bright cyan ring that reads at a glance. */
export function spawnParryBurst(particles, x, y) {
  particles.push({
    kind: 'ring', x, y, vx: 0, vy: 0,
    life: 0.4, maxLife: 0.4, size: 26, color: '#78dcff',
  });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(angle) * 320, vy: Math.sin(angle) * 320,
      life: 0.3, maxLife: 0.3, size: 4, color: '#bfefff',
    });
  }
}

/** A travelling special: Ronin's crescent wave (flies at chest height) or Oni's
 *  quake (rolls along the ground). */
export function createProjectile(owner, move) {
  const y = move.projectile === 'quake' ? FLOOR_Y - 26 : owner.y - owner.height * 0.55;
  return {
    kind: move.projectile,
    owner,
    x: owner.x + owner.facing * (owner.halfWidth + 20),
    y,
    vx: owner.facing * (move.projectile === 'quake' ? 380 : 540),
    damage: move.damage,
    range: 0,
    life: 1.6,
    radius: move.projectile === 'quake' ? 30 : 34,
  };
}

export function updateProjectile(p, dt) {
  p.x += p.vx * dt;
  p.life -= dt;
}

export function projectileHitsFighter(p, defender) {
  const dx = Math.abs(p.x - defender.x);
  const dy = Math.abs(p.y - (defender.y - defender.height / 2));
  return dx < p.radius + defender.halfWidth && dy < p.radius + defender.height / 2;
}

// ---- resolving a hit ----

/** Apply one landed strike. Handles parry (block timed within 0.12s of the hit),
 *  plain block (chip damage + posture), and clean hits (damage + hitstop +
 *  knockback + sparks). Returns an event object describing what happened. */
export function resolveStrike(attacker, defender, game) {
  const move = attacker.attack.move;
  const now = game.time;
  const blocked = defender.blocking && defender.state !== 'stagger' && defender.state !== 'ko';
  const parryWindow = 0.12;
  const justBlocked = blocked && now - defender.blockStartedAt <= parryWindow;

  const impactX = defender.x - defender.facing * defender.halfWidth * 0.4;
  const impactY = defender.y - defender.height * 0.55;

  if (justBlocked) {
    // Perfect parry: no damage, the attacker is left open, the defender shines.
    defender.parryFlash = 0.5;
    defender.posture = Math.max(0, defender.posture - 25);
    attacker.state = 'stagger';
    attacker.stateT = 0;
    attacker.attack = null;
    attacker.staggerTime = 0.75;
    spawnParryBurst(game.particles, impactX, impactY);
    game.banner = { text: 'PARRY!', sub: `${defender.name} turns the blade`, t: 0, dur: 0.9, color: '#78dcff' };
    game.hitstop = 0.14;
    return { type: 'parry', damage: 0 };
  }

  if (blocked) {
    // Blocked: a chip of damage and posture strain; a full posture meter breaks the guard.
    defender.hp = Math.max(1, defender.hp - 1);
    defender.posture += move.heavy ? 16 : 11;
    spawnBlockSpark(game.particles, impactX, impactY);
    game.hitstop = 0.04;
    if (defender.posture >= defender.maxPosture) {
      defender.posture = 0;
      defender.state = 'stagger';
      defender.stateT = 0;
      defender.staggerTime = 1.0;
      defender.blocking = false;
      game.banner = { text: 'GUARD BREAK!', sub: `${defender.name} is wide open`, t: 0, dur: 0.9, color: '#ffb347' };
      return { type: 'guardbreak', damage: 1 };
    }
    return { type: 'block', damage: 1 };
  }

  // Clean hit. Oni's armour soaks the first light hit while he is mid-swing.
  let damage = move.damage;
  if (defender.kind === 'oni' && defender.state === 'attack' && defender.attack
    && defender.attack.move.armour && !move.heavy) {
    damage = Math.max(1, Math.round(damage * 0.4));
  }
  defender.hp = Math.max(0, defender.hp - damage);
  defender.state = 'hit';
  defender.stateT = 0;
  defender.attack = null;
  defender.hitFlash = 0.16;
  defender.vx = attacker.facing * move.knockback;
  defender.vy = move.heavy ? -120 : 0;
  if (move.heavy) defender.onGround = false;
  spawnHitSpark(game.particles, impactX, impactY, move.heavy);
  game.hitstop = move.hitstop;
  game.shake = move.heavy ? 10 : 5;
  return { type: 'hit', damage };
}

/** Apply a projectile hit with the same block / parry rules as a strike. */
export function resolveProjectileHit(projectile, defender, game) {
  const blocked = defender.blocking && defender.state !== 'stagger' && defender.state !== 'ko';
  const now = game.time;
  if (blocked && now - defender.blockStartedAt <= 0.12) {
    defender.parryFlash = 0.5;
    spawnParryBurst(game.particles, defender.x, defender.y - defender.height * 0.5);
    game.banner = { text: 'PARRY!', sub: `${defender.name} turns the wave`, t: 0, dur: 0.9, color: '#78dcff' };
    game.hitstop = 0.12;
    return { type: 'parry', damage: 0 };
  }
  if (blocked) {
    defender.hp = Math.max(1, defender.hp - 1);
    defender.posture += 12;
    spawnBlockSpark(game.particles, defender.x, defender.y - defender.height * 0.5);
    return { type: 'block', damage: 1 };
  }
  defender.hp = Math.max(0, defender.hp - projectile.damage);
  defender.state = 'hit';
  defender.stateT = 0;
  defender.attack = null;
  defender.hitFlash = 0.16;
  defender.vx = Math.sign(projectile.vx) * 200;
  spawnHitSpark(game.particles, defender.x, defender.y - defender.height * 0.55, true);
  game.hitstop = 0.1;
  game.shake = 8;
  return { type: 'hit', damage: projectile.damage };
}
