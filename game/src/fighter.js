// Ember Clash — one fighter: physics, states, attacks and hurt.
// A fighter is a small state machine. Attacks are data: startup / active /
// recovery frames, reach, damage and knockback, so each character's moves
// feel different without special-casing the code.

import { characterById } from './characters.js';

export const GROUND_Y = 452;
export const STAGE_LEFT = 60;
export const STAGE_RIGHT = 900;

const ATTACKS = {
  jab:   { startup: 4,  active: 4,  recovery: 8,  reach: 62,  damage: 0, knock: 3.2, hitstop: 4,  height: 96 },
  kick:  { startup: 9,  active: 5,  recovery: 14, reach: 88,  damage: 0, knock: 5.0, hitstop: 6,  height: 82 },
  dash:  { startup: 6,  active: 10, recovery: 16, reach: 70,  damage: 0, knock: 6.5, hitstop: 7,  height: 96 },
};

export class Fighter {
  constructor(side, charId) {
    this.side = side; // 0 = P1 (left), 1 = P2 (right)
    this.char = characterById(charId);
    this.reset(150 + side * 660);
    this.roundsWon = 0;
    this.meter = 0;
    this.frozen = 0; // frost-nova freeze timer
  }

  reset(x) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.side === 0 ? 1 : -1;
    this.hp = this.char.hp;
    this.maxHp = this.char.hp;
    this.state = 'idle'; // idle|walk|jump|block|attack|hit|blockstun|ko|win
    this.stateT = 0;
    this.attack = null;
    this.attackT = 0;
    this.attackHitDone = false;
    this.onGround = true;
    this.walkPhase = 0;
    this.flash = 0; // white hit flash timer
    this.koLaid = false;
    this.frozen = 0;
    this.buffer = null; // attack input pressed while busy, played when free
    this.bufferT = 0;
  }

  get alive() {
    return this.hp > 0;
  }

  get blocking() {
    return this.state === 'block';
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hit' || this.state === 'blockstun' || this.state === 'ko' || this.state === 'win';
  }

  /** Hurtbox: the body the opponent's attacks test against. */
  hurtbox() {
    const w = this.char.id === 'brugo' ? 52 : 42;
    const h = this.state === 'block' ? 78 : 108;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  /** Active attack hitbox, or null while the move is not in its active window. */
  attackBox() {
    if (this.state !== 'attack' || !this.attack) return null;
    const def = ATTACKS[this.attack.kind];
    if (this.attackT < def.startup || this.attackT >= def.startup + def.active) return null;
    const reach = def.reach * (this.attack.kind === 'kick' ? 1 : 1);
    return {
      x: this.facing === 1 ? this.x + 6 : this.x - 6 - reach,
      y: this.y - def.height,
      w: reach,
      h: 52,
    };
  }

  startAttack(kind) {
    const def = ATTACKS[kind];
    this.state = 'attack';
    this.stateT = 0;
    this.attack = { kind, def };
    this.attackT = 0;
    this.attackHitDone = false;
    if (kind === 'dash') this.vx = this.facing * 11;
    else this.vx = 0;
  }

  canAct() {
    return !this.busy && this.frozen <= 0 && this.alive;
  }

  /** One frame of the fighter, driven by its buttons. Returns events for sound/fx. */
  update(buttons, foe) {
    const events = [];
    if (this.state === 'ko' || this.state === 'win') {
      this.stateT++;
      return events;
    }
    if (this.flash > 0) this.flash--;
    if (this.frozen > 0) {
      this.frozen--;
      this.vx = 0;
      this.applyPhysics();
      return events;
    }

    // Buffer an attack pressed while busy or airborne: it comes out the
    // moment the fighter is free again, instead of being dropped.
    const pressedKind = buttons.punch ? 'jab' : buttons.kick ? 'kick' : buttons.special ? 'special' : null;
    if (pressedKind && (!this.canAct() || !this.onGround)) {
      this.buffer = { kind: pressedKind, t: 0 };
    }
    if (this.buffer) {
      this.buffer.t++;
      if (this.buffer.t > 10) this.buffer = null;
    }

    // Face the foe while free.
    if (!this.busy) this.facing = foe.x >= this.x ? 1 : -1;

    if (this.state === 'hit' || this.state === 'blockstun') {
      this.stateT++;
      const stun = this.state === 'hit' ? 16 : 10;
      if (this.stateT >= stun) {
        this.state = 'idle';
        this.stateT = 0;
      }
      this.applyPhysics();
      return events;
    }

    if (this.state === 'attack') {
      this.attackT++;
      this.stateT++;
      const def = this.attack.def;
      const total = def.startup + def.active + def.recovery;
      if (this.attack.kind === 'dash' && this.attackT <= def.startup + def.active) {
        this.vx = this.facing * 11;
      } else if (this.attack.kind !== 'dash') {
        this.vx = 0;
      }
      if (this.attackT >= total) {
        this.state = 'idle';
        this.stateT = 0;
        this.attack = null;
        this.vx = 0;
      }
      this.applyPhysics();
      return events;
    }

    // Free states: move, jump, block, start attacks.
    const speed = this.char.speed;
    let move = 0;
    if (buttons.left) move -= 1;
    if (buttons.right) move += 1;

    if (buttons.down && this.onGround) {
      if (this.state !== 'block') {
        this.state = 'block';
        this.stateT = 0;
      }
      this.vx = 0;
    } else {
      if (this.state === 'block') {
        this.state = 'idle';
        this.stateT = 0;
      }
      if (move !== 0) {
        this.state = 'walk';
        this.walkPhase += 0.22;
        // Never walk off the stage or through the foe.
        const next = this.x + move * speed;
        const gap = 46;
        const blockedByFoe = foe.alive && Math.abs(next - foe.x) < gap && Math.abs(this.y - foe.y) < 90;
        if (!blockedByFoe && next > STAGE_LEFT && next < STAGE_RIGHT) this.x = next;
      } else if (this.state === 'walk') {
        this.state = 'idle';
        this.stateT = 0;
      }
      if (buttons.up && this.onGround) {
        this.vy = -this.char.jump;
        this.onGround = false;
        this.state = 'jump';
        this.stateT = 0;
        events.push('jump');
      }
    }

    if (this.onGround && !this.busy) {
      const wantPunch = buttons.punch || this.buffer?.kind === 'jab';
      const wantKick = buttons.kick || this.buffer?.kind === 'kick';
      const wantSpecial = buttons.special || this.buffer?.kind === 'special';
      if (wantPunch) {
        this.startAttack('jab');
        events.push('swing');
        this.buffer = null;
      } else if (wantKick) {
        this.startAttack('kick');
        events.push('swing');
        this.buffer = null;
      } else if (wantSpecial && this.meter >= this.char.specialCost) {
        events.push('special');
        this.buffer = null;
      } else if (wantSpecial) {
        this.buffer = null; // not enough meter: drop the buffered special
      }
    }

    this.stateT++;
    this.applyPhysics();
    return events;
  }

  applyPhysics() {
    if (!this.onGround) {
      this.vy += 0.55;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateT = 0;
        }
      }
    }
    this.x += this.vx;
    if (this.state !== 'attack' || this.attack?.kind !== 'dash') {
      this.vx *= 0.7;
      if (Math.abs(this.vx) < 0.1) this.vx = 0;
    }
    if (this.x < STAGE_LEFT) this.x = STAGE_LEFT;
    if (this.x > STAGE_RIGHT) this.x = STAGE_RIGHT;
  }

  /** Take a hit. Returns 'blocked' | 'hit' | 'ko'. */
  takeHit(damage, knock, attacker) {
    if (!this.alive) return 'hit';
    const facingAttacker = (attacker.x < this.x ? -1 : 1) === this.facing;
    if (this.blocking && facingAttacker && this.onGround) {
      this.hp = Math.max(1, this.hp - 1); // chip damage, never a block KO
      this.state = 'blockstun';
      this.stateT = 0;
      this.vx = (this.x < attacker.x ? -1 : 1) * knock * 0.4;
      this.gainMeter(2);
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - damage);
    this.flash = 6;
    this.vx = (this.x < attacker.x ? -1 : 1) * knock;
    this.gainMeter(5);
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.koLaid = true;
      return 'ko';
    }
    this.state = 'hit';
    this.stateT = 0;
    return 'hit';
  }

  gainMeter(n) {
    this.meter = Math.min(100, this.meter + n);
  }

  spendMeter(n) {
    this.meter = Math.max(0, this.meter - n);
  }

  freeze(frames) {
    this.frozen = frames;
  }

  winPose() {
    this.state = 'win';
    this.stateT = 0;
    this.vx = 0;
  }
}

/** Damage for a move kind, from the attacker's character stats. */
export function moveDamage(fighter, kind) {
  if (kind === 'jab') return fighter.char.jabDamage;
  if (kind === 'kick') return fighter.char.kickDamage;
  if (kind === 'dash') return 12;
  return 0;
}

/** Do two boxes overlap? */
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
