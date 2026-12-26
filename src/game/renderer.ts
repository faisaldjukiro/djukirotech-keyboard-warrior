import { ARENA_HEIGHT, ARENA_WIDTH, FLOOR_Y, PLAYER_X } from './engine';
import type { Enemy, GameEngine } from './engine';
import type { WordMode } from '../data/words';
import { drawBoxer, drawStickman } from './stickman';
import { drawEffects } from './particles';
import { drawProjectiles } from './projectiles';
import { BOXING_WINDUP, DODGE_WARNING, SHOOTING_WINDUP } from './motion';
import { layoutBoxingLabels } from './labels';
import type { BoxingLabelLayout } from './labels';

function label(
  ctx: CanvasRenderingContext2D,
  enemy: Enemy,
  active: boolean,
  time: number,
  boxing = false,
  queued = false,
  maxWidth = ARENA_WIDTH - 40,
  casting = false,
  mode: WordMode = 'netizen',
  boxingLayout?: BoxingLabelLayout
) {
  const boss = enemy.kind === 'boss';
  if (boxing && !boxingLayout) return;
  let fontSize = boss ? 16 : 20;
  ctx.font = `700 ${fontSize}px "Courier New", monospace`;
  fontSize = Math.min(
    fontSize,
    (fontSize * (maxWidth - 28)) /
      Math.max(1, ctx.measureText(enemy.word).width)
  );
  fontSize = boxingLayout?.fontSize ?? fontSize;
  ctx.font = `700 ${fontSize}px "Courier New", monospace`;
  const textWidth = ctx.measureText(enemy.word).width;
  const width = boxingLayout?.width ?? textWidth + 28;
  const height = boxingLayout?.height ?? 42;
  const left =
    boxingLayout?.left ??
    Math.min(ARENA_WIDTH - width - 16, Math.max(20, enemy.x - width / 2));
  const top = boxingLayout?.top ?? enemy.y - (boss ? 232 : 169);
  const lines = boxingLayout?.lines ?? [{ text: enemy.word, start: 0 }];
  const error = enemy.errorUntil > time;
  const ink = error ? '#ed5037' : '#292b27';
  ctx.fillStyle = active ? '#e6ebd9' : '#faf8f0';
  ctx.strokeStyle = active ? '#57704b' : boss ? '#ed5037' : ink;
  ctx.lineWidth = active ? 2.5 : 1.7;
  ctx.fillRect(left + 3, top + 4, width, height);
  ctx.fillStyle = active ? '#e6ebd9' : '#faf8f0';
  ctx.strokeRect(left + 3, top + 4, width, height);
  ctx.fillRect(left, top, width, height);
  ctx.strokeRect(left, top, width, height);
  ctx.textAlign = 'left';
  for (const [row, line] of lines.entries())
    for (let i = 0; i < line.text.length; i++) {
      const letterX = left + 14 + ctx.measureText(line.text.slice(0, i)).width;
      const baseline =
        top +
        (boxingLayout ? 8 + fontSize + row * boxingLayout.lineHeight : 28);
      const index = line.start + i;
      ctx.fillStyle = index < enemy.progress ? '#65804d' : ink;
      ctx.fillText(line.text[i], letterX, baseline);
      if (active && index === enemy.progress) {
        ctx.strokeStyle = error ? '#ed5037' : '#57704b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(letterX, baseline + 5);
        ctx.lineTo(letterX + fontSize * 0.6, baseline + 5);
        ctx.stroke();
      }
    }
  ctx.fillStyle = active ? '#57704b' : boss ? '#ed5037' : '#77786c';
  ctx.font = '700 10px "Courier New", monospace';
  ctx.textAlign = 'center';
  const warningDuration = boxing ? BOXING_WINDUP : SHOOTING_WINDUP;
  const warning =
    !casting &&
    !queued &&
    !enemy.finishing &&
    (enemy.counterPending !== undefined ||
      (enemy.attackTimer ?? 10) <= warningDuration);
  const danger =
    boxing &&
    enemy.counterPending !== undefined &&
    enemy.counterPending <= DODGE_WARNING;
  const enemyLabel =
    mode === 'developer'
      ? boss
        ? 'BUG PRODUKSI'
        : enemy.kind === 'spamBot'
          ? 'BOT CI'
          : 'BUG LIAR'
      : boss
        ? 'ADMIN JULID'
        : enemy.kind === 'spamBot'
          ? 'BOT SPAM'
          : 'NETIZEN';
  if (warning) {
    ctx.fillStyle = '#d9b7a9';
    ctx.fillRect(left + width / 2 - 42, top - 29, 84, 4);
    ctx.fillStyle = '#b74430';
    const progress =
      enemy.counterPending !== undefined
        ? 1
        : 1 -
          Math.max(0, enemy.attackTimer ?? warningDuration) / warningDuration;
    ctx.fillRect(left + width / 2 - 42, top - 29, 84 * progress, 4);
  }
  ctx.fillText(
    casting
      ? 'SERANGAN DITAHAN'
      : enemy.finishing
        ? boxing
          ? 'PUKULAN KO!'
          : 'PELURU TERAKHIR MELUNCUR!'
        : queued
          ? 'MENUNGGU GILIRAN'
          : danger
            ? '↓ HINDARI SEKARANG!'
            : warning
              ? boxing
                ? 'ANCANG-ANCANG · SIAP MENGELAK!'
                : 'MEMBIDIK · SIAP MENGHINDAR!'
              : active
                ? '↓ TARGET TERKUNCI'
                : enemyLabel,
    left + width / 2,
    top - 10,
    boxing ? (queued ? 124 : 320) : ARENA_WIDTH - 40
  );
  ctx.strokeStyle = '#b7b7a9';
  ctx.lineWidth = 1;
  const lineEnd = boxing ? enemy.y - (boss ? 170 : 120) : top + 60;
  if (lineEnd > top + height + 5) {
    const anchorX = boxing
      ? Math.min(left + width - 8, Math.max(left + 8, enemy.x))
      : enemy.x;
    ctx.beginPath();
    ctx.moveTo(anchorX, top + height + 5);
    ctx.lineTo(enemy.x, lineEnd);
    ctx.stroke();
  }
}

export function renderArena(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  time: number
) {
  const ready = engine.status === 'ready';
  const boxing = engine.combatStyle === 'boxing';
  const playerX = ready ? PLAYER_X : engine.playerX;
  ctx.clearRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.save();
  if (
    engine.shake > 0 &&
    engine.status === 'playing' &&
    !engine.ultimateCasting
  )
    ctx.translate(
      (Math.random() - 0.5) * engine.shake,
      (Math.random() - 0.5) * engine.shake
    );

  // Garis perspektif dan arsiran memberi nuansa arena di atas kertas.
  ctx.strokeStyle = '#deded1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y + 14);
  ctx.lineTo(ARENA_WIDTH, FLOOR_Y + 14);
  ctx.stroke();
  ctx.strokeStyle = '#b9bbae';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(60, FLOOR_Y + 3);
  ctx.lineTo(1210, FLOOR_Y + 3);
  ctx.stroke();
  ctx.strokeStyle = '#d7d8ca';
  ctx.lineWidth = 1;
  for (let x = 68; x < 1220; x += 23) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y + 22);
    ctx.lineTo(x - 12, FLOOR_Y + 32);
    ctx.stroke();
  }
  if (boxing) {
    ctx.save();
    ctx.strokeStyle = '#b56c552f';
    ctx.lineWidth = 2;
    for (const ropeY of [FLOOR_Y - 130, FLOOR_Y - 87, FLOOR_Y - 44]) {
      ctx.beginPath();
      ctx.moveTo(300, ropeY);
      ctx.lineTo(1010, ropeY);
      ctx.stroke();
    }
    ctx.strokeStyle = '#868c754a';
    ctx.lineWidth = 7;
    for (const postX of [300, 1010]) {
      ctx.beginPath();
      ctx.moveTo(postX, FLOOR_Y - 148);
      ctx.lineTo(postX, FLOOR_Y + 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#8f967a';
    ctx.font = '700 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      'RING ADU KETIK · KETIK CEPAT, PUKUL DULUAN',
      640,
      FLOOR_Y + 58
    );
    ctx.restore();
  } else {
    ctx.setLineDash([4, 7]);
    ctx.strokeStyle = '#d9b7a9';
    ctx.beginPath();
    ctx.moveTo(PLAYER_X + 62, 111);
    ctx.lineTo(PLAYER_X + 62, FLOOR_Y + 39);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#a7a89a';
    ctx.textAlign = 'center';
    ctx.font = '700 10px "Courier New", monospace';
    ctx.fillText('POSISI PEMAIN', PLAYER_X + 62, FLOOR_Y + 57);
  }

  ctx.save();
  ctx.translate(
    playerX - 27,
    FLOOR_Y - 176 - (ready ? 0 : engine.playerMotion.lift)
  );
  ctx.rotate(-0.08);
  ctx.fillStyle = '#ed5037';
  ctx.font = 'italic 700 13px "Courier New", monospace';
  ctx.fillText('KAMU!', 0, 0);
  ctx.strokeStyle = '#ed5037';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(5, 10);
  ctx.quadraticCurveTo(21, 22, 14, 36);
  ctx.lineTo(9, 29);
  ctx.moveTo(14, 36);
  ctx.lineTo(21, 30);
  ctx.stroke();
  ctx.restore();
  const playerOptions = {
    x: playerX,
    y: FLOOR_Y,
    time,
    player: true,
    pose: ready ? ('IDLE' as const) : engine.pose,
    timer: engine.poseTimer,
    hand: engine.punchHand,
    dodgeTimer: ready ? 0 : engine.dodgeTimer,
    dodgeStyle: engine.dodgeStyle,
  };
  if (boxing) drawBoxer(ctx, playerOptions);
  else drawStickman(ctx, playerOptions);

  const preview: Enemy[] = [
    {
      id: -1,
      kind: 'netizen',
      word: engine.mode === 'netizen' ? 'JULID' : 'ERROR',
      progress: 0,
      x: 880,
      y: FLOOR_Y - 15,
      speed: 0,
      phase: 1,
      errorUntil: 0,
    },
    {
      id: -2,
      kind: 'spamBot',
      word: engine.mode === 'netizen' ? 'CEK BIO' : 'SERVER DOWN',
      progress: 0,
      x: 1120,
      y: FLOOR_Y + 18,
      speed: 0,
      phase: 3,
      errorUntil: 0,
    },
  ];
  if (engine.battleMode === 'duel') preview.splice(1);
  const enemies = ready ? preview : engine.enemies;
  const boxingFrontId = boxing
    ? [...enemies].sort((a, b) => a.x - b.x)[0]?.id
    : undefined;
  const boxingLabels = boxing
    ? layoutBoxingLabels(enemies, ARENA_WIDTH, (text, size) => {
        ctx.font = `700 ${size}px "Courier New", monospace`;
        return ctx.measureText(text).width;
      })
    : undefined;

  for (const enemy of [...enemies].sort((a, b) => a.y - b.y)) {
    const warningDuration = boxing ? BOXING_WINDUP : SHOOTING_WINDUP;
    const windup = Math.max(
      0,
      Math.min(1, 1 - (enemy.attackTimer ?? warningDuration) / warningDuration)
    );
    const enemyOptions = {
      x: enemy.x,
      y: enemy.y,
      time,
      phase: enemy.phase,
      boss: enemy.kind === 'boss',
      bot: enemy.kind === 'spamBot',
      walkPhase: boxing ? (ready ? time * 5 : enemy.walkPhase) : 0,
      moveBlend: boxing ? (ready ? 0.5 : enemy.moveBlend) : 0,
      windup,
    };
    if (boxing)
      drawBoxer(ctx, {
        ...enemyOptions,
        pose:
          (enemy.punchTimer ?? 0) > 0
            ? 'TYPING_JAB'
            : (enemy.hitTimer ?? 0) > 0
              ? 'HURT'
              : (enemy.attackTimer ?? 10) <= BOXING_WINDUP
                ? 'WINDUP'
                : 'IDLE',
        timer: (enemy.punchTimer ?? 0) > 0 ? enemy.punchTimer : enemy.hitTimer,
        hand: enemy.id % 2,
      });
    else {
      drawStickman(ctx, {
        ...enemyOptions,
        pose:
          (enemy.fireTimer ?? 0) > 0
            ? 'TYPING_JAB'
            : (enemy.hitTimer ?? 0) > 0
              ? 'HURT'
              : (enemy.attackTimer ?? 10) <= SHOOTING_WINDUP
                ? 'WINDUP'
                : 'IDLE',
        timer: (enemy.fireTimer ?? 0) > 0 ? enemy.fireTimer : enemy.hitTimer,
      });
      if (
        !ready &&
        !enemy.finishing &&
        (enemy.attackTimer ?? 10) <= SHOOTING_WINDUP
      ) {
        const scale = enemy.kind === 'boss' ? 1.4 : 1;
        ctx.save();
        ctx.strokeStyle = '#b74430';
        ctx.globalAlpha = 0.18 + Math.sin(time * 18) * 0.08;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 8]);
        ctx.beginPath();
        ctx.moveTo(enemy.x - 96 * scale, enemy.y - 73 * scale);
        ctx.lineTo(PLAYER_X, FLOOR_Y - 80);
        ctx.stroke();
        ctx.restore();
      }
      if (!ready && (enemy.fireTimer ?? 0) > 0.1) {
        const scale = enemy.kind === 'boss' ? 1.4 : 1;
        ctx.save();
        ctx.translate(enemy.x - 96 * scale, enemy.y - 73 * scale);
        ctx.fillStyle = '#86b4cf';
        ctx.strokeStyle = '#465d76';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-21, 0);
        ctx.lineTo(-6, -5);
        ctx.lineTo(-9, -15);
        ctx.lineTo(0, -7);
        ctx.lineTo(6, -12);
        ctx.lineTo(5, 9);
        ctx.lineTo(-10, 14);
        ctx.lineTo(-7, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    label(
      ctx,
      enemy,
      enemy.id === engine.targetId,
      engine.elapsed,
      boxing,
      boxing && enemy.id !== boxingFrontId,
      !boxing && engine.battleMode === 'horde' && enemy.kind !== 'boss'
        ? engine.rules.maxEnemies <= 3
          ? 200
          : 180
        : undefined,
      engine.ultimateCasting,
      engine.mode,
      boxingLabels?.get(enemy.id)
    );
  }
  if (!ready)
    for (const enemy of engine.defeatedEnemies) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, enemy.life * 2);
      ctx.translate(enemy.x, enemy.y - 50);
      ctx.rotate(enemy.angle);
      ctx.translate(0, 50);
      if (boxing)
        drawBoxer(ctx, {
          x: 0,
          y: 0,
          time,
          boss: enemy.kind === 'boss',
          bot: enemy.kind === 'spamBot',
        });
      else
        drawStickman(ctx, {
          x: 0,
          y: 0,
          time,
          boss: enemy.kind === 'boss',
          bot: enemy.kind === 'spamBot',
        });
      ctx.restore();
    }
  drawEffects(ctx, engine.particles, engine.texts);
  if (!ready && engine.ultimateTimer > 0) {
    const progress = 1 - engine.ultimateTimer / 0.9;
    ctx.save();
    ctx.globalAlpha = (1 - progress) * 0.6;
    ctx.fillStyle = '#f3cf7b';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    ctx.strokeStyle = '#b75c31';
    ctx.lineWidth = 8 * (1 - progress) + 2;
    for (const offset of [0, 90, 180]) {
      ctx.beginPath();
      ctx.ellipse(
        engine.playerX,
        FLOOR_Y - 60,
        30 + progress * 1500 + offset,
        60 + progress * 480 + offset / 3,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  if (!boxing && engine.status === 'playing' && engine.target) {
    const target = engine.target;
    ctx.strokeStyle = '#81946c';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 9]);
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(PLAYER_X + 70, FLOOR_Y - 60);
    ctx.lineTo(target.x - 32, target.y - 70);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  if (!ready && !boxing) {
    drawProjectiles(
      ctx,
      engine.projectiles,
      engine.muzzleFlash,
      engine.muzzle.x,
      engine.muzzle.y
    );
    drawProjectiles(ctx, engine.enemyProjectiles, 0, 0, 0);
  }
  if (!ready && engine.dodging) {
    ctx.fillStyle = '#4f7d83';
    ctx.textAlign = 'center';
    ctx.font = '700 11px "Courier New", monospace';
    ctx.fillText(
      engine.dodgeStyle === 'jump'
        ? 'MELONCAT!'
        : engine.dodgeStyle === 'duck'
          ? 'MERUNDUK!'
          : 'LANGKAH MUNDUR!',
      playerX + engine.playerMotion.offsetX,
      FLOOR_Y + 28
    );
  }
  ctx.restore();
}
