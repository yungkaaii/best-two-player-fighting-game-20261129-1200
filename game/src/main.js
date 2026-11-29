// Ember Clash — the game itself: boot, loop, screens and the fight.
// One fixed 60 Hz step, a small state machine (title / select / vs / fight /
// winner), hit resolution, hit-stop, screen shake, projectiles and specials.

import { Keyboard, P1_KEYS, P2_KEYS, readPlayerButtons } from './input.js';
import { Fighter, boxesOverlap, moveDamage, GROUND_Y } from './fighter.js';
import { ROSTER, characterById } from './characters.js';
import { SoundBank } from './audio.js';
import { Particles } from './particles.js';
import { FighterAI } from './ai.js';
import { drawStage, drawFighter, drawHud } from './render.js';
import { drawTitle, drawSelect, drawVs, drawWinner } from './screens.js';

const W = 960;
const H = 540;
const ROUND_TIME = 60 * 60; // 60 seconds, in frames
const ROUNDS_TO_WIN = 2;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const keyboard = new Keyboard();
const sounds = new SoundBank();
const particles = new Particles();
const ai1 = new FighterAI();
const ai2 = new FighterAI();

const game = {
  state: 'title', // title | select | vs | fight | winner
  frame: 0,
  titleT: 0,
  select: { p1: 0, p2: 3, p1Locked: false, p2Locked: false, p2Cpu: false },
  vsT: 0,
  fight: null,
  winner: null,
  loser: null,
  demo: false,
  attract: false, // true while the demo is the title-screen attract loop
  hitstop: 0,
  shake: 0,
  projectiles: [],
  stats: { p1Hits: 0, p2Hits: 0 },
};

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // fight | select | winner — real states, for screenshots
if (params.get('demo') === '1') game.demo = true;

/** Start a match. `demo` means both fighters are AI-driven. */
function startMatch(p1CharId, p2CharId, p2Cpu, demo) {
  game.fight = {
    p1: new Fighter(0, p1CharId),
    p2: new Fighter(1, p2CharId),
    round: 1,
    timer: ROUND_TIME,
    phase: 'intro',
    phaseT: 0,
    fightT: 0,
    p2Cpu: !!p2Cpu,
    demo: !!demo,
  };
  game.projectiles = [];
  game.hitstop = 0;
  game.shake = 0;
  game.stats = { p1Hits: 0, p2Hits: 0 };
  game.state = 'fight';
}

function startRound() {
  const f = game.fight;
  f.p1.reset(170);
  f.p2.reset(790);
  f.timer = ROUND_TIME;
  f.phase = 'intro';
  f.phaseT = 0;
  f.fightT = 0;
  game.projectiles = [];
}

function endRound(winner, loser, byTimeout) {
  const f = game.fight;
  winner.roundsWon++;
  f.phase = byTimeout ? 'timeout' : 'ko';
  f.phaseT = 0;
  if (!byTimeout) {
    sounds.ko();
    particles.burst(loser.x, loser.y - 60, loser.char.color, 40);
    particles.ring(loser.x, loser.y - 60, loser.char.accent);
    game.shake = 16;
  }
}

/** One fighter's special move, paid for with meter. */
function doSpecial(fighter, foe) {
  const kind = fighter.char.special;
  fighter.spendMeter(fighter.char.specialCost);
  game.stats[kind] = (game.stats[kind] ?? 0) + 1;
  sounds.special();
  if (kind === 'fireball') {
    game.projectiles.push({
      kind: 'fireball', owner: fighter, x: fighter.x + fighter.facing * 46, y: fighter.y - 82,
      vx: fighter.facing * 7.5, damage: 12, knock: 5, w: 26, h: 20, life: 140, color: '#ff7a2a',
    });
    particles.spark(fighter.x + fighter.facing * 46, fighter.y - 82, '#ffc23d', 8, 3);
  } else if (kind === 'slam') {
    game.shake = 12;
    particles.ring(fighter.x, GROUND_Y, '#e8eef5');
    particles.dust(fighter.x, GROUND_Y, 12);
    for (const dir of [-1, 1]) {
      game.projectiles.push({
        kind: 'shock', owner: fighter, x: fighter.x + dir * 40, y: GROUND_Y - 16,
        vx: dir * 4.2, damage: 14, knock: 6, w: 44, h: 30, life: 110, color: '#b9c9dd',
      });
    }
  } else if (kind === 'dash') {
    fighter.startAttack('dash');
    particles.dust(fighter.x, GROUND_Y, 8);
  } else if (kind === 'nova') {
    particles.ring(fighter.x, fighter.y - 60, '#bfe9ff');
    particles.burst(foe.x, foe.y - 60, '#bfe9ff', 18);
    sounds.freeze();
    const result = foe.takeHit(8, 1, fighter);
    foe.freeze(50);
    if (result === 'ko' && game.fight.phase === 'fight') endRound(fighter, foe, false);
  }
}

/** Does the attacker's active hitbox touch the foe? Checked before any hit
 *  is applied, so two attacks landing on the same frame trade. */
function attackConnects(attacker, foe) {
  const box = attacker.attackBox();
  if (!box || attacker.attackHitDone) return null;
  if (!boxesOverlap(box, foe.hurtbox())) return null;
  return { kind: attacker.attack.kind, def: attacker.attack.def };
}

/** Apply one connected attack: damage, meter, sparks, hit-stop, shake. */
function applyAttackHit(attacker, foe, hit) {
  attacker.attackHitDone = true;
  const damage = moveDamage(attacker, hit.kind);
  const result = foe.takeHit(damage, hit.def.knock, attacker);
  attacker.gainMeter(8);
  if (attacker === game.fight.p1) game.stats.p1Hits++;
  else game.stats.p2Hits++;
  const hx = foe.x - foe.facing * 20;
  const hy = foe.y - 80;
  if (result === 'blocked') {
    sounds.block();
    particles.spark(hx, hy, '#9fd8ff', 8, 4);
    game.hitstop = 3;
    game.shake = Math.max(game.shake, 3);
  } else {
    if (hit.kind === 'kick') sounds.kick();
    else sounds.punch();
    particles.spark(hx, hy, '#ffd23d', 12, 6);
    game.hitstop = hit.def.hitstop;
    game.shake = Math.max(game.shake, hit.kind === 'kick' ? 8 : 5);
  }
  if (result === 'ko' && game.fight.phase === 'fight') endRound(attacker, foe, false);
}

/** Resolve projectiles against the fighter they do not belong to. */
function resolveProjectiles() {
  for (const p of game.projectiles) {
    const foe = p.owner === game.fight.p1 ? game.fight.p2 : game.fight.p1;
    if (!foe.alive) continue;
    const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
    if (!boxesOverlap(box, foe.hurtbox())) continue;
    p.life = 0;
    const result = foe.takeHit(p.damage, p.knock, p.owner);
    p.owner.gainMeter(8);
    if (result === 'blocked') {
      sounds.block();
      particles.spark(p.x, p.y, '#9fd8ff', 8, 4);
    } else {
      sounds.punch();
      particles.spark(p.x, p.y, p.color, 14, 6);
      game.hitstop = 5;
      game.shake = Math.max(game.shake, 6);
    }
    if (result === 'ko' && game.fight.phase === 'fight') endRound(p.owner, foe, false);
  }
}

function updateFight() {
  const f = game.fight;
  f.phaseT++;
  if (f.phase === 'intro') {
    if (f.phaseT === 1) sounds.bell();
    if (f.phaseT > 80) {
      f.phase = 'fight';
      f.phaseT = 0;
      sounds.bell();
    }
    return;
  }
  if (f.phase === 'ko' || f.phase === 'timeout') {
    // Slow-motion beat, then the next round or the winner screen.
    if (f.phaseT > 110) {
      const winner = f.p1.roundsWon >= ROUNDS_TO_WIN ? f.p1
        : f.p2.roundsWon >= ROUNDS_TO_WIN ? f.p2 : null;
      if (winner) {
        const loser = winner === f.p1 ? f.p2 : f.p1;
        winner.winPose();
        game.winner = winner;
        game.loser = loser;
        game.state = 'winner';
        if (f.demo && game.attract) {
          // Attract mode loops forever behind the title screen.
          startMatch('kira', 'vex', false, true);
          game.state = 'title';
        }
      } else if (f.phase === 'timeout' && f.p1.hp === f.p2.hp) {
        f.round++;
        startRound();
      } else {
        f.round++;
        startRound();
      }
    }
    return;
  }

  // Phase 'fight'.
  f.fightT++;
  if (f.timer > 0) f.timer--;
  if (f.timer <= 0) {
    const winner = f.p1.hp === f.p2.hp ? null : f.p1.hp > f.p2.hp ? f.p1 : f.p2;
    if (winner) {
      const loser = winner === f.p1 ? f.p2 : f.p1;
      loser.hp = Math.max(0, loser.hp);
      endRound(winner, loser, true);
    } else {
      f.phase = 'timeout';
      f.phaseT = 0;
    }
    return;
  }

  if (game.hitstop > 0) {
    game.hitstop--;
    return;
  }

  // Buttons: humans, CPU, or the demo's two AIs.
  let b1;
  let b2;
  if (f.demo) {
    b1 = ai1.decide(f.p1, f.p2, game.frame);
    b2 = ai2.decide(f.p2, f.p1, game.frame);
  } else {
    b1 = readPlayerButtons(keyboard, P1_KEYS);
    b2 = f.p2Cpu ? ai2.decide(f.p2, f.p1, game.frame) : readPlayerButtons(keyboard, P2_KEYS);
  }

  const ev1 = f.p1.update(b1, f.p2);
  const ev2 = f.p2.update(b2, f.p1);
  for (const ev of [...ev1, ...ev2]) {
    if (ev === 'jump') sounds.jump();
    else if (ev === 'swing') sounds.swing();
  }
  if (ev1.includes('special')) doSpecial(f.p1, f.p2);
  if (ev2.includes('special')) doSpecial(f.p2, f.p1);

  // Both attacks are tested before either lands, so same-frame hits trade.
  const hit12 = attackConnects(f.p1, f.p2);
  const hit21 = attackConnects(f.p2, f.p1);
  if (hit12) applyAttackHit(f.p1, f.p2, hit12);
  if (hit21) applyAttackHit(f.p2, f.p1, hit21);

  for (const p of game.projectiles) {
    p.x += p.vx;
    p.life--;
    if (p.kind === 'fireball' && Math.random() < 0.5) {
      particles.spark(p.x, p.y, '#ff9a3d', 1, 1);
    }
  }
  game.projectiles = game.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < 1000);
  resolveProjectiles();

  if (game.shake > 0) game.shake *= 0.86;
  if (game.shake < 0.3) game.shake = 0;
}

function updateSelect() {
  const s = game.select;
  const move = (player, dir) => {
    if (player === 1) {
      if (s.p1Locked) return;
      s.p1 = (s.p1 + dir + ROSTER.length) % ROSTER.length;
      sounds.ui();
    } else {
      if (s.p2Locked || s.p2Cpu) return;
      s.p2 = (s.p2 + dir + ROSTER.length) % ROSTER.length;
      sounds.ui();
    }
  };
  if (keyboard.wasPressed('KeyA')) move(1, -1);
  if (keyboard.wasPressed('KeyD')) move(1, 1);
  if (keyboard.wasPressed('ArrowLeft')) move(2, -1);
  if (keyboard.wasPressed('ArrowRight')) move(2, 1);
  if (keyboard.wasPressed('KeyF') && !s.p1Locked) {
    s.p1Locked = true;
    sounds.select();
  }
  if (keyboard.wasPressed('Comma') && !s.p2Locked) {
    s.p2Locked = true;
    sounds.select();
  }
  if (keyboard.wasPressed('KeyC') && !s.p2Locked) {
    s.p2Cpu = !s.p2Cpu;
    sounds.ui();
  }
  if (keyboard.wasPressed('Escape')) {
    game.state = 'title';
    game.titleT = 0;
    sounds.ui();
    return;
  }
  if (s.p1Locked && s.p2Locked) {
    game.state = 'vs';
    game.vsT = 0;
    sounds.bell();
  }
}

function updateTitle() {
  game.titleT++;
  if (game.demo || game.titleT > 60 * 25) {
    // Attract mode: a demo fight plays behind the title's prompt.
    if (!game.fight) {
      game.attract = true;
      startMatch('kira', 'vex', false, true);
      game.state = 'title';
      game.demo = true;
    }
  }
  if (keyboard.wasPressed('Enter')) {
    sounds.unlock();
    sounds.select();
    game.state = 'select';
    game.select = { p1: 0, p2: 3, p1Locked: false, p2Locked: false, p2Cpu: false };
    game.demo = false;
    game.attract = false;
    game.fight = null;
  }
}

/** Any key during a demo fight drops back to the title screen. */
function demoKeyWatcher() {
  if (game.state === 'title' && game.fight && keyboard.pressed.size > 0) {
    const code = [...keyboard.pressed][0];
    if (code !== 'Enter' && code !== 'KeyM') {
      game.fight = null;
      game.demo = false;
      game.titleT = 0;
      sounds.ui();
    }
  }
}

function draw() {
  const shakeX = game.shake ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * game.shake : 0;
  drawStage(ctx, game.frame, shakeX, shakeY);

  if (game.state === 'title') {
    if (game.fight) {
      drawFighter(ctx, game.fight.p1, game.frame);
      drawFighter(ctx, game.fight.p2, game.frame);
      particles.draw(ctx);
      drawHud(ctx, game.fight, game.frame);
      ctx.save();
      ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffc23d';
      ctx.fillText('— DEMO FIGHT · PRESS ANY KEY —', 480, 520);
      ctx.restore();
    }
    drawTitle(ctx, game.frame);
  } else if (game.state === 'select') {
    drawSelect(ctx, game.select, game.frame);
  } else if (game.state === 'vs') {
    const p1Char = characterById(ROSTER[game.select.p1].id);
    const p2Char = characterById(ROSTER[game.select.p2].id);
    drawVs(ctx, p1Char, p2Char, game.frame);
  } else if (game.state === 'fight') {
    const f = game.fight;
    drawFighter(ctx, f.p1, game.frame);
    drawFighter(ctx, f.p2, game.frame);
    for (const p of game.projectiles) drawProjectile(ctx, p);
    particles.draw(ctx);
    drawHud(ctx, f, game.frame);
  } else if (game.state === 'winner') {
    drawWinner(ctx, game.winner, game.loser, game.frame);
  }
}

function drawProjectile(ctx, p) {
  ctx.save();
  if (p.kind === 'fireball') {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 18);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#ff9a3d');
    grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.x - p.w / 2, p.y + p.h / 2);
    ctx.lineTo(p.x - p.w / 4, p.y - p.h / 2 - 10);
    ctx.lineTo(p.x + p.w / 4, p.y - p.h / 2 - 10);
    ctx.lineTo(p.x + p.w / 2, p.y + p.h / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - last);
  last = now;
  acc += dt;
  const step = 1000 / 60;
  let guard = 0;
  while (acc >= step && guard < 5) {
    acc -= step;
    guard++;
    tick();
  }
  draw();
  keyboard.endFrame();
}

function tick() {
  game.frame++;
  particles.update();

  if (keyboard.wasPressed('KeyM')) {
    sounds.unlock();
    const on = sounds.toggleMusic();
    void on;
  }
  if (game.state === 'title') {
    updateTitle();
    if (game.fight) updateFight();
    demoKeyWatcher();
  } else if (game.state === 'select') {
    updateSelect();
  } else if (game.state === 'vs') {
    game.vsT++;
    if (game.vsT > 90) {
      startMatch(ROSTER[game.select.p1].id, ROSTER[game.select.p2].id, game.select.p2Cpu, false);
    }
  } else if (game.state === 'fight') {
    updateFight();
    if (keyboard.wasPressed('Escape')) {
      game.state = 'title';
      game.titleT = 0;
      game.fight = null;
      game.demo = false;
      game.attract = false;
    }
  } else if (game.state === 'winner') {
    if (keyboard.wasPressed('Enter')) {
      sounds.select();
      startMatch(game.winner.char.id, game.loser.char.id, game.fight.p2Cpu, false);
    } else if (keyboard.wasPressed('Escape')) {
      game.state = 'select';
      game.select = { p1: 0, p2: 3, p1Locked: false, p2Locked: false, p2Cpu: false };
      sounds.ui();
    }
  }
}

// Screenshot helpers: jump straight into a real game state.
const shotC1 = params.get('c1') || 'kira';
const shotC2 = params.get('c2') || 'brugo';
if (shotMode === 'select') {
  game.state = 'select';
} else if (shotMode === 'fight') {
  startMatch(shotC1, shotC2, false, true);
} else if (shotMode === 'winner') {
  startMatch(shotC1, shotC2, false, true);
  game.fight.p2.hp = 8;
  game.fight.p1.meter = 100;
  game.fight.p2.meter = 100;
}

// A tiny handle for the play-test driver: state, health, positions and hits.
window.__ember = {
  get state() { return game.state; },
  get phase() { return game.fight ? game.fight.phase : null; },
  get p1hp() { return game.fight ? game.fight.p1.hp : null; },
  get p2hp() { return game.fight ? game.fight.p2.hp : null; },
  get p1x() { return game.fight ? Math.round(game.fight.p1.x) : null; },
  get p2x() { return game.fight ? Math.round(game.fight.p2.x) : null; },
  get p1hits() { return game.stats.p1Hits; },
  get p2hits() { return game.stats.p2Hits; },
  get specials() { return game.stats; },
  get proj() { return game.projectiles.length; },
  get frozen() { return game.fight ? (game.fight.p1.frozen > 0 || game.fight.p2.frozen > 0) : false; },
  get held() { return [...keyboard.held]; },
  get p1rounds() { return game.fight ? game.fight.p1.roundsWon : null; },
  get p2rounds() { return game.fight ? game.fight.p2.roundsWon : null; },
  get round() { return game.fight ? game.fight.round : null; },
  get winner() { return game.winner ? game.winner.char.name : null; },
};

sounds.unlock();
requestAnimationFrame(frame);
