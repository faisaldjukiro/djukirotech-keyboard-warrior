import {
  ENEMY_PUNCH_DURATION,
  ENEMY_PUNCH_IMPACT,
  dodgeMotion,
  enemyPunchExtension,
} from './motion';
import type { DodgeStyle } from './motion';

export type Pose =
  'IDLE' | 'TYPING_JAB' | 'FINISHER_SMASH' | 'HURT' | 'KO' | 'WINDUP';
interface StickmanOptions {
  x: number;
  y: number;
  time: number;
  player?: boolean;
  boss?: boolean;
  bot?: boolean;
  pose?: Pose;
  phase?: number;
  timer?: number;
  hand?: number;
  walkPhase?: number;
  moveBlend?: number;
  dodgeTimer?: number;
  dodgeStyle?: DodgeStyle;
  windup?: number;
}
type Point = { x: number; y: number };

// Sendi siku/lutut mengikuti panjang kedua ruas, sehingga gerak tidak tampak seperti batang kaku.
export function bendJoint(
  start: Point,
  end: Point,
  upper: number,
  lower: number,
  bend = 1
): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const rawDistance = Math.hypot(dx, dy);
  const distance = Math.max(
    Math.abs(upper - lower) + 0.001,
    Math.min(upper + lower - 0.001, rawDistance)
  );
  const ux = rawDistance > 0 ? dx / rawDistance : 0;
  const uy = rawDistance > 0 ? dy / rawDistance : 1;
  const along =
    (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const perpendicular = Math.sqrt(Math.max(0, upper * upper - along * along));
  return {
    x: start.x + ux * along - uy * perpendicular * bend,
    y: start.y + uy * along + ux * perpendicular * bend,
  };
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  options: StickmanOptions,
  boxing: boolean
) {
  const {
    x,
    y,
    time,
    player = false,
    boss = false,
    bot = false,
    pose = 'IDLE',
    timer = 0,
    hand = 0,
    phase = 0,
    walkPhase = time * 6,
    moveBlend = player ? 0 : 1,
    dodgeTimer = 0,
    dodgeStyle = 'duck',
  } = options;
  const dodge = dodgeMotion(dodgeTimer, dodgeStyle);
  const attacking = pose === 'TYPING_JAB' || pose === 'FINISHER_SMASH';
  const duration = boxing
    ? player
      ? pose === 'FINISHER_SMASH'
        ? 0.3
        : 0.2
      : ENEMY_PUNCH_DURATION
    : player
      ? pose === 'FINISHER_SMASH'
        ? 0.3
        : 0.13
      : 0.18;
  const progress = Math.max(0, Math.min(1, 1 - timer / duration));
  const extension = attacking
    ? boxing && !player
      ? enemyPunchExtension(timer)
      : Math.sin(Math.PI * progress)
    : 0;
  const windup =
    pose === 'WINDUP'
      ? (options.windup ?? 1)
      : boxing &&
          !player &&
          attacking &&
          ENEMY_PUNCH_DURATION - timer < ENEMY_PUNCH_IMPACT
        ? 1 - extension
        : 0;
  const recoil = attacking && !boxing ? Math.exp(-progress * 5) : 0;
  const stride = walkPhase + phase;
  const breathing = Math.sin(time * 3 + phase);
  const weight = Math.sin(time * 2.1 + phase) * (boxing ? 3 : 1.5);
  const lunge = boxing
    ? extension * (pose === 'FINISHER_SMASH' ? 19 : 12) - windup * 7
    : -recoil * 5 - windup * 4;
  const hip: Point = {
    x: -4 + weight + lunge * 0.35,
    y:
      -42 +
      Math.abs(Math.sin(stride)) * moveBlend * 2 +
      breathing * 0.8 +
      dodge.drop * 0.6,
  };
  const shoulder: Point = {
    x: 3 + weight + lunge + dodge.lean,
    y: hip.y - 34 + breathing + dodge.drop * 0.4,
  };
  const head: Point = { x: shoulder.x + 4 - windup * 5, y: shoulder.y - 24 };
  const gloveColor = player ? '#ed5037' : boss ? '#424e55' : '#73876e';
  ctx.save();
  ctx.translate(x + dodge.offsetX, y);
  ctx.fillStyle = '#292b2718';
  ctx.beginPath();
  ctx.ellipse(
    0,
    3,
    34 + dodge.amount * 6 - dodge.lift * 0.12,
    6,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.translate(0, -dodge.lift);
  ctx.scale(player ? 1 : -1, 1);
  if (boss) ctx.scale(1.4, 1.4);
  if (pose === 'HURT') {
    const hurt = Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - timer / 0.45)));
    ctx.translate(-hurt * 12, 0);
    ctx.rotate(-hurt * 0.16);
  }
  if (pose === 'KO') {
    ctx.translate(-14, -7);
    ctx.rotate(-1.25);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = (points: Point[], color = '#292b27', width = 4.5) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach((point, index) =>
      index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)
    );
    ctx.stroke();
  };
  const limb = (
    start: Point,
    end: Point,
    upper: number,
    lower: number,
    bend: number,
    color?: string,
    width?: number
  ) =>
    line([start, bendJoint(start, end, upper, lower, bend), end], color, width);

  const feet = [0, Math.PI].map((offset, index) => {
    const cycle = stride + offset;
    const standingX = index === 0 ? -28 : 28;
    return {
      x:
        standingX * (1 - moveBlend) * (1 - dodge.lift / 400) +
        Math.sin(cycle) * 27 * moveBlend +
        (index === 1 ? lunge * 0.65 : -lunge * 0.12),
      y:
        -Math.max(0, Math.cos(cycle)) * 13 * moveBlend -
        (index === 0 ? extension * 3 : 0) -
        dodge.lift * (index ? 0.2 : 0.1),
    };
  });
  limb(hip, feet[0], 29, 31, -1, '#63665a', 4.2);
  limb(hip, feet[1], 29, 31, -1);
  for (const foot of feet)
    line(
      [
        { x: foot.x - 5, y: foot.y },
        { x: foot.x + 6, y: foot.y },
      ],
      '#292b27',
      4
    );
  ctx.strokeStyle = '#292b27';
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.quadraticCurveTo(
    hip.x - 4 + lunge * 0.4,
    hip.y - 21,
    shoulder.x,
    shoulder.y
  );
  ctx.stroke();

  if (boxing) {
    ctx.fillStyle = gloveColor;
    ctx.strokeStyle = '#292b27';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hip.x - 9, hip.y - 6);
    ctx.lineTo(hip.x + 8, hip.y - 5);
    ctx.lineTo(hip.x + 12, hip.y + 9);
    ctx.lineTo(hip.x - 13, hip.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#f8f5ec';
  ctx.strokeStyle = '#292b27';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  line(
    [
      { x: head.x + 8, y: head.y - 2 },
      { x: head.x + 12, y: head.y - 2 },
    ],
    '#292b27',
    2.3
  );
  line(
    [
      { x: head.x + 6, y: head.y + 8 },
      { x: head.x + 13, y: head.y + 7 },
    ],
    '#292b27',
    2
  );
  if (!player)
    line(
      [
        { x: head.x + 6, y: head.y - 7 },
        { x: head.x + 14, y: head.y - 4 },
      ],
      '#292b27',
      2
    );
  if (player) {
    line(
      [
        { x: head.x - 18, y: head.y - 6 },
        { x: head.x + 18, y: head.y - 6 },
      ],
      '#ed5037',
      6
    );
    line(
      [
        { x: head.x - 18, y: head.y - 6 },
        { x: head.x - 31 - moveBlend * 5, y: head.y + breathing * 3 },
        { x: head.x - 38, y: head.y - 3 + Math.sin(time * 8) * 3 },
      ],
      '#ed5037',
      2.5
    );
  }
  if (bot) {
    ctx.strokeStyle = '#73876e';
    ctx.lineWidth = 2;
    ctx.strokeRect(head.x - 23, head.y - 20, 46, 37);
    line(
      [
        { x: head.x, y: head.y - 20 },
        { x: head.x, y: head.y - 31 },
      ],
      '#73876e',
      2
    );
    ctx.fillStyle = '#73876e';
    ctx.beginPath();
    ctx.arc(head.x, head.y - 33, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (boss) {
    ctx.fillStyle = '#ed5037';
    ctx.strokeStyle = '#292b27';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(head.x - 20, head.y - 20);
    ctx.lineTo(head.x - 24, head.y - 38);
    ctx.lineTo(head.x - 8, head.y - 29);
    ctx.lineTo(head.x, head.y - 43);
    ctx.lineTo(head.x + 9, head.y - 29);
    ctx.lineTo(head.x + 24, head.y - 38);
    ctx.lineTo(head.x + 20, head.y - 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (boxing) {
    const fist = (front: boolean) => {
      const strikingHand = (front ? 0 : 1) === hand;
      const active = strikingHand ? extension : 0;
      const guard = front
        ? { x: shoulder.x + 30, y: shoulder.y - 11 }
        : { x: shoulder.x + 18, y: shoulder.y + 12 };
      if (strikingHand) {
        guard.x -= windup * 18;
        guard.y -= windup * 14;
      }
      const destination = {
        x: shoulder.x + 91,
        y: shoulder.y - (front ? 10 : 5),
      };
      const point = {
        x: guard.x + (destination.x - guard.x) * active,
        y: guard.y + (destination.y - guard.y) * active,
      };
      const start = {
        x: shoulder.x - (front ? 0 : 4),
        y: shoulder.y + (front ? 0 : 4),
      };
      limb(
        start,
        point,
        46,
        47,
        1,
        front ? '#292b27' : '#62665b',
        front ? 4.6 : 4.2
      );
      ctx.fillStyle = gloveColor;
      ctx.strokeStyle = '#292b27';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.roundRect(point.x - 11, point.y - 10, 24, 21, 7);
      ctx.fill();
      ctx.stroke();
      line(
        [
          { x: point.x - 6, y: point.y - 5 },
          { x: point.x + 3, y: point.y - 5 },
        ],
        '#fff5df',
        2
      );
    };
    fist(false);
    fist(true);
    if (extension > 0.45) {
      line(
        [
          { x: shoulder.x + 47, y: shoulder.y - 25 },
          { x: shoulder.x + 82, y: shoulder.y - 25 },
        ],
        '#ed5037',
        1.5
      );
      line(
        [
          { x: shoulder.x + 54, y: shoulder.y - 19 },
          { x: shoulder.x + 73, y: shoulder.y - 19 },
        ],
        '#ed5037',
        1
      );
    }
  } else {
    const keyboard = {
      x: 54 - recoil * 9 - windup * 14 + shoulder.x * 0.18,
      y: shoulder.y + 9 - windup * 5 + dodge.drop * 0.05,
    };
    limb(
      { x: shoulder.x - 3, y: shoulder.y + 3 },
      { x: keyboard.x - 11, y: keyboard.y + 7 },
      30,
      35,
      1,
      '#64685c',
      4
    );
    limb(shoulder, { x: keyboard.x + 9, y: keyboard.y - 1 }, 34, 36, 1);
    ctx.save();
    ctx.translate(keyboard.x, keyboard.y);
    ctx.rotate(-0.13 - recoil * 0.19);
    ctx.fillStyle = player ? '#e8dcae' : '#c9d1c1';
    ctx.strokeStyle = '#292b27';
    ctx.lineWidth = 2.5;
    ctx.fillRect(26, -5, 14, 9);
    ctx.strokeRect(26, -5, 14, 9);
    ctx.beginPath();
    ctx.roundRect(-26, -11, 54, 24, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#363b30';
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 7; col++)
        ctx.fillRect(-20 + col * 6.2, -6 + row * 7, 4, 4);
    ctx.restore();
  }

  if (dodge.amount > 0.35) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha *= dodge.amount * 0.6;
    line(
      [
        { x: -45, y: -53 },
        { x: -28, y: -53 },
      ],
      '#5e8796',
      1.5
    );
    line(
      [
        { x: -55, y: -44 },
        { x: -30, y: -44 },
      ],
      '#5e8796',
      1.5
    );
    ctx.globalAlpha = alpha;
  }
  ctx.restore();
}

export function drawBoxer(
  ctx: CanvasRenderingContext2D,
  options: StickmanOptions
) {
  drawCharacter(ctx, options, true);
}
export function drawStickman(
  ctx: CanvasRenderingContext2D,
  options: StickmanOptions
) {
  drawCharacter(ctx, options, false);
}
