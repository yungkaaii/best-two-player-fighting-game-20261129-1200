// Ember Clash — keyboard input.
// One keyboard, two players, no conflicts: each player owns a disjoint set of
// key codes, and the state is a plain set of currently-held codes read fresh
// every frame, so both players pressing at once just works.

const GAME_CODES = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'Comma', 'Period', 'Slash',
  'Enter', 'Escape', 'KeyC', 'KeyM', 'Space',
]);

/** P1 (left side): WASD to move, F punch, G kick, H special. */
export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  punch: 'KeyF',
  kick: 'KeyG',
  special: 'KeyH',
};

/** P2 (right side): arrows to move, comma punch, period kick, slash special. */
export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  punch: 'Comma',
  kick: 'Period',
  special: 'Slash',
};

/** Live keyboard state: held codes, plus edge-triggered presses. */
export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.onKeyDown = null;
    this.onKeyUp = null;
    window.addEventListener('keydown', (e) => {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (this.onKeyDown) this.onKeyDown(e.code);
      }
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      if (this.onKeyUp) this.onKeyUp(e.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
      this.pressed.clear();
    });
  }

  isDown(code) {
    return this.held.has(code);
  }

  /** True only on the frame the key went down; consumed at end of frame. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Call once per frame, after the game has read the presses. */
  endFrame() {
    this.pressed.clear();
  }
}

/** One player's held movement/action buttons, read from a key map. */
export function readPlayerButtons(keyboard, map) {
  return {
    left: keyboard.isDown(map.left),
    right: keyboard.isDown(map.right),
    up: keyboard.isDown(map.up),
    down: keyboard.isDown(map.down),
    punch: keyboard.wasPressed(map.punch),
    kick: keyboard.wasPressed(map.kick),
    special: keyboard.wasPressed(map.special),
    blocking: keyboard.isDown(map.down),
  };
}
