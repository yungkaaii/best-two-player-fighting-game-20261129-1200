// Ember Clash — drawing the stage, the fighters and the fight HUD.
// All art is drawn in code: a dusk rooftop, two fighters built from shapes,
// health bars and meters. No image files.

import { GROUND_Y } from './fighter.js';

const W = 960;
const H = 540;

/** The dusk rooftop stage: sky, sun, skyline, rooftop floor, neon edge. */
export function drawStage(ctx, frame, shakeX, shakeY) {
  ctx.save();
  ctx.translate(shakeX, shakeY);

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1a0b2e');
  sky.addColorStop(0.45, '#5b1f3f');
  sky.addColorStop(0.75, '#c65a2e');
  sky.addColorStop(1, '#2a1230');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Low sun with a glow.
  const sunX = 480;
  const sunY = 250;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.85)');
  glow.addColorStop(0.4, 'rgba(255, 120, 60, 0.35)');
  glow.addColorStop(1, 'rgba(255, 120, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Far skyline.
  ctx.fillStyle = '#2c1440';
  const far = [0, 70, 150, 240, 330, 430, 520, 620, 700, 800, 880];
  for (let i = 0; i < far.length; i++) {
    const bx = far[i];
    const bw = 62 + ((i * 37) % 40);
    const bh = 90 + ((i * 53) % 110);
    ctx.fillRect(bx, 330 - bh, bw, bh);
  }
  // Lit windows on the far towers.
  ctx.fillStyle = 'rgba(255, 200, 110, 0.5)';
  for (let i = 0; i < 46; i++) {
    const wx = (i * 97) % 940 + 8;
    const wy = 180 + ((i * 61) % 130);
    ctx.fillRect(wx, wy, 5, 7);
  }

  // Near skyline.
  ctx.fillStyle = '#1c0d2b';
  const near = [30, 130, 260, 380, 520, 660, 780, 890];
  for (let i = 0; i < near.length; i++) {
    const bx = near[i];
    const bw = 80 + ((i * 29) % 36);
    const bh = 50 + ((i * 41) % 80);
    ctx.fillRect(bx, 420 - bh, bw, bh);
  }

  // Rooftop floor.
  ctx.fillStyle = '#241a2e';
  ctx.fillRect(-20, GROUND_Y, W + 40, H - GROUND_Y + 20);
  ctx.fillStyle = '#2f2340';
  ctx.fillRect(-20, GROUND_Y, W + 40, 8);
  // Floor seams and a hazard strip.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 60; x < W; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 8);
    ctx.lineTo(x - 18, H);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff5a2a';
  ctx.fillRect(-20, GROUND_Y + 2, W + 40, 3);
  ctx.globalAlpha = 0.25 + 0.1 * Math.sin(frame * 0.05);
  ctx.fillStyle = '#ffc23d';
  ctx.fillRect(-20, GROUND_Y + 2, W + 40, 3);
  ctx.globalAlpha = 1;

  // Vents and an antenna for depth.
  ctx.fillStyle = '#17101f';
  ctx.fillRect(88, GROUND_Y - 42, 54, 42);
  ctx.fillRect(828, GROUND_Y - 30, 44, 30);
  ctx.strokeStyle = '#17101f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(860, GROUND_Y - 30);
  ctx.lineTo(860, GROUND_Y - 96);
  ctx.stroke();
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(860, GROUND_Y - 98, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** One fighter, drawn from shapes, in its current pose. */
export function drawFighter(ctx, f, frame) {
  const c = f.char;
  const dir = f.facing;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    ctx.rotate(dir * 1.35);
    ctx.translate(0, -6);
  }
  ctx.scale(dir, 1);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = f.state === 'idle' ? Math.sin(frame * 0.08 + f.side * 2) * 2 : 0;
  const frozen = f.frozen > 0;
  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : c.color;
  const dark = flash ? '#dddddd' : c.dark;

  // Legs.
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : 0;
  const kickExt = f.state === 'attack' && f.attack?.kind === 'kick'
    && f.attackT >= f.attack.def.startup && f.attackT < f.attack.def.startup + f.attack.def.active;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  if (f.state === 'block') {
    ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-16, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -52); ctx.lineTo(14, 0); ctx.stroke();
  } else if (kickExt) {
    ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-14, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -56); ctx.lineTo(52, -66); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-10 + legSwing, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -52); ctx.lineTo(12 - legSwing, 0); ctx.stroke();
  }

  // Torso.
  ctx.fillStyle = body;
  ctx.beginPath();
  if (c.id === 'brugo') {
    ctx.moveTo(-22, -100); ctx.lineTo(20, -100); ctx.lineTo(24, -48); ctx.lineTo(-24, -48);
  } else if (c.id === 'mira') {
    ctx.moveTo(-16, -104); ctx.lineTo(16, -104); ctx.lineTo(22, -44); ctx.lineTo(-22, -44);
  } else {
    ctx.moveTo(-15, -100); ctx.lineTo(15, -100); ctx.lineTo(19, -50); ctx.lineTo(-19, -50);
  }
  ctx.closePath();
  ctx.fill();
  // Belt / sash accent.
  ctx.fillStyle = c.accent;
  ctx.fillRect(-19, -56, 38, 5);

  // Head.
  const headY = -112 + bob;
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(2, headY, 13, 0, Math.PI * 2);
  ctx.fill();
  // Character hair / hood / horns.
  if (c.id === 'kira') {
    ctx.fillStyle = c.hair;
    ctx.beginPath(); ctx.arc(0, headY - 4, 13, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(-12, headY - 8, 26, 4);
    ctx.beginPath(); ctx.moveTo(-10, headY - 4); ctx.lineTo(-22, headY + 6); ctx.lineTo(-16, headY + 8); ctx.closePath(); ctx.fill();
  } else if (c.id === 'brugo') {
    ctx.fillStyle = '#e8eef5';
    ctx.beginPath(); ctx.moveTo(-8, headY - 8); ctx.lineTo(-20, headY - 22); ctx.lineTo(-4, headY - 12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, headY - 8); ctx.lineTo(24, headY - 22); ctx.lineTo(8, headY - 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.hair;
    ctx.beginPath(); ctx.arc(2, headY - 6, 12, Math.PI, Math.PI * 2); ctx.fill();
  } else if (c.id === 'vex') {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(2, headY - 2, 15, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.moveTo(-8, headY + 4); ctx.lineTo(-24, headY + 18); ctx.lineTo(-18, headY + 20); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(2, headY - 2, 15, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(2, headY - 4, 11, Math.PI, Math.PI * 2); ctx.fill();
  }
  // Eye.
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(8, headY - 1, 2.2, 0, Math.PI * 2); ctx.fill();

  // Arms.
  const punchExt = f.state === 'attack' && f.attack?.kind === 'jab'
    && f.attackT >= f.attack.def.startup && f.attackT < f.attack.def.startup + f.attack.def.active;
  const dashing = f.state === 'attack' && f.attack?.kind === 'dash';
  ctx.strokeStyle = body;
  ctx.lineWidth = 8;
  if (f.state === 'block') {
    ctx.beginPath(); ctx.moveTo(6, -92); ctx.lineTo(26, -78); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -80); ctx.lineTo(24, -66); ctx.stroke();
  } else if (punchExt || dashing) {
    ctx.beginPath(); ctx.moveTo(8, -90); ctx.lineTo(46, -88); ctx.stroke();
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(50, -88, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, -88); ctx.lineTo(-16, -70); ctx.stroke();
  } else if (f.state === 'win') {
    ctx.beginPath(); ctx.moveTo(8, -92); ctx.lineTo(20, -128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -88); ctx.lineTo(-18, -72); ctx.stroke();
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 8 : Math.sin(frame * 0.08) * 3;
    ctx.beginPath(); ctx.moveTo(8, -90); ctx.lineTo(18 + swing, -66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -88); ctx.lineTo(-14 - swing, -66); ctx.stroke();
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(18 + swing, -66, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-14 - swing, -66, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Frost overlay when frozen.
  if (frozen) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.arc(0, -60, 46, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Special-ready glow.
  if (f.meter >= f.char.specialCost && f.alive && f.state !== 'ko') {
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(frame * 0.15);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -60, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/** Health bars, meters, round pips, timer and names. */
export function drawHud(ctx, fight, frame) {
  const { p1, p2, round, timer, phase } = fight;
  ctx.save();

  const barW = 380;
  const barH = 20;
  const y = 22;

  // Player 1 bar (drains right to left).
  drawHealthBar(ctx, 30, y, barW, barH, p1.hp / p1.maxHp, '#ff5a2a', true);
  // Player 2 bar (drains left to right).
  drawHealthBar(ctx, 960 - 30 - barW, y, barW, barH, p2.hp / p2.maxHp, '#37a6ff', false);

  // Names.
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(`P1 · ${p1.char.name}`, 32, y + barH + 24);
  ctx.textAlign = 'right';
  ctx.fillText(`${p2.char.name} · P2`, 960 - 32, y + barH + 24);

  // Round pips.
  drawPips(ctx, 32, y + barH + 40, p1.roundsWon, '#ff5a2a');
  drawPips(ctx, 960 - 32, y + barH + 40, p2.roundsWon, '#37a6ff', true);

  // Timer.
  ctx.fillStyle = '#140d1c';
  ctx.strokeStyle = '#ffc23d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(480, 44, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffc23d';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(timer / 60))), 480, 53);

  // Meter bars.
  drawMeter(ctx, 30, y + barH + 56, barW, 10, p1.meter, p1.char.color, true);
  drawMeter(ctx, 960 - 30 - barW, y + barH + 56, barW, 10, p2.meter, p2.char.color, false);
  ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#cfc4d8';
  ctx.textAlign = 'left';
  ctx.fillText(`SPECIAL [H] ${p1.meter >= p1.char.specialCost ? 'READY' : `${Math.floor(p1.meter)}%`}`, 32, y + barH + 82);
  ctx.textAlign = 'right';
  ctx.fillText(`SPECIAL [/] ${p2.meter >= p2.char.specialCost ? 'READY' : `${Math.floor(p2.meter)}%`}`, 960 - 32, y + barH + 82);

  // Phase banner.
  if (phase === 'intro') {
    banner(ctx, `ROUND ${round}`, frame, '#ffffff');
  } else if (phase === 'fight') {
    if (fight.fightT < 50) banner(ctx, 'FIGHT!', frame, '#ffc23d');
  } else if (phase === 'ko') {
    banner(ctx, 'K.O.!', frame, '#ff3b30');
  } else if (phase === 'timeout') {
    banner(ctx, 'TIME UP!', frame, '#ffc23d');
  }

  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a0d12';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + (w - fw), y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function drawMeter(ctx, x, y, w, h, meter, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#241a2e';
  ctx.fillRect(x, y, w, h);
  const fw = (w * meter) / 100;
  ctx.fillStyle = meter >= 50 ? color : '#6b5a78';
  if (flip) ctx.fillRect(x + (w - fw), y, fw, h);
  else ctx.fillRect(x, y, fw, h);
}

function drawPips(ctx, x, y, won, color, rightAlign = false) {
  for (let i = 0; i < 2; i++) {
    const px = rightAlign ? x - i * 26 : x + i * 26;
    ctx.beginPath();
    ctx.arc(rightAlign ? px - 8 : px + 8, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function banner(ctx, text, frame, color) {
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pulse = 1 + 0.04 * Math.sin(frame * 0.2);
  ctx.translate(480, 210);
  ctx.scale(pulse, pulse);
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
