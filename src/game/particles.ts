export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}
export interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export function burst(
  particles: Particle[],
  x: number,
  y: number,
  color = '#ed5037',
  count = 18
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 230;
    const life = 0.25 + Math.random() * 0.4;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life,
      maxLife: life,
      color,
    });
  }
}

export function updateEffects(
  particles: Particle[],
  texts: FloatingText[],
  dt: number
) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = texts.length - 1; i >= 0; i--) {
    texts[i].life -= dt;
    texts[i].y -= 35 * dt;
    if (texts[i].life <= 0) texts.splice(i, 1);
  }
}

export function drawEffects(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  texts: FloatingText[]
) {
  for (const p of particles) {
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
    ctx.stroke();
  }
  for (const t of texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.font = 'italic 900 27px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#f6f3e9';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}
