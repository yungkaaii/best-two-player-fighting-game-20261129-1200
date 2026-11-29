// Ember Clash — the screens around the fight: title, character select,
// the VS splash and the winner screen. All drawn on the same canvas.

import { ROSTER } from './characters.js';
import { drawFighter } from './render.js';

/** Big logo, controls, and a "press ENTER" prompt. */
export function drawTitle(ctx, frame) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 92px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('EMBER CLASH', 480, 150);
  const grad = ctx.createLinearGradient(200, 100, 760, 200);
  grad.addColorStop(0, '#ff5a2a');
  grad.addColorStop(0.5, '#ffc23d');
  grad.addColorStop(1, '#ff5a2a');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 480, 150);

  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TWO-PLAYER FIGHTING · ONE KEYBOARD', 480, 215);

  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#e8ddf0';
  ctx.fillText('P1 — A/D move · W jump · S block · F punch · G kick · H special', 480, 300);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · , punch · . kick · / special', 480, 328);
  ctx.fillText('Best of 3 rounds · First to 2 wins · M toggles music', 480, 356);

  const blink = 0.55 + 0.45 * Math.sin(frame * 0.12);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffc23d';
  ctx.fillText('PRESS ENTER TO FIGHT', 480, 430);
  ctx.globalAlpha = 1;

  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#9d8ca8';
  ctx.fillText('An original game — no borrowed characters, art or music.', 480, 500);
  ctx.restore();
}

/** Character select: two cursors, four fighters, CPU toggle for P2. */
export function drawSelect(ctx, select, frame) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 5, 16, 0.55)';
  ctx.fillRect(0, 0, 960, 540);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText('CHOOSE YOUR FIGHTER', 480, 62);
  ctx.fillText('CHOOSE YOUR FIGHTER', 480, 62);

  const cardW = 200;
  const gap = 24;
  const total = ROSTER.length * cardW + (ROSTER.length - 1) * gap;
  const startX = (960 - total) / 2;

  for (let i = 0; i < ROSTER.length; i++) {
    const c = ROSTER[i];
    const x = startX + i * (cardW + gap);
    const y = 110;
    const h = 300;
    const pickedByP1 = select.p1 === i;
    const pickedByP2 = select.p2 === i;
    const lockedP1 = select.p1Locked && pickedByP1;
    const lockedP2 = select.p2Locked && pickedByP2;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 3, y - 3, cardW + 6, h + 6);
    ctx.fillStyle = '#241a2e';
    ctx.fillRect(x, y, cardW, h);
    if (pickedByP1 || pickedByP2) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = pickedByP1 && pickedByP2 ? '#ffc23d' : pickedByP1 ? '#ff5a2a' : '#37a6ff';
      ctx.strokeRect(x, y, cardW, h);
    }

    // Portrait: a big fighter bust drawn from the character's colours.
    drawPortrait(ctx, c, x + cardW / 2, y + 88, frame + i * 7);

    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = c.color;
    ctx.fillText(c.name, x + cardW / 2, y + 196);
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#e8ddf0';
    ctx.fillText(c.title, x + cardW / 2, y + 220);
    ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#b9a9c4';
    wrapText(ctx, c.blurb, x + cardW / 2, y + 244, cardW - 24, 16);
    ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#9d8ca8';
    ctx.fillText(`${c.specialName} · ${c.hp} HP · SPD ${c.speed.toFixed(1)}`, x + cardW / 2, y + 288);

    // Cursor tags.
    if (pickedByP1) {
      ctx.fillStyle = '#ff5a2a';
      ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(lockedP1 ? 'P1 ✓ LOCKED' : 'P1', x + cardW / 2, y - 18);
    }
    if (pickedByP2) {
      ctx.fillStyle = '#37a6ff';
      ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(lockedP2 ? (select.p2Cpu ? 'CPU ✓ LOCKED' : 'P2 ✓ LOCKED') : (select.p2Cpu ? 'CPU' : 'P2'), x + cardW / 2, y + h + 20);
    }
  }

  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#e8ddf0';
  ctx.fillText('P1: A / D to pick, F to lock in      P2: ← / → to pick, , to lock in', 480, 452);
  ctx.fillText('P2: press C to toggle CPU opponent', 480, 478);
  ctx.restore();
}

/** A portrait bust of a character, drawn from its own colours. */
function drawPortrait(ctx, c, cx, cy, frame) {
  ctx.save();
  ctx.translate(cx, cy);
  const bob = Math.sin(frame * 0.06) * 3;
  // Shoulders.
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(-46, 66);
  ctx.quadraticCurveTo(0, 8, 46, 66);
  ctx.lineTo(46, 78);
  ctx.lineTo(-46, 78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.fillRect(-46, 58, 92, 6);
  // Head.
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(0, -6 + bob, 34, 0, Math.PI * 2);
  ctx.fill();
  if (c.id === 'kira') {
    ctx.fillStyle = c.hair;
    ctx.beginPath(); ctx.arc(0, -14 + bob, 34, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(-34, -20 + bob, 68, 8);
  } else if (c.id === 'brugo') {
    ctx.fillStyle = '#e8eef5';
    ctx.beginPath(); ctx.moveTo(-22, -28 + bob); ctx.lineTo(-44, -58 + bob); ctx.lineTo(-12, -34 + bob); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(22, -28 + bob); ctx.lineTo(44, -58 + bob); ctx.lineTo(12, -34 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.hair;
    ctx.beginPath(); ctx.arc(0, -16 + bob, 32, Math.PI, Math.PI * 2); ctx.fill();
  } else if (c.id === 'vex') {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(0, -8 + bob, 38, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.moveTo(-20, 4 + bob); ctx.lineTo(-48, 34 + bob); ctx.lineTo(-38, 38 + bob); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(0, -8 + bob, 38, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -12 + bob, 30, Math.PI, Math.PI * 2); ctx.fill();
  }
  // Eyes.
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.arc(-12, -6 + bob, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -6 + bob, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Wrap a short blurb into centred lines. */
function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineH));
}

/** The VS splash between select and the first round. */
export function drawVs(ctx, p1Char, p2Char, frame) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 5, 16, 0.6)';
  ctx.fillRect(0, 0, 960, 540);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = p1Char.color;
  ctx.fillText(p1Char.name, 240, 150);
  ctx.fillStyle = p2Char.color;
  ctx.fillText(p2Char.name, 720, 150);
  ctx.font = 'bold 90px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffc23d';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('VS', 480, 150);
  ctx.fillText('VS', 480, 150);
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#e8ddf0';
  ctx.fillText(p1Char.specialName, 240, 200);
  ctx.fillText(p2Char.specialName, 720, 200);
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(frame * 0.15);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GET READY…', 480, 300);
  ctx.restore();
}

/** The match winner screen: the winner's pose, score and rematch prompt. */
export function drawWinner(ctx, winner, loser, frame) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 5, 16, 0.62)';
  ctx.fillRect(0, 0, 960, 540);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Winner fighter, large, in win pose, centred under the banner.
  const ghost = {
    char: winner.char, x: 480, y: 430, facing: 1, side: winner.side,
    state: 'win', stateT: frame, walkPhase: 0, flash: 0, frozen: 0,
    meter: 100, attack: null, attackT: 0,
  };
  ctx.save();
  ctx.translate(480, 430);
  ctx.scale(1.8, 1.8);
  ctx.translate(-480, -430);
  drawFighter(ctx, ghost, frame);
  ctx.restore();

  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(`${winner.char.name} WINS!`, 480, 110);
  const grad = ctx.createLinearGradient(220, 80, 740, 140);
  grad.addColorStop(0, winner.char.color);
  grad.addColorStop(1, '#ffc23d');
  ctx.fillStyle = grad;
  ctx.fillText(`${winner.char.name} WINS!`, 480, 110);

  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${winner.roundsWon} — ${loser.roundsWon}  ·  ${winner.char.title}`, 480, 165);

  const blink = 0.55 + 0.45 * Math.sin(frame * 0.12);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffc23d';
  ctx.fillText('ENTER — REMATCH    ·    ESC — CHARACTER SELECT', 480, 500);
  ctx.globalAlpha = 1;
  ctx.restore();
}
