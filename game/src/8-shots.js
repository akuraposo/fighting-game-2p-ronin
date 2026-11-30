// 8-shots.js — deterministic screenshot scenes for ?shot=. Each scene sets the
// exact game state the screenshot needs (positions, health, poses, sparks) and
// then freezes the simulation, so the same URL always renders the same frame.
// These scenes are only for screenshots; normal play never uses them.

import { startAttack, spawnHitSpark, spawnParryBurst } from './2-combat.js';

/** Stage one of the four screenshot scenes and freeze the game on it. */
export function stageShotScene(game, name) {
  const [ronin, oni] = game.fighters;
  game.frozen = true;
  if (name === 'start') {
    // Title screen: the two fighters pose facing each other in the gap
    // between the two controls cards.
    game.phase = 'menu';
    game.time = 3.2;
    ronin.x = 545; oni.x = 735;
    ronin.y = 600; oni.y = 600;
    ronin.facing = 1; oni.facing = -1;
    ronin.state = 'idle'; oni.state = 'idle';
    ronin.hp = 100; ronin.displayHp = 100;
    oni.hp = 100; oni.displayHp = 100;
    return;
  }
  if (name === 'play') {
    // Mid-fight clash: both mid-swing, blades about to meet, sparks flying.
    game.phase = 'fight';
    game.timer = 42;
    ronin.hp = 68; ronin.displayHp = 68;
    oni.hp = 74; oni.displayHp = 74;
    ronin.x = 500; oni.x = 730;
    ronin.y = 600; oni.y = 600;
    ronin.facing = 1; oni.facing = -1;
    startAttack(ronin, 'medium');
    ronin.attack.t = 0.15; // inside the active window
    startAttack(oni, 'medium');
    oni.attack.t = 0.23;
    spawnHitSpark(game.particles, 640, 415, true);
    spawnHitSpark(game.particles, 622, 438, false);
    game.hitstop = 0.05;
    game.banner = null;
    return;
  }
  if (name === 'parry') {
    // The signature moment: Ronin parries Oni's smash at the perfect instant.
    game.phase = 'fight';
    game.timer = 31;
    ronin.hp = 55; ronin.displayHp = 55;
    oni.hp = 80; oni.displayHp = 80;
    ronin.x = 540; oni.x = 700;
    ronin.y = 600; oni.y = 600;
    ronin.facing = 1; oni.facing = -1;
    ronin.blocking = true;
    ronin.state = 'block';
    ronin.parryFlash = 0.5;
    oni.state = 'stagger';
    oni.stateT = 0;
    oni.staggerTime = 0.75;
    spawnParryBurst(game.particles, 600, 430);
    // banner raised to y 160: the bigger fighters' heads now reach where the
    // banner used to sit, so the PARRY! text stays clear of Oni's horns
    game.banner = { text: 'PARRY!', sub: 'RONIN turns the blade', t: 0.3, dur: 0.9, color: '#78dcff', y: 160 };
    return;
  }
  if (name === 'end') {
    // The round is over: Oni is down, Ronin stands victorious, 2–0.
    game.phase = 'matchEnd';
    game.timer = 12;
    ronin.hp = 46; ronin.displayHp = 46;
    oni.hp = 0; oni.displayHp = 0;
    ronin.wins = 2;
    oni.wins = 0;
    ronin.x = 520; oni.x = 780;
    ronin.y = 600; oni.y = 600;
    ronin.facing = 1; oni.facing = -1;
    ronin.state = 'win';
    oni.state = 'ko';
    game.banner = null;
    return;
  }
  // Unknown shot name: fall back to the menu.
  game.phase = 'menu';
}
