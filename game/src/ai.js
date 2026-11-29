// Ember Clash — a simple fighting-game brain.
// Used for the title-screen attract demo and for a CPU second player. It
// reads the same buttons a human would press: approach, keep spacing, block
// sometimes, punish whiffs, spend meter on a special when in range.

export class FighterAI {
  constructor() {
    this.thinkT = 0;
    this.plan = 'approach';
    this.planT = 0;
    this.blockUntil = 0;
  }

  /** Buttons for `me` against `foe`, one frame at a time. */
  decide(me, foe, frame) {
    const out = {
      left: false, right: false, up: false, down: false,
      punch: false, kick: false, special: false, blocking: false,
    };
    if (!me.alive || me.frozen > 0) return out;
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = foe.x > me.x ? 'left' : 'right';

    this.thinkT--;
    if (this.thinkT <= 0) {
      this.thinkT = 12 + Math.floor(Math.random() * 14);
      const roll = Math.random();
      if (foe.state === 'attack' && dist < 130 && roll < 0.55) {
        this.plan = 'block';
        this.planT = 14 + Math.floor(Math.random() * 12);
      } else if (dist > 120) {
        this.plan = 'approach';
        this.planT = 30;
      } else if (roll < 0.45) {
        this.plan = 'attack';
        this.planT = 10;
      } else if (roll < 0.6) {
        this.plan = 'retreat';
        this.planT = 16;
      } else {
        this.plan = 'approach';
        this.planT = 20;
      }
      if (Math.random() < 0.08 && me.onGround) {
        out.up = true;
      }
    }
    if (this.planT > 0) this.planT--;

    if (this.plan === 'block') {
      out.down = true;
      out.blocking = true;
      return out;
    }
    if (this.plan === 'approach') {
      out[toward] = true;
      if (dist < 95 && me.onGround && me.canAct()) {
        out.punch = Math.random() < 0.6;
        out.kick = !out.punch && Math.random() < 0.5;
      }
    } else if (this.plan === 'retreat') {
      out[away] = true;
    } else if (this.plan === 'attack') {
      if (dist < 95 && me.onGround && me.canAct()) {
        if (me.meter >= me.char.specialCost && Math.random() < 0.25) out.special = true;
        else if (dist < 62) out.punch = Math.random() < 0.7;
        else out.kick = Math.random() < 0.7;
      } else {
        out[toward] = true;
      }
    }

    // Occasionally jump in from mid-range.
    if (dist > 150 && dist < 260 && Math.random() < 0.02 && me.onGround) {
      out.up = true;
      out[toward] = true;
    }
    return out;
  }
}
