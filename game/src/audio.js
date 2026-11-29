// Ember Clash — sound, synthesized live with WebAudio.
// No audio files: every punch, bell and bass note is an oscillator or a
// noise buffer built in code, so the game loads nothing over the network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicOn = true;
    this.musicTimer = null;
    this.step = 0;
  }

  /** Call from a user gesture; browsers need one before audio may start. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startMusic();
  }

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const t = this.now();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx) return;
    const t = this.now();
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  punch() {
    this.noise(0.09, 0.5, 900);
    this.tone(140, 0.12, 'sine', 0.6, 55);
  }

  kick() {
    this.noise(0.12, 0.55, 600);
    this.tone(100, 0.16, 'sine', 0.7, 40);
  }

  block() {
    this.tone(1250, 0.06, 'square', 0.16, 900);
    this.noise(0.05, 0.2, 4000);
  }

  swing() {
    this.noise(0.07, 0.14, 1800);
  }

  jump() {
    this.tone(280, 0.14, 'sine', 0.18, 620);
  }

  special() {
    this.tone(220, 0.35, 'sawtooth', 0.22, 880);
    this.noise(0.3, 0.2, 2400);
  }

  freeze() {
    this.tone(1400, 0.4, 'triangle', 0.2, 300);
    this.tone(2100, 0.3, 'sine', 0.12, 500);
  }

  ko() {
    this.noise(0.5, 0.7, 500);
    this.tone(90, 0.5, 'sine', 0.8, 28);
  }

  bell() {
    this.tone(1180, 0.5, 'triangle', 0.3);
    this.tone(1560, 0.7, 'triangle', 0.22);
  }

  ui() {
    this.tone(700, 0.06, 'square', 0.12, 900);
  }

  select() {
    this.tone(520, 0.09, 'square', 0.16, 780);
    this.tone(1040, 0.12, 'square', 0.1, 1040);
  }

  /** A quiet 112 BPM loop: a bass line, a kick and a hat, on a timer. */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bassNotes = [55, 55, 65.4, 49, 55, 55, 73.4, 82.4]; // A1 A1 C2 G1 A1 A1 D2 E2
    const stepDur = 60 / 112 / 2; // eighth notes
    this.musicTimer = window.setInterval(() => {
      if (!this.musicOn || !this.ctx || this.ctx.state !== 'running') return;
      const note = bassNotes[this.step % bassNotes.length];
      this.tone(note, stepDur * 0.9, 'triangle', 0.16);
      if (this.step % 2 === 0) this.tone(120, 0.1, 'sine', 0.35, 45); // kick
      if (this.step % 2 === 1) this.noise(0.03, 0.05, 7000); // hat
      this.step++;
    }, stepDur * 1000);
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    return this.musicOn;
  }
}
