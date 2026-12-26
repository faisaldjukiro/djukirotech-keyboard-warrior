import {
  createWordQueues,
  DEVELOPER_HIT_EFFECTS,
  DEVELOPER_ULTIMATE_WORDS,
  HIT_EFFECTS,
} from '../data/words';
import type { EnemyKind, WordMode } from '../data/words';
import { getRecord, saveRecord } from '../utils/storage';
import { gameAudio } from './audio';
import { burst, updateEffects } from './particles';
import type { FloatingText, Particle } from './particles';
import type { Pose } from './stickman';
import { advanceProjectile } from './projectiles';
import type { Projectile } from './projectiles';
import { getLevel } from './levels';
import {
  BOXING_WINDUP,
  DODGE_WARNING,
  ENEMY_PUNCH_DURATION,
  ENEMY_PUNCH_IMPACT,
  SHOOTING_WINDUP,
  dodgeDuration,
  dodgeMotion,
} from './motion';
import type { DodgeStyle } from './motion';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 490;
export const MAX_LIVES = 5;
export const PLAYER_X = 176;
export const FLOOR_Y = 370;
export const MUZZLE_X = PLAYER_X + 96;
export const MUZZLE_Y = FLOOR_Y - 73;
export const BOX_PLAYER_X = 520;
export const BOX_CONTACT_X = 640;
export const ULTIMATE_WORDS = ['BADAI', 'GEMPUR', 'GELORA', 'HANTAM'];
export const ULTIMATE_CAST_DURATION = 8;
export type GameStatus =
  'ready' | 'playing' | 'paused' | 'over' | 'levelComplete';
export type BattleMode = 'duel' | 'horde';
export type CombatStyle = 'shooting' | 'boxing';
export interface Enemy {
  id: number;
  kind: EnemyKind;
  word: string;
  progress: number;
  x: number;
  y: number;
  speed: number;
  phase: number;
  errorUntil: number;
  finishing?: boolean;
  attackTimer?: number;
  punchTimer?: number;
  hitTimer?: number;
  counterPending?: number;
  fireTimer?: number;
  walkPhase?: number;
  moveBlend?: number;
  shootingSlot?: number;
}
export interface MeleeStrike {
  targetId: number;
  remaining: number;
  finisher: boolean;
}
export interface DefeatedEnemy {
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
}
export interface GameSnapshot {
  status: GameStatus;
  mode: WordMode;
  battleMode: BattleMode;
  combatStyle: CombatStyle;
  score: number;
  record: number;
  lives: number;
  combo: number;
  bestCombo: number;
  kills: number;
  elapsed: number;
  wpm: number;
  accuracy: number;
  correct: number;
  pressed: number;
  level: number;
  targetWord: string;
  targetProgress: number;
  muted: boolean;
  newRecord: boolean;
  counterIn: number | null;
  boxingWarning: boolean;
  boxingDanger: boolean;
  levelTitle: string;
  levelGoal: number;
  levelKills: number;
  levelElapsed: number;
  dodging: boolean;
  dodgeStyle: DodgeStyle;
  queuedDodge: DodgeStyle | null;
  dodges: number;
  incomingShots: number;
  incomingDanger: boolean;
  shootingWarning: boolean;
  ultimateCharge: number;
  ultimateReady: boolean;
  ultimateCasting: boolean;
  ultimateWord: string;
  ultimateProgress: number;
  ultimateError: boolean;
  ultimateTimeLeft: number;
  ultimateTimedOut: boolean;
}

export class GameEngine {
  status: GameStatus = 'ready';
  mode: WordMode = 'netizen';
  battleMode: BattleMode = 'duel';
  combatStyle: CombatStyle = 'shooting';
  score = 0;
  record = getRecord();
  lives = MAX_LIVES;
  combo = 1;
  bestCombo = 1;
  kills = 0;
  elapsed = 0;
  correct = 0;
  pressed = 0;
  cleanWords = 0;
  targetId: number | null = null;
  enemies: Enemy[] = [];
  defeatedEnemies: DefeatedEnemy[] = [];
  particles: Particle[] = [];
  projectiles: Projectile[] = [];
  enemyProjectiles: Projectile[] = [];
  dodgeTimer = 0;
  queuedDodge: DodgeStyle | null = null;
  dodgeStyle: DodgeStyle = 'duck';
  dodges = 0;
  ultimateCharge = 100;
  ultimateCasting = false;
  ultimateProgress = 0;
  ultimateUses = 0;
  ultimateTimer = 0;
  ultimateErrorUntil = 0;
  ultimateTimeLeft = 0;
  ultimateTimedOut = false;
  private hurtImmunity = 0;
  muzzleFlash = 0;
  meleeStrikes: MeleeStrike[] = [];
  punchHand = 0;
  texts: FloatingText[] = [];
  shake = 0;
  pose: Pose = 'IDLE';
  poseTimer = 0;
  newRecord = false;
  level = 1;
  levelKills = 0;
  levelElapsed = 0;
  private clearTimer = 0;
  private queues = createWordQueues('netizen');
  private spawnTimer = 0;
  private nextId = 1;
  private spawnCount = 0;
  private hudTimer = 0;
  onChange: (() => void) | null = null;

  get rules() {
    return getLevel(this.level);
  }
  get target() {
    return this.enemies.find((enemy) => enemy.id === this.targetId);
  }
  get playerX() {
    return this.combatStyle === 'boxing' ? BOX_PLAYER_X : PLAYER_X;
  }
  get dodging() {
    return this.dodgeTimer > 0;
  }
  get playerMotion() {
    return dodgeMotion(this.dodgeTimer, this.dodgeStyle);
  }
  get muzzle() {
    const motion = this.playerMotion;
    return {
      x: MUZZLE_X + motion.offsetX,
      y: MUZZLE_Y + motion.drop - motion.lift,
    };
  }
  get ultimateWord() {
    const words =
      this.mode === 'developer' ? DEVELOPER_ULTIMATE_WORDS : ULTIMATE_WORDS;
    return words[this.ultimateUses % words.length];
  }
  get ultimateReady() {
    return this.ultimateCharge >= 100;
  }
  get boxingOpponent() {
    return [...this.enemies].sort((a, b) => a.x - b.x)[0];
  }
  boxingContact(enemy: Enemy) {
    return BOX_CONTACT_X + (enemy.kind === 'boss' ? 20 : 0);
  }
  private attackDelay(enemy: Enemy) {
    return (
      Math.max(2.8, 1.8 + enemy.word.length * 0.36) / this.rules.counterSpeed
    );
  }
  get snapshot(): GameSnapshot {
    return {
      status: this.status,
      mode: this.mode,
      battleMode: this.battleMode,
      combatStyle: this.combatStyle,
      score: this.score,
      record: this.record,
      lives: this.lives,
      combo: this.combo,
      bestCombo: this.bestCombo,
      kills: this.kills,
      elapsed: this.elapsed,
      wpm:
        this.elapsed > 0 ? Math.round((this.correct * 12) / this.elapsed) : 0,
      accuracy: this.pressed
        ? Math.round((this.correct / this.pressed) * 100)
        : 100,
      correct: this.correct,
      pressed: this.pressed,
      level: this.level,
      levelTitle: this.rules.title,
      levelGoal: this.rules.goal,
      levelKills: this.levelKills,
      levelElapsed: this.levelElapsed,
      targetWord: this.target?.word ?? '',
      targetProgress: this.target?.progress ?? 0,
      muted: gameAudio.muted,
      newRecord: this.newRecord,
      dodging: this.dodging,
      dodgeStyle: this.dodgeStyle,
      queuedDodge: this.queuedDodge,
      dodges: this.dodges,
      ultimateCharge: this.ultimateCharge,
      ultimateReady: this.ultimateReady,
      ultimateCasting: this.ultimateCasting,
      ultimateWord: this.ultimateWord,
      ultimateProgress: this.ultimateProgress,
      ultimateError: this.ultimateErrorUntil > this.elapsed,
      ultimateTimeLeft: this.ultimateTimeLeft,
      ultimateTimedOut: this.ultimateTimedOut,
      incomingShots: this.enemyProjectiles.filter((shot) => !shot.passedPlayer)
        .length,
      incomingDanger: this.enemyProjectiles.some(
        (shot) =>
          !shot.passedPlayer &&
          Math.hypot(shot.x - shot.targetX, shot.y - shot.targetY) <=
            (shot.speed ?? 420) * DODGE_WARNING
      ),
      shootingWarning:
        this.combatStyle === 'shooting' &&
        this.enemies.some(
          (enemy) =>
            !enemy.finishing && (enemy.attackTimer ?? 10) <= SHOOTING_WINDUP
        ),
      counterIn:
        this.combatStyle === 'boxing' &&
        this.boxingOpponent &&
        !this.boxingOpponent.finishing &&
        this.boxingOpponent.x <= this.boxingContact(this.boxingOpponent) + 2
          ? (this.boxingOpponent.counterPending ??
            (this.boxingOpponent.attackTimer ?? 0) + ENEMY_PUNCH_IMPACT)
          : null,
      boxingWarning:
        this.combatStyle === 'boxing' &&
        !!this.boxingOpponent &&
        !this.boxingOpponent.finishing &&
        (this.boxingOpponent.counterPending !== undefined ||
          (this.boxingOpponent.attackTimer ?? 10) <= BOXING_WINDUP),
      boxingDanger:
        this.combatStyle === 'boxing' &&
        !this.boxingOpponent?.finishing &&
        this.boxingOpponent?.counterPending !== undefined &&
        this.boxingOpponent.counterPending <= DODGE_WARNING,
    };
  }

  notify() {
    this.onChange?.();
  }
  setMode(mode: WordMode) {
    if (this.status === 'ready') {
      this.mode = mode;
      this.notify();
    }
  }
  setBattleMode(mode: BattleMode) {
    if (this.status === 'ready') {
      this.battleMode = mode;
      this.notify();
    }
  }
  setCombatStyle(style: CombatStyle) {
    if (this.status === 'ready') {
      this.combatStyle = style;
      this.notify();
    }
  }

  start() {
    this.score = 0;
    this.lives = MAX_LIVES;
    this.combo = 1;
    this.bestCombo = 1;
    this.kills = 0;
    this.elapsed = 0;
    this.correct = 0;
    this.pressed = 0;
    this.cleanWords = 0;
    this.targetId = null;
    this.enemies = [];
    this.defeatedEnemies = [];
    this.particles = [];
    this.texts = [];
    this.projectiles = [];
    this.muzzleFlash = 0;
    this.enemyProjectiles = [];
    this.dodgeTimer = 0;
    this.queuedDodge = null;
    this.dodges = 0;
    this.hurtImmunity = 0;
    this.ultimateCharge = 100;
    this.ultimateCasting = false;
    this.ultimateProgress = 0;
    this.ultimateUses = 0;
    this.ultimateTimer = 0;
    this.ultimateErrorUntil = 0;
    this.ultimateTimeLeft = 0;
    this.ultimateTimedOut = false;
    this.meleeStrikes = [];
    this.punchHand = 0;
    this.shake = 0;
    this.pose = 'IDLE';
    this.poseTimer = 0;
    this.level = 1;
    this.levelKills = 0;
    this.levelElapsed = 0;
    this.clearTimer = 0;
    this.spawnTimer = this.rules.spawnInterval;
    this.spawnCount = 0;
    this.hudTimer = 0;
    this.newRecord = false;
    this.queues = createWordQueues(
      this.mode,
      this.rules.minLength,
      this.rules.maxLength
    );
    this.status = 'playing';
    gameAudio.unlock();
    this.spawn();
    this.announceUltimateReady();
    this.notify();
  }

  nextLevel() {
    if (this.status !== 'levelComplete') return;
    this.level++;
    this.levelKills = 0;
    this.levelElapsed = 0;
    this.clearTimer = 0;
    this.lives = Math.min(MAX_LIVES, this.lives + 1);
    this.enemies = [];
    this.defeatedEnemies = [];
    this.projectiles = [];
    this.meleeStrikes = [];
    this.enemyProjectiles = [];
    this.dodgeTimer = 0;
    this.queuedDodge = null;
    this.hurtImmunity = 0;
    this.ultimateCasting = false;
    this.ultimateProgress = 0;
    this.ultimateTimer = 0;
    this.ultimateErrorUntil = 0;
    this.ultimateTimeLeft = 0;
    this.ultimateTimedOut = false;
    this.particles = [];
    this.texts = [];
    this.targetId = null;
    this.pose = 'IDLE';
    this.poseTimer = 0;
    this.shake = 0;
    this.muzzleFlash = 0;
    this.spawnCount = 0;
    this.spawnTimer = this.rules.spawnInterval;
    this.queues = createWordQueues(
      this.mode,
      this.rules.minLength,
      this.rules.maxLength
    );
    this.status = 'playing';
    gameAudio.unlock();
    this.spawn();
    this.announceUltimateReady();
    this.notify();
  }

  menu() {
    this.status = 'ready';
    this.targetId = null;
    this.ultimateCasting = false;
    this.ultimateProgress = 0;
    this.queuedDodge = null;
    this.ultimateTimeLeft = 0;
    this.ultimateTimedOut = false;
    this.level = 1;
    this.levelKills = 0;
    this.levelElapsed = 0;
    this.notify();
  }
  togglePause() {
    if (this.status === 'playing') this.status = 'paused';
    else if (this.status === 'paused') {
      this.status = 'playing';
      gameAudio.unlock();
    }
    this.notify();
  }
  toggleMute() {
    gameAudio.toggle();
    this.notify();
  }

  dodge(style: DodgeStyle = 'jump') {
    if (this.status !== 'playing' || this.lives <= 0) return;
    // Accept clicks mid-action and perform the latest requested move on landing.
    if (this.dodging) {
      this.queuedDodge = style;
      this.notify();
      return;
    }
    this.dodgeStyle = style;
    this.dodgeTimer = dodgeDuration(style);
    gameAudio.play('dodge');
    this.notify();
  }

  beginUltimate() {
    if (
      this.status !== 'playing' ||
      !this.ultimateReady ||
      this.ultimateCasting
    )
      return;
    this.ultimateCasting = true;
    this.ultimateProgress = 0;
    this.ultimateErrorUntil = 0;
    this.ultimateTimeLeft = ULTIMATE_CAST_DURATION;
    this.ultimateTimedOut = false;
    this.texts = this.texts.filter(
      (text) => text.text !== 'ULTI SIAP!' && text.text !== 'WAKTU ULTI HABIS!'
    );
    gameAudio.stopCombatEffects();
    this.notify();
  }

  private announceUltimateReady() {
    if (this.ultimateCharge < 100) return;
    this.texts.push({
      x: this.playerX + 25,
      y: FLOOR_Y - 205,
      text: 'ULTI SIAP!',
      color: '#ed5037',
      life: 2.8,
    });
  }

  private cancelUltimate(timedOut = false) {
    this.ultimateCasting = false;
    this.ultimateProgress = 0;
    this.ultimateErrorUntil = 0;
    this.ultimateTimeLeft = 0;
    this.ultimateTimedOut = timedOut;
    if (timedOut)
      this.texts.push({
        x: this.playerX + 25,
        y: FLOOR_Y - 205,
        text: 'WAKTU ULTI HABIS!',
        color: '#ed5037',
        life: 2.8,
      });
    this.notify();
  }

  private typeUltimate(letter: string) {
    this.pressed++;
    if (letter !== this.ultimateWord[this.ultimateProgress]) {
      this.ultimateProgress = 0;
      this.ultimateErrorUntil = this.elapsed + 0.3;
      this.cleanWords = 0;
      this.combo = 1;
      gameAudio.play('error');
      this.notify();
      return;
    }
    this.correct++;
    this.ultimateProgress++;
    if (this.ultimateProgress === this.ultimateWord.length)
      this.activateUltimate();
    this.notify();
  }

  private activateUltimate() {
    this.ultimateCasting = false;
    this.ultimateProgress = 0;
    this.ultimateTimeLeft = 0;
    this.ultimateTimedOut = false;
    if (this.ultimateCharge < 100) return;
    const spell = this.ultimateWord;
    this.score += spell.length * 10 * this.combo;
    this.ultimateCharge = 0;
    this.ultimateUses++;
    this.ultimateTimer = 0.9;
    this.ultimateErrorUntil = 0;
    gameAudio.stopCombatEffects();
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.meleeStrikes = [];
    for (const enemy of [...this.enemies]) {
      if (!enemy.finishing) this.finishWord(enemy);
      this.defeat(enemy, true);
    }
    this.targetId = null;
    this.spawnTimer = 1.1;
    this.hurtImmunity = Math.max(this.hurtImmunity, 0.9);
    this.shake = 16;
    this.pose = 'FINISHER_SMASH';
    this.poseTimer = 0.3;
    this.texts.push({
      x: 640,
      y: 140,
      text: `${spell}! ARENA BERSIH!`,
      color: '#8b5035',
      life: 1.2,
    });
    gameAudio.play('ultimate');
  }

  spawn(kind?: EnemyKind) {
    const opponentLimit =
      this.rules.bossAtEnd && this.levelKills < this.rules.goal - 1
        ? this.rules.goal - 1
        : this.rules.goal;
    if (
      this.status !== 'playing' ||
      this.ultimateCasting ||
      this.enemies.length >=
        (this.battleMode === 'duel' ? 1 : this.rules.maxEnemies) ||
      this.levelKills + this.enemies.length >= opponentLimit
    )
      return;
    this.spawnCount++;
    const lastOpponent =
      this.levelKills + this.enemies.length === this.rules.goal - 1;
    const type =
      kind ??
      (lastOpponent && this.rules.bossAtEnd
        ? 'boss'
        : this.rules.botEvery > 0 && this.spawnCount % this.rules.botEvery === 0
          ? 'spamBot'
          : 'netizen');
    const word = this.queues[type].next(
      this.enemies.map((enemy) => enemy.word)
    );
    const levelBoost = this.rules.speed;
    const boxing = this.combatStyle === 'boxing';
    const contact = BOX_CONTACT_X + (type === 'boss' ? 20 : 0);
    // Keep each shooter in its own slot until defeated; replacements reuse free slots.
    const shootingSlot =
      !boxing && this.battleMode === 'horde' && type !== 'boss'
        ? Array.from({ length: this.rules.maxEnemies }, (_, slot) => slot).find(
            (slot) => !this.enemies.some((enemy) => enemy.shootingSlot === slot)
          )
        : undefined;
    const columns = Math.min(4, this.rules.maxEnemies);
    const shootingX =
      shootingSlot === undefined
        ? 1030
        : this.rules.maxEnemies <= 3
          ? 650 + shootingSlot * 220
          : 550 + (shootingSlot % columns) * 200;
    const shootingY =
      shootingSlot === undefined || this.rules.maxEnemies <= 4
        ? FLOOR_Y
        : shootingSlot < columns
          ? FLOOR_Y - 105
          : FLOOR_Y + 85;
    const spawned: Enemy = {
      id: this.nextId++,
      kind: type,
      word,
      progress: 0,
      x: boxing
        ? this.enemies.length
          ? Math.max(1030, ...this.enemies.map((enemy) => enemy.x + 145))
          : contact
        : shootingX,
      y: boxing ? FLOOR_Y : shootingY,
      speed: boxing
        ? (type === 'boss' ? 23 : type === 'spamBot' ? 41 : 49) * levelBoost
        : 0,
      phase: Math.random() * Math.PI * 2,
      errorUntil: 0,
      walkPhase: 0,
      moveBlend: boxing && this.enemies.length ? 1 : 0,
      shootingSlot,
    };
    spawned.attackTimer = boxing
      ? this.attackDelay(spawned)
      : this.shootingDelay(spawned);
    this.enemies.push(spawned);
    if (type === 'boss')
      this.texts.push({
        x: 900,
        y: 83,
        text:
          this.mode === 'developer'
            ? 'BUG PRODUKSI MASUK ARENA!'
            : 'ADMIN JULID MASUK ARENA!',
        color: '#ed5037',
        life: 2.8,
      });
  }

  handleKey(key: string) {
    if (this.status === 'paused') {
      if (key === 'Escape') this.togglePause();
      return;
    }
    if (this.status !== 'playing') return;
    if (key === 'Escape') {
      this.togglePause();
      return;
    }
    if (key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowUp') {
      this.dodge(
        key === 'ArrowUp' ? 'jump' : key === 'ArrowLeft' ? 'backstep' : 'duck'
      );
      return;
    }
    if (key === 'Enter') {
      this.beginUltimate();
      return;
    }
    if (key === 'Tab') {
      if (this.ultimateCasting) {
        this.cancelUltimate();
        return;
      }
      if (this.targetId !== null) {
        this.targetId = null;
        this.notify();
      }
      return;
    }
    if (key === 'Backspace' && this.ultimateCasting) {
      this.ultimateProgress = Math.max(0, this.ultimateProgress - 1);
      this.notify();
      return;
    }
    if (!/^[a-zA-Z ]$/.test(key)) return;
    const letter = key.toUpperCase();
    if (this.ultimateCasting) {
      this.typeUltimate(letter);
      return;
    }
    const boxing = this.combatStyle === 'boxing';
    const opponent = this.boxingOpponent;
    const candidates = boxing
      ? opponent &&
        !opponent.finishing &&
        opponent.x <= this.boxingContact(opponent) + 2
        ? [opponent]
        : []
      : this.enemies;
    let target = this.target;
    if (boxing && !candidates.length) return;
    this.pressed++;
    if (!target) {
      target = candidates
        .filter((enemy) => enemy.word[enemy.progress] === letter)
        .sort((a, b) => a.x - b.x)[0];
      if (target) this.targetId = target.id;
    }
    if (!target || target.word[target.progress] !== letter) {
      this.cleanWords = 0;
      this.combo = 1;
      this.shake = 3;
      if (target) target.errorUntil = this.elapsed + 0.18;
      if (boxing && opponent)
        opponent.attackTimer = Math.min(
          opponent.attackTimer ?? BOXING_WINDUP,
          BOXING_WINDUP
        );
      gameAudio.play('error');
      this.notify();
      return;
    }
    target.progress++;
    this.correct++;
    this.score += 10 * this.combo;
    const previousCharge = this.ultimateCharge;
    this.ultimateCharge = Math.min(100, this.ultimateCharge + 5);
    if (previousCharge < 100 && this.ultimateCharge === 100)
      this.announceUltimateReady();
    this.pose = 'TYPING_JAB';
    this.poseTimer = 0.13;
    const finisher = target.progress === target.word.length;
    if (boxing) {
      this.punchHand = 1 - this.punchHand;
      this.poseTimer = 0.2;
      this.meleeStrikes.push({
        targetId: target.id,
        remaining: finisher ? 0.14 : 0.09,
        finisher,
      });
      target.attackTimer = Math.min(
        this.attackDelay(target),
        Math.max(0.8, (target.attackTimer ?? 0) + 0.1)
      );
      gameAudio.play('swing');
    } else {
      this.projectiles.push({
        x: this.muzzle.x,
        y: this.muzzle.y,
        targetId: target.id,
        targetX: target.x - 8,
        targetY: target.y - (target.kind === 'boss' ? 95 : 70),
        finisher,
      });
      this.muzzleFlash = 0.1;
      gameAudio.play(finisher ? 'shotHeavy' : 'shot');
    }
    if (finisher) this.finishWord(target);
    this.notify();
  }

  private finishWord(enemy: Enemy) {
    enemy.finishing = true;
    enemy.counterPending = undefined;
    this.score +=
      (enemy.kind === 'boss' ? 150 : enemy.kind === 'spamBot' ? 90 : 50) *
      this.combo;
    this.kills++;
    this.cleanWords++;
    this.combo = 1 + Math.floor(this.cleanWords / 5);
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.targetId = null;
    this.pose = 'FINISHER_SMASH';
    this.poseTimer = 0.3;
  }

  private defeat(enemy: Enemy, ultimate = false) {
    this.enemies = this.enemies.filter((item) => item.id !== enemy.id);
    this.levelKills++;
    if (this.levelKills >= this.rules.goal) this.enemyProjectiles = [];
    if (this.battleMode === 'duel') this.spawnTimer = 0.65;
    this.defeatedEnemies.push({
      kind: enemy.kind,
      x: enemy.x,
      y: enemy.y,
      vx: enemy.kind === 'boss' ? 360 : 220,
      vy: -190,
      angle: 0,
      life: 0.7,
    });
    this.shake = enemy.kind === 'boss' ? 13 : 7;
    burst(
      this.particles,
      enemy.x,
      enemy.y - 65,
      '#ed5037',
      enemy.kind === 'boss' ? 40 : 23
    );
    const hitEffects =
      this.mode === 'developer' ? DEVELOPER_HIT_EFFECTS : HIT_EFFECTS;
    this.texts.push({
      x: enemy.x,
      y: enemy.y - 130,
      text: hitEffects[Math.floor(Math.random() * hitEffects.length)],
      color: '#ed5037',
      life: 1.1,
    });
    if (!ultimate)
      gameAudio.play(this.combatStyle === 'boxing' ? 'punchHeavy' : 'impact');
  }

  update(dt: number) {
    if (this.status !== 'playing') return;
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    if (!this.dodging && this.queuedDodge) {
      const next = this.queuedDodge;
      this.queuedDodge = null;
      this.dodge(next);
    }
    this.hudTimer += dt;
    // Hold the entire battle, including attacks already in flight. Keep them
    // intact so cancelling the spell resumes without losing pending finishers.
    // Typing time and dodge controls remain active while the spell is entered.
    if (this.ultimateCasting) {
      this.ultimateTimeLeft = Math.max(0, this.ultimateTimeLeft - dt);
      if (this.ultimateTimeLeft <= 1e-6) {
        this.cancelUltimate(true);
        return;
      }
      if (this.hudTimer > 0.1) {
        this.hudTimer = 0;
        this.notify();
      }
      return;
    }
    this.levelElapsed += dt;
    this.spawnTimer -= dt;
    this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    this.ultimateTimer = Math.max(0, this.ultimateTimer - dt);
    this.hurtImmunity = Math.max(0, this.hurtImmunity - dt);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.poseTimer -= dt;
    if (this.poseTimer <= 0) this.pose = 'IDLE';
    const duel = this.battleMode === 'duel';
    const boxing = this.combatStyle === 'boxing';
    if (
      this.enemies.length < (duel ? 1 : this.rules.maxEnemies) &&
      this.spawnTimer <= 0
    ) {
      this.spawn();
      this.spawnTimer = this.rules.spawnInterval;
    }
    for (const [rank, enemy] of [...this.enemies]
      .sort((a, b) => a.x - b.x)
      .entries()) {
      enemy.hitTimer = Math.max(0, (enemy.hitTimer ?? 0) - dt);
      enemy.punchTimer = Math.max(0, (enemy.punchTimer ?? 0) - dt);
      enemy.fireTimer = Math.max(0, (enemy.fireTimer ?? 0) - dt);
      if (enemy.finishing) {
        enemy.moveBlend = (enemy.moveBlend ?? 0) * Math.exp(-dt * 12);
        continue;
      }
      const previousX = enemy.x;
      if (boxing) {
        if (enemy.counterPending !== undefined) {
          enemy.counterPending -= dt;
          if (enemy.counterPending <= 0) {
            enemy.counterPending = undefined;
            this.hurtPlayer();
            if (this.lives === 0) break;
          }
        }
        const contact = this.boxingContact(enemy) + rank * 145;
        enemy.x = Math.max(contact, enemy.x - enemy.speed * dt);
        this.updateGait(enemy, previousX, dt);
        if (rank === 0 && enemy.x <= contact + 2) {
          enemy.attackTimer =
            (enemy.attackTimer ?? this.attackDelay(enemy)) - dt;
          if (enemy.attackTimer <= 0) {
            enemy.punchTimer = ENEMY_PUNCH_DURATION;
            enemy.counterPending = ENEMY_PUNCH_IMPACT;
            enemy.attackTimer = this.attackDelay(enemy);
          }
        }
        continue;
      }
      if (rank < Math.min(2, this.rules.maxEnemies)) {
        enemy.attackTimer =
          (enemy.attackTimer ?? this.shootingDelay(enemy)) - dt;
        if (enemy.attackTimer <= 0) {
          if (
            this.enemyProjectiles.filter((shot) => !shot.passedPlayer).length <
            3
          )
            this.fireEnemy(enemy);
          enemy.attackTimer = this.shootingDelay(enemy);
        }
      }
      enemy.walkPhase = 0;
      enemy.moveBlend = 0;
    }
    this.updateProjectiles(dt);
    if (this.status === 'playing') this.updateEnemyProjectiles(dt);
    if (this.status === 'playing') this.updateMelee(dt);
    updateEffects(this.particles, this.texts, dt);
    for (let i = this.defeatedEnemies.length - 1; i >= 0; i--) {
      const enemy = this.defeatedEnemies[i];
      enemy.life -= dt;
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.vy += 650 * dt;
      enemy.angle += 6 * dt;
      if (enemy.life <= 0) this.defeatedEnemies.splice(i, 1);
    }
    if (
      this.lives > 0 &&
      this.levelKills >= this.rules.goal &&
      this.enemies.length === 0 &&
      this.ultimateTimer === 0
    ) {
      this.clearTimer += dt;
      if (this.clearTimer >= 0.55) {
        this.status = 'levelComplete';
        this.targetId = null;
        this.record = saveRecord(Math.max(this.record, this.score));
        this.notify();
      }
    }
    if (this.hudTimer > 0.1) {
      this.hudTimer = 0;
      this.notify();
    }
  }

  private hurtPlayer() {
    if (this.dodging) {
      this.avoidAttack();
      return;
    }
    if (this.hurtImmunity > 0 || this.lives <= 0) return;
    this.hurtImmunity = 0.65;
    this.lives--;
    this.cleanWords = 0;
    this.combo = 1;
    this.pose = 'HURT';
    this.poseTimer = 0.45;
    this.shake = 12;
    burst(this.particles, this.playerX + 20, FLOOR_Y - 75);
    this.texts.push({
      x: this.playerX + 20,
      y: FLOOR_Y - 150,
      text: 'MENTAL −1',
      color: '#ed5037',
      life: 1.1,
    });
    gameAudio.play(this.combatStyle === 'boxing' ? 'punchHeavy' : 'impact');
    if (this.lives === 0) this.end();
  }

  private avoidAttack() {
    this.dodges++;
    this.texts.push({
      x: this.playerX,
      y: FLOOR_Y - 145,
      text:
        this.dodgeStyle === 'jump'
          ? 'LOMPAT! MELESET!'
          : this.dodgeStyle === 'duck'
            ? 'MELESET!'
            : 'MENGELAK!',
      color: '#4f7d83',
      life: 0.8,
    });
    burst(this.particles, this.playerX - 10, FLOOR_Y - 3, '#8a9f93', 5);
    this.notify();
  }

  private shootingDelay(enemy: Enemy) {
    return (
      Math.max(3, 4.8 + enemy.word.length * 0.2) /
      Math.min(1.6, this.rules.counterSpeed)
    );
  }

  private updateGait(enemy: Enemy, previousX: number, dt: number) {
    const distance = Math.abs(enemy.x - previousX);
    enemy.walkPhase = (enemy.walkPhase ?? 0) + distance * 0.12;
    const moving = distance > 0.01 ? 1 : 0;
    enemy.moveBlend =
      (enemy.moveBlend ?? moving) +
      (moving - (enemy.moveBlend ?? moving)) * Math.min(1, dt * 10);
  }

  private fireEnemy(enemy: Enemy) {
    const scale = enemy.kind === 'boss' ? 1.4 : 1;
    enemy.fireTimer = 0.18;
    this.enemyProjectiles.push({
      x: enemy.x - 96 * scale,
      y: enemy.y - 73 * scale,
      targetX: PLAYER_X + 9,
      targetY: FLOOR_Y - 80,
      targetId: -1,
      finisher: false,
      hostile: true,
      speed: 420 + Math.min(100, (this.level - 1) * 12),
    });
    gameAudio.play('shot');
    this.notify();
  }

  private updateEnemyProjectiles(dt: number) {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const shot = this.enemyProjectiles[i];
      if (!advanceProjectile(shot, dt)) continue;
      if (!shot.passedPlayer && this.dodging) {
        this.avoidAttack();
        shot.passedPlayer = true;
        shot.targetX = -90;
        shot.targetY = FLOOR_Y - 80;
      } else {
        this.enemyProjectiles.splice(i, 1);
        if (!shot.passedPlayer) this.hurtPlayer();
      }
    }
  }

  private updateMelee(dt: number) {
    for (let i = 0; i < this.meleeStrikes.length;) {
      const strike = this.meleeStrikes[i];
      strike.remaining -= dt;
      if (strike.remaining > 0) {
        i++;
        continue;
      }
      this.meleeStrikes.splice(i, 1);
      const enemy = this.enemies.find((item) => item.id === strike.targetId);
      if (!enemy) continue;
      if (strike.finisher) this.defeat(enemy);
      else {
        enemy.hitTimer = 0.2;
        this.shake = Math.max(this.shake, 2.5);
        enemy.counterPending = undefined;
        enemy.punchTimer = 0;
        burst(this.particles, enemy.x - 20, enemy.y - 85, '#ed5037', 8);
        this.texts.push({
          x: enemy.x - 24,
          y: enemy.y - 122,
          text: this.punchHand ? 'PAK!' : 'BUK!',
          color: '#bd472f',
          life: 0.3,
        });
        gameAudio.play('punch');
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = 0; i < this.projectiles.length;) {
      const shot = this.projectiles[i];
      const enemy = this.enemies.find((item) => item.id === shot.targetId);
      if (enemy) {
        shot.targetX = enemy.x - 8;
        shot.targetY = enemy.y - (enemy.kind === 'boss' ? 95 : 70);
      }
      if (!advanceProjectile(shot, dt)) {
        i++;
        continue;
      }
      this.projectiles.splice(i, 1);
      if (!enemy) continue;
      if (shot.finisher) this.defeat(enemy);
      else {
        burst(this.particles, shot.targetX, shot.targetY, '#ed5037', 7);
        enemy.hitTimer = 0.14;
      }
    }
  }

  private end() {
    this.status = 'over';
    this.pose = 'KO';
    this.targetId = null;
    this.ultimateCasting = false;
    this.ultimateProgress = 0;
    this.queuedDodge = null;
    this.ultimateTimeLeft = 0;
    this.ultimateTimedOut = false;
    this.newRecord = this.score > this.record;
    this.record = saveRecord(Math.max(this.record, this.score));
    this.notify();
  }
}
