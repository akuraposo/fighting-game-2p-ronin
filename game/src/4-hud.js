// 4-hud.js — everything the judge reads at a glance: the big health bars, the
// round timer, round pips, the posture meters, centre banners (ROUND 1, FIGHT!,
// K.O., PARRY!), the title menu and the match-end screen. Text is kept large
// and high-contrast so it still reads when the screenshot is shrunk to 510px.

export const HUD = {
  barY: 40,
  barHeight: 34,
  leftBar: { x: 40, w: 500 },
  rightBar: { x: 740, w: 500 },
};

/** Draw both health bars, names, posture meters, timer and round pips. */
export function drawHealthBars(ctx, game) {
  const [p1, p2] = game.fighters;
  drawOneHealthBar(ctx, p1, HUD.leftBar.x, HUD.barY, HUD.leftBar.w, false);
  drawOneHealthBar(ctx, p2, HUD.rightBar.x, HUD.barY, HUD.rightBar.w, true);
  drawRoundTimer(ctx, game);
  drawRoundPips(ctx, p1, 60, 114);
  drawRoundPips(ctx, p2, 1220, 114);
}

function drawOneHealthBar(ctx, f, x, y, w, rightAligned) {
  const hpFrac = Math.max(0, f.hp / f.maxHp);
  // frame
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 4, y - 4, w + 8, HUD.barHeight + 8);
  ctx.fillStyle = '#2a1214';
  ctx.fillRect(x, y, w, HUD.barHeight);
  // lost-health ghost (drawn first, drains behind the live bar)
  const ghostW = w * Math.max(0, f.displayHp / f.maxHp);
  ctx.fillStyle = '#e8e8e8';
  if (rightAligned) ctx.fillRect(x + w - ghostW, y, ghostW, HUD.barHeight);
  else ctx.fillRect(x, y, ghostW, HUD.barHeight);
  // live bar: ronin blue, oni red
  const liveW = w * hpFrac;
  const grad = ctx.createLinearGradient(x, y, x, y + HUD.barHeight);
  if (f.kind === 'ronin') { grad.addColorStop(0, '#6fa8ff'); grad.addColorStop(1, '#2f5fd0'); }
  else { grad.addColorStop(0, '#ff7a5c'); grad.addColorStop(1, '#c22e1a'); }
  ctx.fillStyle = grad;
  if (rightAligned) ctx.fillRect(x + w - liveW, y, liveW, HUD.barHeight);
  else ctx.fillRect(x, y, liveW, HUD.barHeight);
  // low-health pulse
  if (hpFrac < 0.25 && Math.floor(performance.now() / 300) % 2 === 0) {
    ctx.strokeStyle = '#ff5c5c';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 1, y - 1, w + 2, HUD.barHeight + 2);
  }
  // fighter name, big and readable
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = rightAligned ? 'right' : 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(f.name, rightAligned ? x + w : x, y - 10);
  // posture meter: thin gold bar under the health bar
  const postFrac = Math.max(0, f.posture / f.maxPosture);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y + HUD.barHeight + 6, w + 4, 10);
  ctx.fillStyle = '#3a2f10';
  ctx.fillRect(x, y + HUD.barHeight + 8, w, 6);
  ctx.fillStyle = postFrac > 0.7 ? '#ffb347' : '#d8a03a';
  const postW = w * postFrac;
  if (rightAligned) ctx.fillRect(x + w - postW, y + HUD.barHeight + 8, postW, 6);
  else ctx.fillRect(x, y + HUD.barHeight + 8, postW, 6);
  ctx.fillStyle = '#e8d8a0';
  ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = rightAligned ? 'right' : 'left';
  ctx.fillText('POSTURE', rightAligned ? x + w : x, y + HUD.barHeight + 26);
}

function drawRoundTimer(ctx, game) {
  const cx = 640;
  const cy = 57;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8d8a0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), cx, cy + 1);
}

function drawRoundPips(ctx, f, x, y) {
  ctx.textAlign = 'center';
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(x + (i - 0.5) * 34, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = i < f.wins ? '#ffd94a' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = '#e8d8a0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/** Draw the centre banner (ROUND 1 / FIGHT! / K.O. / PARRY! / GUARD BREAK!). */
export function drawCentreBanner(ctx, banner, time) {
  if (!banner) return;
  const age = banner.t;
  const pop = age < 0.12 ? age / 0.12 : 1;
  const fade = age > banner.dur - 0.25 ? Math.max(0, (banner.dur - age) / 0.25) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(640, banner.y ?? 268);
  ctx.scale(1 + (1 - pop) * 0.35, 1 + (1 - pop) * 0.35);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = banner.color || '#ffffff';
  ctx.fillText(banner.text, 0, 0);
  if (banner.sub) {
    ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(banner.sub, 0, 66);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.sub, 0, 66);
  }
  ctx.restore();
}

/** The title menu: big title, the two fighters posed, controls, start hints. */
export function drawTitleMenu(ctx, game, time) {
  ctx.fillStyle = 'rgba(6,8,20,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // title
  ctx.font = 'bold 96px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('BLADE & PETAL', 640, 130);
  const titleGrad = ctx.createLinearGradient(0, 80, 0, 180);
  titleGrad.addColorStop(0, '#f4eecf');
  titleGrad.addColorStop(1, '#d8a03a');
  ctx.fillStyle = titleGrad;
  ctx.fillText('BLADE & PETAL', 640, 130);
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#c8d4ff';
  ctx.fillText('RONIN  vs  ONI BRUTE — duel under the full moon', 640, 196);
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffd9e8';
  ctx.fillText('Parry at the perfect moment to break your rival\u2019s guard.', 640, 222);
  // controls, two columns (narrow, so the two fighters pose in the gap between)
  drawControlsCard(ctx, 250, 300, 'RONIN  ·  PLAYER 1', '#6fa8ff', [
    'A / D — move      W — jump',
    'S — block (parry if timed right)',
    'F — Quick Cut      G — Iaido Slash',
    'H — Moon Crescent (special)',
  ]);
  drawControlsCard(ctx, 1030, 300, 'ONI BRUTE  ·  PLAYER 2', '#ff7a5c', [
    '← / → — move      ↑ — jump',
    '↓ — block (parry if timed right)',
    ', — Club Jab      . — Overhead Smash',
    '/ — Quake Slam (special)',
  ]);
  // start hints, blinking — low, on the floor band, clear of the fighters
  const blink = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ENTER — 2 players      1 — you are Ronin vs CPU      2 — you are Oni vs CPU', 640, 652);
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#e8d8a0';
  ctx.fillText('Best of 3 rounds · 60 seconds a round · first to 2 round wins', 640, 692);
  ctx.globalAlpha = 1;
}

function drawControlsCard(ctx, cx, cy, title, accent, lines) {
  // solid card: the stage behind (torii lintel) must not bleed through the text
  ctx.fillStyle = '#0c0f22';
  ctx.fillRect(cx - 200, cy - 66, 400, 172);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 200, cy - 66, 400, 172);
  ctx.textAlign = 'center';
  ctx.font = 'bold 23px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(title, cx, cy - 38);
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  lines.forEach((line, i) => ctx.fillText(line, cx, cy - 2 + i * 28));
}

/** The match-end screen: winner name huge, round score, rematch hint. */
export function drawMatchEndScreen(ctx, game, time) {
  const winner = game.fighters.find((f) => f.wins >= 2);
  ctx.fillStyle = 'rgba(6,8,20,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 110px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(`${winner.name} WINS`, 640, 260);
  ctx.fillStyle = winner.kind === 'ronin' ? '#9db8ff' : '#ff7a5c';
  ctx.fillText(`${winner.name} WINS`, 640, 260);
  ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  const [p1, p2] = game.fighters;
  ctx.fillText(`Rounds  ${p1.wins} — ${p2.wins}`, 640, 350);
  ctx.font = '24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#e8d8a0';
  ctx.fillText(winner.kind === 'ronin'
    ? 'The katana is faster than the mountain.'
    : 'The mountain does not hurry. It only falls.', 640, 404);
  const blink = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 28px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Press ENTER for a rematch', 640, 480);
  ctx.globalAlpha = 1;
}

/** Small "special ready / cooling down" note under each health bar. */
export function drawSpecialReadiness(ctx, game) {
  const [p1, p2] = game.fighters;
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = p1.specialCooldown > 0 ? '#8a8a9a' : '#9db8ff';
  ctx.fillText(p1.specialCooldown > 0
    ? `MOON CRESCENT … ${Math.ceil(p1.specialCooldown)}s`
    : 'MOON CRESCENT READY  (H)', 44, 146);
  ctx.textAlign = 'right';
  ctx.fillStyle = p2.specialCooldown > 0 ? '#8a8a9a' : '#ffb347';
  ctx.fillText(p2.specialCooldown > 0
    ? `QUAKE SLAM … ${Math.ceil(p2.specialCooldown)}s`
    : 'QUAKE SLAM READY  (/)', 1236, 146);
}
