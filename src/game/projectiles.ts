export interface Projectile {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  targetId: number;
  finisher: boolean;
  speed?: number;
  hostile?: boolean;
  passedPlayer?: boolean;
}

export function advanceProjectile(shot: Projectile, dt: number): boolean {
  const dx = shot.targetX - shot.x;
  const dy = shot.targetY - shot.y;
  const distance = Math.hypot(dx, dy);
  const step = (shot.speed ?? 1900) * dt;
  if (distance <= step) {
    shot.x = shot.targetX;
    shot.y = shot.targetY;
    return true;
  }
  shot.x += (dx / distance) * step;
  shot.y += (dy / distance) * step;
  return false;
}

export function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: Projectile[],
  flash: number,
  muzzleX: number,
  muzzleY: number
) {
  ctx.save();
  if (flash > 0) {
    ctx.save();
    ctx.translate(muzzleX, muzzleY);
    ctx.globalAlpha = Math.min(1, flash * 16);
    ctx.fillStyle = '#ffca45';
    ctx.strokeStyle = '#ee5036';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const radius = i % 2 ? 7 : 23;
      if (i === 0)
        ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  for (const shot of projectiles) {
    ctx.save();
    ctx.translate(shot.x, shot.y);
    ctx.rotate(Math.atan2(shot.targetY - shot.y, shot.targetX - shot.x));
    const length = shot.finisher ? 28 : 19;
    const height = shot.finisher ? 13 : 9;
    const trail = ctx.createLinearGradient(-110, 0, 0, 0);
    trail.addColorStop(
      0,
      shot.hostile ? 'rgba(70,102,146,0)' : 'rgba(237,80,55,0)'
    );
    trail.addColorStop(
      0.65,
      shot.hostile
        ? 'rgba(70,102,146,.35)'
        : shot.finisher
          ? 'rgba(237,80,55,.35)'
          : 'rgba(240,168,48,.3)'
    );
    trail.addColorStop(1, shot.hostile ? '#7facc3' : '#f5b937');
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-110, 0);
    ctx.lineTo(-length, -height / 2);
    ctx.lineTo(0, -height / 2);
    ctx.lineTo(0, height / 2);
    ctx.lineTo(-length, height / 2);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = shot.hostile ? '#72accd' : '#ffc44b';
    ctx.shadowBlur = shot.finisher ? 19 : 11;
    ctx.fillStyle = shot.hostile
      ? '#7099bd'
      : shot.finisher
        ? '#ed5037'
        : '#ffcc48';
    ctx.strokeStyle = '#352d22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-length, -height / 2, length + 6, height, height / 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff7da';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-length + 5, -height / 2 + 3);
    ctx.lineTo(-2, -height / 2 + 3);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
