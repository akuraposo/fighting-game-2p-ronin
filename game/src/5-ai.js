// 5-ai.js — the demo brain: a simple, readable fighting-game AI that approaches,
// spaces its attacks by reach, blocks when the foe winds up, and sometimes
// jumps or retreats. It drives both fighters in attract mode and either side
// in a player-vs-CPU match.

import { getMove } from './2-combat.js';

/** Fresh AI state for one fighter. */
export function createAiBrain() {
  return {
    thinkIn: 0,
    plan: 'approach',
    planT: 0,
    aggression: 0.55 + Math.random() * 0.25,
    lastAttackAt: -10,
  };
}

/** Decide this frame's inputs for an AI fighter. Returns { move, jump, block,
 *  attack } where attack is 'light' | 'medium' | 'special' | null. */
export function decideAiAction(brain, self, foe, game, dt) {
  brain.thinkIn -= dt;
  brain.planT -= dt;
  const distance = Math.abs(foe.x - self.x);
  const foeAttacking = foe.state === 'attack' && foe.attack
    && foe.attack.t < foe.attack.move.startup;
  const foeWindingUp = foe.state === 'attack' && foe.attack
    && foe.attack.t < foe.attack.move.startup + 0.05;

  // Re-pick a plan every so often, or when the situation flips.
  if (brain.thinkIn <= 0) {
    brain.thinkIn = 0.12 + Math.random() * 0.18;
    brain.plan = pickAiPlan(brain, self, foe, distance, foeWindingUp);
    brain.planT = 0.3 + Math.random() * 0.5;
  }
  if (brain.planT <= 0 && brain.plan !== 'block') {
    brain.plan = pickAiPlan(brain, self, foe, distance, foeWindingUp);
    brain.planT = 0.3 + Math.random() * 0.5;
  }

  const out = { move: 0, jump: false, block: false, attack: null };

  // Never walk into a winding-up heavy: block, and sometimes parry by timing.
  if (foeWindingUp && distance < 220 && Math.random() < 0.75) {
    out.block = true;
    return out;
  }
  if (foeAttacking && distance < 260 && Math.random() < 0.3) {
    out.block = true;
    return out;
  }

  switch (brain.plan) {
    case 'approach':
      out.move = Math.sign(foe.x - self.x);
      break;
    case 'retreat':
      out.move = -Math.sign(foe.x - self.x);
      break;
    case 'jumpIn':
      out.move = Math.sign(foe.x - self.x);
      if (self.onGround && distance > 200) out.jump = true;
      break;
    case 'attack': {
      const attack = pickAiAttack(self, foe, distance, game.time, brain);
      if (attack) out.attack = attack;
      else out.move = Math.sign(foe.x - self.x);
      break;
    }
    case 'block':
      out.block = true;
      break;
    default:
      out.move = Math.sign(foe.x - self.x);
  }
  return out;
}

function pickAiPlan(brain, self, foe, distance, foeWindingUp) {
  const roll = Math.random();
  const mediumRange = getMove(self, 'medium').range + self.halfWidth + foe.halfWidth;
  if (foeWindingUp && distance < 230) return 'block';
  if (distance > mediumRange + 30) {
    if (roll < 0.55) return 'approach';
    if (roll < 0.72) return 'jumpIn';
    if (roll < 0.86) return 'attack'; // whiff a special from range sometimes
    return 'approach';
  }
  // In range: attack most of the time, block sometimes, back off when hurt.
  if (self.hp < 30 && roll < 0.3) return 'retreat';
  if (roll < brain.aggression) return 'attack';
  if (roll < brain.aggression + 0.18) return 'block';
  return 'approach';
}

function pickAiAttack(self, foe, distance, time, brain) {
  if (time - brain.lastAttackAt < 0.35) return null;
  const light = getMove(self, 'light');
  const medium = getMove(self, 'medium');
  const special = getMove(self, 'special');
  const reach = (move) => move.range + self.halfWidth + foe.halfWidth;
  // Special from long range when it is ready and the foe is far.
  if (self.specialCooldown <= 0 && distance > reach(medium) + 40
    && distance < reach(special) + 60 && Math.random() < 0.5) {
    brain.lastAttackAt = time;
    return 'special';
  }
  if (distance <= reach(medium) && Math.random() < 0.6) {
    brain.lastAttackAt = time;
    return 'medium';
  }
  if (distance <= reach(light)) {
    brain.lastAttackAt = time;
    return 'light';
  }
  return null;
}
