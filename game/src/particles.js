// Ember Clash — particles: hit sparks, dust, embers and KO bursts.
// Pure canvas shapes, spawned by the fight and stepped every frame.

export class Particles {
  constructor() {
    this.list = [];
  }

  spark(x, y, color, n = 10, speed = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.list.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 1,
        life: 14 + Math.random() * 10,
        max: 24,
        color,
        size: 2 + Math.random() * 2,
      });
    }
  }

  dust(x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        kind: 'dust',
        x: x + (Math.random() - 0.5) * 30,
        y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 2,
        vy: -0.5 - Math.random(),
        life: 20 + Math.random() * 12,
        max: 32,
        color: '#8a7a8c',
        size: 4 + Math.random() * 5,
      });
    }
  }

  burst(x, y, color, n = 34) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 8;
      this.list.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 2,
        life: 22 + Math.random() * 22,
        max: 44,
        color: Math.random() < 0.5 ? color : '#ffffff',
        size: 2 + Math.random() * 3,
      });
    }
  }

  ring(x, y, color) {
    this.list.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 18, max: 18, color, size: 6 });
  }

  update() {
    for (const p of this.list) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'spark') p.vy += 0.25;
      if (p.kind === 'dust') {
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.size += 0.4;
      }
      if (p.kind === 'ring') p.size += 9;
      p.life--;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
        ctx.stroke();
      } else if (p.kind === 'dust') {
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
}
