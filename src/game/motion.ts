export const DODGE_DURATION = 0.52;
export const JUMP_DURATION = 0.72;
export const BOXING_WINDUP = 1.1;
export const ENEMY_PUNCH_DURATION = 0.9;
export const ENEMY_PUNCH_IMPACT = 0.6;
export const SHOOTING_WINDUP = 1.3;
export const DODGE_WARNING = 0.4;
export type DodgeStyle = 'duck' | 'backstep' | 'jump';
export function dodgeDuration(style: DodgeStyle) {
  return style === 'jump' ? JUMP_DURATION : DODGE_DURATION;
}

// The fist reaches full extension exactly when the engine applies the hit.
export function enemyPunchExtension(timer: number) {
  const elapsed = Math.max(
    0,
    Math.min(ENEMY_PUNCH_DURATION, ENEMY_PUNCH_DURATION - timer)
  );
  const progress =
    elapsed <= ENEMY_PUNCH_IMPACT
      ? elapsed / ENEMY_PUNCH_IMPACT
      : (ENEMY_PUNCH_DURATION - elapsed) /
        (ENEMY_PUNCH_DURATION - ENEMY_PUNCH_IMPACT);
  return progress * progress * (3 - 2 * progress);
}

export function dodgeMotion(timer: number, style: DodgeStyle) {
  const progress = Math.max(0, Math.min(1, 1 - timer / dodgeDuration(style)));
  const amount = timer > 0 ? Math.sin(progress * Math.PI) ** 0.65 : 0;
  return {
    amount,
    offsetX: (style === 'jump' ? 0 : style === 'backstep' ? -38 : -8) * amount,
    drop: (style === 'jump' ? 0 : style === 'duck' ? 46 : 43) * amount,
    lift: timer > 0 && style === 'jump' ? Math.sin(progress * Math.PI) * 94 : 0,
    lean: (style === 'jump' ? -7 : style === 'backstep' ? -23 : -14) * amount,
  };
}
