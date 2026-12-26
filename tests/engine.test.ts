import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOX_CONTACT_X,
  BOX_PLAYER_X,
  GameEngine,
  PLAYER_X,
} from '../src/game/engine';
import type { Enemy } from '../src/game/engine';
import {
  DEVELOPER_HIT_EFFECTS,
  DEVELOPER_ULTIMATE_WORDS,
  ShuffleQueue,
  WORD_BANK,
} from '../src/data/words';
import { getRecord, saveRecord } from '../src/utils/storage';
import { advanceProjectile } from '../src/game/projectiles';
import { createWordQueues } from '../src/data/words';
import { getLevel } from '../src/game/levels';
import { gameAudio } from '../src/game/audio';
import { bendJoint } from '../src/game/stickman';
import {
  BOXING_WINDUP,
  DODGE_DURATION,
  JUMP_DURATION,
  ENEMY_PUNCH_DURATION,
  ENEMY_PUNCH_IMPACT,
  SHOOTING_WINDUP,
  enemyPunchExtension,
} from '../src/game/motion';

vi.mock('../src/game/audio', () => ({
  gameAudio: {
    muted: false,
    unlock: vi.fn(),
    play: vi.fn(),
    toggle: vi.fn(),
    stopCombatEffects: vi.fn(),
  },
}));

let engine: GameEngine;
let store: Map<string, string>;
let nextId = 100;
function enemy(word: string, x = 900, kind: Enemy['kind'] = 'netizen'): Enemy {
  return {
    id: nextId++,
    word,
    x,
    kind,
    progress: 0,
    y: 370,
    speed: 50,
    phase: 0,
    errorUntil: 0,
  };
}
function advance(seconds: number) {
  for (let time = 0; time < seconds; time += 0.025) engine.update(0.025);
}
function incoming() {
  return {
    x: PLAYER_X + 65,
    y: 290,
    targetX: PLAYER_X + 9,
    targetY: 290,
    targetId: -1,
    finisher: false,
    hostile: true,
    speed: 620,
  };
}
function type(word: string) {
  for (const key of word) engine.handleKey(key);
  for (let i = 0; engine.projectiles.length && i < 60; i++)
    engine.update(0.025);
}
function defeat(word = 'HOAX') {
  engine.enemies = [enemy(word)];
  engine.targetId = null;
  type(word);
}

beforeEach(() => {
  vi.clearAllMocks();
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  engine = new GameEngine();
  engine.setBattleMode('horde');
  engine.start();
});

describe('pemilihan target dan input', () => {
  it('mengunci musuh terdekat dengan huruf yang cocok, tanpa membedakan kapital', () => {
    const near = enemy('HOAX', 500);
    const far = enemy('HALU', 900);
    engine.enemies = [far, near, enemy('BUG', 300)];
    engine.handleKey('h');
    expect(engine.targetId).toBe(near.id);
    expect(near.progress).toBe(1);
    engine.handleKey('a');
    expect(near.progress).toBe(1);
    expect(far.progress).toBe(0);
    expect(engine.snapshot.accuracy).toBe(50);
  });

  it('menerima spasi dan memberi bonus bot saat frasa selesai', () => {
    engine.enemies = [enemy('CEK BIO', 900, 'spamBot')];
    type('cek bio');
    expect(engine.kills).toBe(1);
    expect(engine.enemies).toHaveLength(0);
    expect(engine.score).toBe(7 * 10 + 90);
    expect(engine.snapshot.accuracy).toBe(100);
  });

  it('melepas target tanpa menghapus progres atau menggandakan skor', () => {
    const target = enemy('BUG');
    engine.enemies = [target];
    type('b');
    engine.handleKey('Tab');
    expect(engine.targetId).toBeNull();
    expect(target.progress).toBe(1);
    type('ug');
    expect(engine.kills).toBe(1);
    expect(engine.score).toBe(80);
  });

  it('Esc langsung menjeda sambil mempertahankan target dan P hanya dipakai untuk mengetik', () => {
    engine.enemies = [enemy('SPAM')];
    type('s');
    engine.handleKey('p');
    const id = engine.targetId;
    expect(engine.target?.progress).toBe(2);
    expect(engine.status).toBe('playing');
    engine.handleKey('Escape');
    expect(engine.targetId).toBe(id);
    expect(engine.status).toBe('paused');
    const elapsed = engine.elapsed;
    engine.update(0.05);
    expect(engine.elapsed).toBe(elapsed);
    engine.handleKey('p');
    expect(engine.status).toBe('paused');
    engine.handleKey('Escape');
    expect(engine.status).toBe('playing');
    expect(engine.target?.progress).toBe(2);
    engine.handleKey('p');
    expect(engine.status).toBe('playing');
    expect(engine.target?.progress).toBe(2);
    engine.targetId = null;
    engine.enemies = [enemy('PANIK')];
    type('p');
    expect(engine.target?.progress).toBe(1);
  });

  it('mengabaikan tombol di luar alfabet dan spasi', () => {
    type('12!é');
    expect(engine.pressed).toBe(0);
    expect(engine.score).toBe(0);
  });
});

describe('progres pertarungan', () => {
  it('menaikkan kombo setiap 5 kata bersih, lalu meresetnya saat typo', () => {
    for (let i = 0; i < 5; i++) defeat();
    expect(engine.combo).toBe(2);
    expect(engine.bestCombo).toBe(2);
    advance(0.7);
    expect(engine.status).toBe('levelComplete');
    engine.nextLevel();
    const previous = engine.score;
    defeat('BUG');
    expect(engine.score - previous).toBe(160);
    engine.enemies = [enemy('HOAX')];
    type('hz');
    expect(engine.combo).toBe(1);
    expect(engine.cleanWords).toBe(0);
    expect(engine.bestCombo).toBe(2);
  });

  it('boss bereaksi saat terkena peluru tanpa bergeser, lalu terpental saat tumbang dan memberi bonus', () => {
    engine.level = 2;
    engine.levelKills = 5;
    engine.enemies = [];
    engine.spawn();
    const boss = engine.enemies[0];
    expect(boss.kind).toBe('boss');
    const oldX = boss.x;
    type(boss.word[0]);
    expect(boss.x).toBe(oldX);
    expect(boss.hitTimer).toBeGreaterThan(0);
    const previous = engine.score;
    const multiplier = engine.combo;
    const rest = boss.word.slice(1);
    type(rest);
    expect(engine.score - previous).toBe((rest.length * 10 + 150) * multiplier);
    expect(engine.kills).toBe(1);
    expect(engine.levelKills).toBe(6);
    expect(engine.defeatedEnemies.at(-1)?.vx).toBe(360);
  });

  it('mengurangi 5 nyawa, mengakhiri permainan, dan menyimpan rekor', () => {
    defeat();
    for (let i = 0; i < 5; i++) {
      const shooter = enemy('HALU');
      engine.enemies = [shooter];
      engine.targetId = shooter.id;
      engine.enemyProjectiles = [incoming()];
      advance(0.12);
      expect(engine.targetId).toBe(i === 4 ? null : shooter.id);
      expect(engine.lives).toBe(4 - i);
      if (i < 4) advance(0.7);
    }
    expect(engine.status).toBe('over');
    expect(engine.pose).toBe('KO');
    expect(engine.record).toBe(90);
    expect(getRecord()).toBe(90);
    engine.start();
    expect(engine.lives).toBe(5);
    expect(engine.score).toBe(0);
    expect(engine.kills).toBe(0);
    expect(engine.record).toBe(90);
  });

  it('menghitung WPM dan akurasi dari karakter serta waktu aktif', () => {
    engine.elapsed = 60;
    engine.enemies = [enemy('BUG')];
    type('bz ug');
    expect(engine.correct).toBe(3);
    expect(engine.pressed).toBe(5);
    expect(engine.snapshot.accuracy).toBe(60);
    expect(engine.snapshot.wpm).toBe(1);
  });

  it('membatasi jumlah musuh Tembak pada level tinggi dan menjaga kecepatan geraknya nol', () => {
    engine.level = 100;
    engine.enemies = [];
    for (let i = 0; i < 30; i++) engine.spawn('netizen');
    expect(engine.enemies).toHaveLength(8);
    expect(engine.enemies.every((item) => item.speed === 0)).toBe(true);
    advance(3);
    expect(engine.enemies.length).toBeLessThanOrEqual(8);
  });

  it('membekukan seluruh progres saat jeda', () => {
    engine.togglePause();
    const before = engine.snapshot;
    const x = engine.enemies[0].x;
    engine.update(1);
    type('HOAX');
    expect(engine.snapshot).toEqual(before);
    expect(engine.enemies[0].x).toBe(x);
  });
});

describe('By One dan peluru', () => {
  beforeEach(() => {
    engine.menu();
    engine.setBattleMode('duel');
    engine.start();
  });

  it('memiliki satu musuh aktif meskipun interval spawn sudah lewat', () => {
    const id = engine.enemies[0].id;
    advance(8);
    engine.spawn('boss');
    expect(engine.enemies).toHaveLength(1);
    expect(engine.enemies[0].id).toBe(id);
  });

  it('menunggu peluru terakhir sampai sebelum musuh tumbang dan penantang berikutnya muncul', () => {
    const target = enemy('BUG');
    target.speed = 0;
    engine.enemies = [target];
    for (const letter of 'BUG') engine.handleKey(letter);
    expect(engine.projectiles).toHaveLength(3);
    expect(engine.enemies).toHaveLength(1);
    expect(target.finishing).toBe(true);
    expect(engine.defeatedEnemies).toHaveLength(0);
    advance(0.1);
    expect(engine.projectiles[0].x).toBeGreaterThan(300);
    expect(engine.enemies[0].id).toBe(target.id);
    advance(0.3);
    expect(engine.projectiles).toHaveLength(0);
    expect(engine.enemies).toHaveLength(0);
    expect(engine.defeatedEnemies).toHaveLength(1);
    advance(0.4);
    expect(engine.enemies).toHaveLength(0);
    advance(0.3);
    expect(engine.enemies).toHaveLength(1);
    expect(engine.enemies[0].id).not.toBe(target.id);
  });

  it('gagal mengetik tidak menembakkan peluru dan jeda membekukan peluru', () => {
    engine.enemies = [enemy('BUG')];
    engine.handleKey('Z');
    expect(engine.projectiles).toHaveLength(0);
    engine.handleKey('B');
    expect(engine.projectiles).toHaveLength(1);
    const before = { ...engine.projectiles[0] };
    const flash = engine.muzzleFlash;
    engine.togglePause();
    advance(1);
    expect(engine.projectiles[0]).toEqual(before);
    expect(engine.muzzleFlash).toBe(flash);
    engine.togglePause();
    advance(0.1);
    expect(engine.projectiles[0].x).toBeGreaterThan(before.x);
  });

  it('boss akhir level menunggu lawan sebelumnya tumbang dan tetap dilawan sendirian', () => {
    engine.level = 2;
    engine.levelKills = 4;
    engine.enemies = [];
    engine.spawn();
    const word = engine.enemies[0].word;
    type(word);
    expect(engine.enemies).toHaveLength(0);
    expect(engine.levelKills).toBe(5);
    advance(0.7);
    expect(engine.enemies).toHaveLength(1);
    expect(engine.enemies[0].kind).toBe('boss');
    advance(5);
    expect(engine.enemies).toHaveLength(1);
  });

  it('musuh Tembak tidak menyerbu atau melukai pemain lewat sentuhan', () => {
    const shooter = enemy('BUG', PLAYER_X + 52);
    engine.enemies = [shooter];
    advance(1);
    expect(engine.lives).toBe(5);
    expect(engine.enemies).toEqual([shooter]);
    expect(shooter.x).toBe(PLAYER_X + 52);
    expect(shooter.moveBlend).toBe(0);
  });

  it('peluru berhenti tepat di sasaran walau jaraknya kurang dari langkah satu frame', () => {
    const shot = {
      x: 10,
      y: 10,
      targetX: 15,
      targetY: 12,
      targetId: 1,
      finisher: false,
    };
    expect(advanceProjectile(shot, 0.025)).toBe(true);
    expect(shot.x).toBe(15);
    expect(shot.y).toBe(12);
  });
});

describe('mode saling tinju', () => {
  beforeEach(() => {
    engine.menu();
    engine.setBattleMode('duel');
    engine.setCombatStyle('boxing');
    engine.start();
    engine.enemies[0].word = 'HOAX';
    engine.enemies[0].attackTimer = 3;
  });

  it('menempatkan pemain dan lawan dalam jangkauan tinju serta mempertahankan pilihan saat main lagi', () => {
    expect(engine.playerX).toBe(BOX_PLAYER_X);
    expect(engine.enemies[0].x).toBe(BOX_CONTACT_X);
    expect(engine.snapshot.combatStyle).toBe('boxing');
    engine.setCombatStyle('shooting');
    expect(engine.combatStyle).toBe('boxing');
    engine.start();
    expect(engine.combatStyle).toBe('boxing');
    expect(engine.meleeStrikes).toHaveLength(0);
  });

  it('huruf benar menghasilkan jab bergantian dan efek muncul saat tinju mengenai lawan', () => {
    const target = engine.enemies[0];
    engine.handleKey('H');
    const hand = engine.punchHand;
    expect(engine.meleeStrikes).toHaveLength(1);
    expect(engine.projectiles).toHaveLength(0);
    expect(engine.particles).toHaveLength(0);
    advance(0.1);
    expect(target.hitTimer).toBeGreaterThan(0);
    expect(engine.particles.length).toBeGreaterThan(0);
    engine.handleKey('O');
    expect(engine.punchHand).not.toBe(hand);
    expect(engine.score).toBe(20);
    expect(engine.lives).toBe(5);
  });

  it('kata selesai mengirim pukulan KO, menjatuhkan musuh, dan menghadirkan lawan berikutnya', () => {
    for (const key of 'HOAX') engine.handleKey(key);
    expect(engine.kills).toBe(1);
    expect(engine.enemies[0].finishing).toBe(true);
    expect(engine.pose).toBe('FINISHER_SMASH');
    expect(engine.enemies).toHaveLength(1);
    advance(0.175);
    expect(engine.enemies).toHaveLength(0);
    expect(engine.defeatedEnemies).toHaveLength(1);
    expect(engine.score).toBe(90);
    expect(engine.projectiles).toHaveLength(0);
    advance(0.7);
    expect(engine.enemies).toHaveLength(1);
  });

  it('musuh membalas dengan animasi dulu, lalu mengurangi mental saat pukulan sampai', () => {
    const target = engine.enemies[0];
    target.attackTimer = 0.01;
    advance(0.025);
    expect(target.punchTimer).toBeGreaterThan(0);
    expect(engine.lives).toBe(5);
    advance(ENEMY_PUNCH_IMPACT + 0.05);
    expect(engine.lives).toBe(4);
    expect(engine.pose).toBe('HURT');
    expect(engine.enemies[0].id).toBe(target.id);
    for (let i = 0; i < 4; i++) {
      advance(0.7);
      target.attackTimer = 0.01;
      advance(ENEMY_PUNCH_IMPACT + 0.1);
    }
    expect(engine.status).toBe('over');
    expect(engine.pose).toBe('KO');
    expect(engine.lives).toBe(0);
  });

  it('typo mempercepat balasan tanpa langsung mengurangi nyawa', () => {
    engine.handleKey('Z');
    expect(engine.enemies[0].attackTimer).toBe(BOXING_WINDUP);
    expect(engine.lives).toBe(5);
    expect(engine.meleeStrikes).toHaveLength(0);
    advance(1.5);
    expect(engine.lives).toBe(5);
    advance(0.3);
    expect(engine.lives).toBe(4);
  });

  it('jab tepat waktu memotong pukulan balasan', () => {
    const target = engine.enemies[0];
    target.attackTimer = 0.01;
    advance(0.025);
    expect(target.counterPending).toBeDefined();
    engine.handleKey('H');
    advance(0.1);
    expect(target.counterPending).toBeUndefined();
    expect(target.punchTimer).toBe(0);
    advance(0.2);
    expect(engine.lives).toBe(5);
  });

  it('jeda membekukan hitung mundur, jab, dan serangan balasan', () => {
    engine.handleKey('H');
    engine.togglePause();
    const timer = engine.enemies[0].attackTimer;
    const strike = { ...engine.meleeStrikes[0] };
    advance(1);
    expect(engine.enemies[0].attackTimer).toBe(timer);
    expect(engine.meleeStrikes[0]).toEqual(strike);
    expect(engine.lives).toBe(5);
    engine.togglePause();
    advance(0.1);
    expect(engine.meleeStrikes).toHaveLength(0);
  });

  it('keroyokan tinju melawan musuh paling depan dan tidak memukul musuh jauh', () => {
    engine.menu();
    engine.setBattleMode('horde');
    engine.start();
    const front = enemy('HOAX', BOX_CONTACT_X);
    front.attackTimer = 4;
    const queued = enemy('BUG', BOX_CONTACT_X + 145);
    queued.attackTimer = 4;
    queued.speed = 1000;
    engine.enemies = [queued, front];
    engine.handleKey('B');
    expect(queued.progress).toBe(0);
    expect(engine.meleeStrikes).toHaveLength(0);
    for (const key of 'HOAX') engine.handleKey(key);
    advance(0.4);
    engine.handleKey('B');
    expect(queued.progress).toBe(1);
    expect(engine.targetId).toBe(queued.id);
  });

  it('boss tinju menjaga akhir level dan mendapat waktu lebih panjang untuk kalimatnya', () => {
    engine.level = 2;
    engine.levelKills = 4;
    for (const key of 'HOAX') engine.handleKey(key);
    advance(0.175);
    expect(engine.levelKills).toBe(5);
    advance(0.7);
    expect(engine.enemies).toHaveLength(1);
    expect(engine.enemies[0].kind).toBe('boss');
    expect(engine.enemies[0].attackTimer).toBeGreaterThan(3);
  });
});

describe('level bertahap dan jenis suara', () => {
  it.each([4, 5])(
    'pemulihan level dari %s nyawa berhenti pada batas 5',
    (lives) => {
      engine.status = 'levelComplete';
      engine.lives = lives;
      engine.nextLevel();
      expect(engine.lives).toBe(5);
      expect(engine.status).toBe('playing');
    }
  );

  it.each(['shooting', 'boxing'] as const)(
    'menyelesaikan level dan melanjutkan level lebih sulit pada %s',
    (style) => {
      engine.menu();
      engine.setBattleMode('duel');
      engine.setCombatStyle(style);
      engine.start();
      for (let i = 0; i < 5; i++) {
        const target = engine.enemies[0];
        expect(target.kind).toBe('netizen');
        expect(target.word.length).toBeLessThanOrEqual(5);
        for (const key of target.word) engine.handleKey(key);
        advance(1.2);
      }
      expect(engine.status).toBe('levelComplete');
      expect(engine.level).toBe(1);
      expect(engine.levelKills).toBe(5);
      expect(engine.enemies).toHaveLength(0);
      const elapsed = engine.elapsed;
      const score = engine.score;
      const combo = engine.combo;
      advance(3);
      engine.handleKey('Escape');
      engine.handleKey('P');
      expect(engine.elapsed).toBe(elapsed);
      expect(engine.status).toBe('levelComplete');
      expect(getRecord()).toBe(score);
      engine.lives = 1;
      engine.nextLevel();
      expect(engine.level).toBe(2);
      expect(engine.status).toBe('playing');
      expect(engine.levelKills).toBe(0);
      expect(engine.lives).toBe(2);
      expect(engine.kills).toBe(5);
      expect(engine.score).toBe(score);
      expect(engine.combo).toBe(combo);
      expect(engine.levelElapsed).toBe(0);
      expect(engine.enemies).toHaveLength(1);
      expect(engine.rules.speed).toBeGreaterThan(getLevel(1).speed);
    }
  );

  it('waktu dan serangan musuh tidak menyelesaikan level', () => {
    engine.elapsed = 3600;
    engine.enemyProjectiles = [incoming()];
    advance(0.12);
    expect(engine.level).toBe(1);
    expect(engine.levelKills).toBe(0);
    expect(engine.lives).toBe(4);
    engine.nextLevel();
    expect(engine.level).toBe(1);
  });

  it('kuota level membatasi spawn dan tidak ada musuh tambahan setelah target selesai', () => {
    engine.levelKills = 4;
    engine.enemies = [];
    engine.spawn();
    engine.spawn();
    expect(engine.enemies).toHaveLength(1);
    type(engine.enemies[0].word);
    advance(0.7);
    expect(engine.status).toBe('levelComplete');
    engine.spawn();
    expect(engine.enemies).toHaveLength(0);
  });

  it('boss keroyokan baru masuk setelah semua lawan biasa tumbang', () => {
    engine.level = 2;
    engine.levelKills = 2;
    engine.enemies = [enemy('HOAX'), enemy('BUG'), enemy('HALU')];
    engine.spawn();
    expect(engine.enemies).toHaveLength(3);
    expect(engine.enemies.every((item) => item.kind !== 'boss')).toBe(true);
    engine.enemies.pop();
    engine.spawn();
    expect(engine.enemies).toHaveLength(3);
    expect(engine.enemies.at(-1)?.kind).not.toBe('boss');
    engine.levelKills = 5;
    engine.enemies = [];
    engine.spawn();
    expect(engine.enemies).toHaveLength(1);
    expect(engine.enemies[0].kind).toBe('boss');
  });

  it('bank kata menyesuaikan panjang kata setiap level untuk kedua tema', () => {
    for (const mode of ['netizen', 'developer'] as const) {
      const queues = createWordQueues(mode, 3, 5);
      for (let i = 0; i < 40; i++)
        expect(queues.netizen.next().length).toBeLessThanOrEqual(5);
    }
  });

  it('tembakan dan tinju memanggil suara yang berbeda, termasuk finisher', () => {
    engine.enemies = [enemy('BUG')];
    type('BUG');
    expect(gameAudio.play).toHaveBeenCalledWith('shot');
    expect(gameAudio.play).toHaveBeenCalledWith('shotHeavy');
    expect(gameAudio.play).not.toHaveBeenCalledWith('punch');
    vi.clearAllMocks();
    engine.menu();
    engine.setCombatStyle('boxing');
    engine.start();
    engine.enemies[0].word = 'BUG';
    engine.handleKey('B');
    advance(0.1);
    expect(gameAudio.play).toHaveBeenCalledWith('swing');
    expect(gameAudio.play).toHaveBeenCalledWith('punch');
    engine.handleKey('U');
    engine.handleKey('G');
    advance(0.2);
    expect(gameAudio.play).toHaveBeenCalledWith('punchHeavy');
    expect(gameAudio.play).not.toHaveBeenCalledWith('shot');
  });
});

describe('hindaran, tembakan balik, dan gerak sendi', () => {
  it('hindaran menerima gerakan berikutnya tanpa cooldown dan menjaga progres ketikan', () => {
    engine.enemies = [enemy('BUG')];
    engine.handleKey('B');
    const target = engine.targetId;
    const pressed = engine.pressed;
    const score = engine.score;
    engine.handleKey('ArrowDown');
    advance(0.2);
    expect(gameAudio.play).toHaveBeenCalledWith('dodge');
    const dodgeSounds = () =>
      vi
        .mocked(gameAudio.play)
        .mock.calls.filter(([sound]) => sound === 'dodge').length;
    expect(dodgeSounds()).toBe(1);
    expect(engine.playerMotion.drop).toBeGreaterThan(30);
    expect(engine.targetId).toBe(target);
    expect(engine.pressed).toBe(pressed);
    expect(engine.score).toBe(score);
    const remaining = engine.dodgeTimer;
    engine.handleKey('ArrowLeft');
    expect(engine.dodgeTimer).toBe(remaining);
    expect(engine.dodgeStyle).toBe('duck');
    expect(dodgeSounds()).toBe(1);
    expect(engine.queuedDodge).toBe('backstep');
    advance(0.35);
    expect(engine.dodgeStyle).toBe('backstep');
    expect(engine.dodgeTimer).toBeGreaterThan(0);
    expect(dodgeSounds()).toBe(2);
  });

  it('merunduk membuat pukulan balasan meleset', () => {
    engine.menu();
    engine.setCombatStyle('boxing');
    engine.setBattleMode('duel');
    engine.start();
    const target = engine.enemies[0];
    target.attackTimer = 0.01;
    advance(0.025);
    advance(0.25);
    engine.handleKey('ArrowDown');
    advance(0.4);
    expect(engine.lives).toBe(5);
    expect(engine.dodges).toBe(1);
    expect(engine.enemies[0].id).toBe(target.id);
  });

  it('musuh membidik dan menembak dari posisi tetap tanpa animasi berjalan', () => {
    engine.menu();
    engine.setBattleMode('duel');
    engine.start();
    const target = engine.enemies[0];
    const position = { x: target.x, y: target.y };
    target.attackTimer = 0.5;
    expect(engine.snapshot.shootingWarning).toBe(true);
    advance(0.55);
    expect({ x: target.x, y: target.y }).toEqual(position);
    expect(target.walkPhase).toBe(0);
    expect(target.moveBlend).toBe(0);
    expect(target.fireTimer).toBeGreaterThan(0);
    expect(engine.enemyProjectiles).toHaveLength(1);
    expect(engine.enemyProjectiles[0].hostile).toBe(true);
    expect(engine.snapshot.incomingShots).toBe(1);
    expect(engine.lives).toBe(5);
    advance(8);
    expect({ x: target.x, y: target.y }).toEqual(position);
    expect(target.walkPhase).toBe(0);
    expect(target.moveBlend).toBe(0);
    expect(
      vi.mocked(gameAudio.play).mock.calls.filter(([sound]) => sound === 'shot')
        .length
    ).toBeGreaterThanOrEqual(2);
  });

  it('ancangan dan ayunan tinju memberi waktu bereaksi tanpa kerusakan sebelum tangan sampai', () => {
    engine.menu();
    engine.setCombatStyle('boxing');
    engine.setBattleMode('duel');
    engine.start();
    const target = engine.enemies[0];
    target.attackTimer = BOXING_WINDUP;
    expect(engine.snapshot.boxingWarning).toBe(true);
    expect(engine.snapshot.boxingDanger).toBe(false);
    expect(engine.snapshot.counterIn).toBeCloseTo(
      BOXING_WINDUP + ENEMY_PUNCH_IMPACT
    );
    advance(BOXING_WINDUP + 0.25);
    expect(engine.lives).toBe(5);
    expect(target.counterPending).toBeGreaterThan(0);
    expect(engine.snapshot.boxingDanger).toBe(true);
    const timer = target.counterPending;
    engine.togglePause();
    advance(2);
    expect(target.counterPending).toBe(timer);
    engine.togglePause();
    engine.handleKey('ArrowLeft');
    advance(0.45);
    expect(engine.lives).toBe(5);
    expect(engine.dodges).toBe(1);
  });

  it('tinju mencapai ekstensi penuh tepat saat benturan, lalu kembali ke posisi jaga', () => {
    expect(enemyPunchExtension(ENEMY_PUNCH_DURATION)).toBe(0);
    expect(enemyPunchExtension(ENEMY_PUNCH_DURATION - 0.15)).toBeLessThan(0.2);
    expect(
      enemyPunchExtension(ENEMY_PUNCH_DURATION - ENEMY_PUNCH_IMPACT)
    ).toBeCloseTo(1);
    expect(enemyPunchExtension(0)).toBeCloseTo(0);
  });

  it('bidikan lebih lama dan peluru lebih pelan juga berlaku di level tinggi', () => {
    for (const level of [1, 100]) {
      engine.menu();
      engine.setBattleMode('duel');
      engine.start();
      engine.level = level;
      const target = engine.enemies[0];
      target.attackTimer = SHOOTING_WINDUP;
      expect(engine.snapshot.shootingWarning).toBe(true);
      advance(0.9);
      expect(engine.enemyProjectiles).toHaveLength(0);
      expect(engine.lives).toBe(5);
      advance(0.45);
      expect(engine.enemyProjectiles).toHaveLength(1);
      expect(engine.enemyProjectiles[0].speed).toBeGreaterThanOrEqual(420);
      expect(engine.enemyProjectiles[0].speed).toBeLessThanOrEqual(520);
    }
  });

  it('Keroyokan memakai slot terpisah dan mengganti slot kosong tanpa menggeser lawan lain', () => {
    for (const level of [1, 2, 3, 100]) {
      engine.level = level;
      engine.enemies = [];
      for (let i = 0; i < engine.rules.maxEnemies; i++) engine.spawn('netizen');
      const positions = engine.enemies.map(({ id, x, y }) => ({ id, x, y }));
      expect(new Set(positions.map(({ x, y }) => `${x},${y}`)).size).toBe(
        positions.length
      );
      expect(
        positions.every(
          ({ x, y }) => x >= 550 && x <= 1150 && y >= 265 && y <= 455
        )
      ).toBe(true);
      // Isolate position changes from damage while checking repeated firing.
      engine.lives = 100;
      advance(8);
      expect(engine.enemies.map(({ id, x, y }) => ({ id, x, y }))).toEqual(
        positions
      );
      const removed = engine.enemies.splice(1, 1)[0];
      const survivors = engine.enemies.map(({ id, x, y }) => ({ id, x, y }));
      engine.spawn('netizen');
      const replacement = engine.enemies.at(-1)!;
      expect(replacement.id).not.toBe(removed.id);
      expect({ x: replacement.x, y: replacement.y }).toEqual({
        x: removed.x,
        y: removed.y,
      });
      expect(
        engine.enemies.slice(0, -1).map(({ id, x, y }) => ({ id, x, y }))
      ).toEqual(survivors);
    }
  });

  it('menghindari peluru saat peluru sampai, lalu peluru lewat tanpa menghitung dua kali', () => {
    engine.enemyProjectiles = [incoming()];
    engine.handleKey('ArrowLeft');
    advance(0.12);
    expect(engine.lives).toBe(5);
    expect(engine.dodges).toBe(1);
    expect(engine.enemyProjectiles[0].passedPlayer).toBe(true);
    advance(0.6);
    expect(engine.enemyProjectiles).toHaveLength(0);
    expect(engine.dodges).toBe(1);
  });

  it('peluru yang tidak dihindari mengurangi mental, dengan perlindungan singkat dari rentetan', () => {
    engine.enemyProjectiles = [incoming(), incoming()];
    advance(0.12);
    expect(engine.lives).toBe(4);
    advance(0.7);
    engine.enemyProjectiles = [incoming()];
    advance(0.12);
    expect(engine.lives).toBe(3);
  });

  it('jeda membekukan hindaran, antrean gerak, peluru musuh, dan langkah musuh', () => {
    engine.enemyProjectiles = [incoming()];
    engine.handleKey('ArrowDown');
    engine.handleKey('ArrowLeft');
    engine.handleKey('Escape');
    const shot = { ...engine.enemyProjectiles[0] };
    const timer = engine.dodgeTimer;
    const queued = engine.queuedDodge;
    const walk = engine.enemies[0].walkPhase;
    advance(2);
    engine.handleKey('ArrowLeft');
    expect(engine.enemyProjectiles[0]).toEqual(shot);
    expect(engine.dodgeTimer).toBe(timer);
    expect(engine.queuedDodge).toBe(queued);
    expect(engine.enemies[0].walkPhase).toBe(walk);
  });

  it('musuh yang sudah dikalahkan tidak bisa mengeluarkan tembakan baru', () => {
    engine.enemies = [enemy('BUG')];
    engine.enemies[0].attackTimer = 0.01;
    for (const key of 'BUG') engine.handleKey(key);
    advance(0.2);
    expect(engine.enemyProjectiles).toHaveLength(0);
  });

  it('membatasi penembak aktif dan jumlah peluru musuh agar keroyokan tetap bisa dimainkan', () => {
    engine.enemies = Array.from({ length: 3 }, (_, i) => ({
      ...enemy('HOAX', 900 + i * 60),
      attackTimer: 0,
    }));
    for (let i = 0; i < 5; i++) {
      for (const target of engine.enemies) target.attackTimer = 0;
      advance(0.025);
    }
    expect(engine.enemyProjectiles.length).toBeLessThanOrEqual(3);
    expect(engine.enemies[2].fireTimer ?? 0).toBe(0);
  });

  it('peluru musuh dibersihkan saat lawan terakhir level tumbang', () => {
    engine.levelKills = 4;
    engine.enemies = [enemy('BUG', 550)];
    engine.enemyProjectiles = [{ ...incoming(), x: 1100 }];
    type('BUG');
    advance(0.8);
    expect(engine.status).toBe('levelComplete');
    expect(engine.enemyProjectiles).toHaveLength(0);
    expect(engine.lives).toBe(5);
  });

  it('sendi mempertahankan panjang ruas pada posisi yang terjangkau dan tetap valid saat terlipat', () => {
    const start = { x: 0, y: -40 };
    const end = { x: 25, y: 0 };
    const knee = bendJoint(start, end, 29, 31, -1);
    expect(Math.hypot(knee.x - start.x, knee.y - start.y)).toBeCloseTo(29, 5);
    expect(Math.hypot(knee.x - end.x, knee.y - end.y)).toBeCloseTo(31, 5);
    const folded = bendJoint(start, start, 29, 31, -1);
    expect(Number.isFinite(folded.x) && Number.isFinite(folded.y)).toBe(true);
  });
});

describe('bank kata dan penyimpanan', () => {
  for (const style of ['shooting', 'boxing'] as const) {
    for (const battle of ['duel', 'horde'] as const) {
      it(`IT ${style}/${battle}: lawan biasa, bot, boss, efek kalah, dan ulti mengikuti tema`, () => {
        engine.menu();
        engine.setMode('developer');
        engine.setCombatStyle(style);
        engine.setBattleMode(battle);
        engine.start();
        const banks = {
          netizen: WORD_BANK.developerWords,
          spamBot: WORD_BANK.developer,
          boss: WORD_BANK.developerBoss,
        };
        for (const kind of ['netizen', 'spamBot', 'boss'] as const) {
          engine.enemies = [];
          engine.levelKills = 0;
          engine.spawn(kind);
          expect(engine.enemies).toHaveLength(1);
          expect(banks[kind]).toContain(engine.enemies[0].word);
          if (kind === 'boss')
            expect(
              engine.texts.some(
                (text) => text.text === 'BUG PRODUKSI MASUK ARENA!'
              )
            ).toBe(true);
          engine.ultimateCharge = 100;
          const spell = engine.ultimateWord;
          expect(DEVELOPER_ULTIMATE_WORDS).toContain(spell);
          engine.handleKey('Enter');
          type(spell);
          expect(engine.ultimateCasting).toBe(false);
          expect(engine.ultimateCharge).toBe(0);
          expect(engine.enemies).toHaveLength(0);
          expect(DEVELOPER_HIT_EFFECTS).toContain(engine.texts.at(-2)?.text);
        }
        expect(engine.ultimateWord).toBe('ROLLBACK');
        engine.ultimateCharge = 100;
        engine.beginUltimate();
        type('ROLLBACK');
        expect(engine.ultimateWord).toBe('REBOOT');
      });
    }
  }

  it('menghabiskan seluruh antrean sebelum mengulang serta menghindari pengulangan di batas antrean', () => {
    const queue = new ShuffleQueue(['HOAX', 'BUG', 'HALU']);
    let last = '';
    for (let round = 0; round < 20; round++) {
      const words = [queue.next(), queue.next(), queue.next()];
      expect(new Set(words).size).toBe(3);
      expect(words[0]).not.toBe(last);
      last = words[2];
    }
  });

  it('memilih kata yang belum aktif jika tersedia', () => {
    const queue = new ShuffleQueue(['HOAX', 'BUG', 'HALU']);
    expect(queue.next(['HOAX', 'BUG'])).toBe('HALU');
  });

  it('mempertahankan rekor yang lebih tinggi dan menangani penyimpanan yang diblokir', () => {
    saveRecord(500);
    saveRecord(100);
    expect(getRecord()).toBe(500);
    store.set('keyboard-warrior:record', 'NaN');
    expect(getRecord()).toBe(0);
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(getRecord()).toBe(0);
    expect(saveRecord(120)).toBe(120);
  });

  it('mempertahankan rekor selama sesi saat localStorage diblokir', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    engine.record = 500;
    for (let i = 0; i < 5; i++) {
      engine.enemyProjectiles = [incoming()];
      advance(0.12);
      if (i < 4) advance(0.7);
    }
    expect(engine.status).toBe('over');
    expect(engine.record).toBe(500);
  });
});

describe('lompatan dan ulti Keroyokan', () => {
  it('meloncat mengangkat tubuh dan titik tembak, menjaga target, lalu menerima lompatan berikutnya', () => {
    engine.enemies = [enemy('BUG')];
    engine.handleKey('B');
    const target = engine.targetId;
    const pressed = engine.pressed;
    engine.handleKey('ArrowUp');
    advance(JUMP_DURATION / 2);
    expect(engine.dodgeStyle).toBe('jump');
    expect(engine.playerMotion.lift).toBeGreaterThan(90);
    expect(engine.muzzle.y).toBeLessThan(220);
    expect(engine.targetId).toBe(target);
    expect(engine.pressed).toBe(pressed);
    engine.dodge();
    expect(engine.queuedDodge).toBe('jump');
    advance(JUMP_DURATION / 2 + 0.05);
    expect(engine.dodging).toBe(true);
    expect(engine.queuedDodge).toBeNull();
    advance(JUMP_DURATION);
    expect(engine.dodging).toBe(false);
    expect(engine.playerMotion.lift).toBe(0);
    engine.dodge('duck');
    expect(engine.dodgeTimer).toBe(DODGE_DURATION);
  });

  it('meloncat menghindari peluru dan pukulan tanpa kehilangan nyawa', () => {
    engine.enemyProjectiles = [incoming()];
    engine.dodge('jump');
    advance(0.12);
    expect(engine.lives).toBe(5);
    expect(engine.dodges).toBe(1);
    engine.menu();
    engine.setCombatStyle('boxing');
    engine.start();
    engine.enemies[0].attackTimer = 0.01;
    advance(0.025);
    advance(0.25);
    engine.dodge('jump');
    advance(0.4);
    expect(engine.lives).toBe(5);
    expect(engine.dodges).toBe(1);
  });

  it('Enter menyiapkan ulti dan kata ULTI tidak mengaktifkannya', () => {
    engine.enemies = [enemy('BUG'), enemy('HOAX')];
    engine.handleKey('Enter');
    expect(engine.ultimateCasting).toBe(true);
    expect(engine.ultimateWord).not.toBe('ULTI');
    expect(engine.enemies).toHaveLength(2);
    for (const key of 'ULTI') engine.handleKey(key);
    expect(engine.ultimateUses).toBe(0);
    expect(engine.ultimateCharge).toBe(100);
    expect(engine.snapshot.ultimateError).toBe(true);
    for (const key of engine.ultimateWord.toLowerCase()) engine.handleKey(key);
    expect(engine.enemies).toHaveLength(0);
    expect(engine.ultimateUses).toBe(1);
    expect(engine.ultimateCharge).toBe(0);
    expect(engine.kills).toBe(2);
    expect(gameAudio.play).toHaveBeenCalledWith('ultimate');
  });

  it('typo, Backspace, jeda, dan Tab pada kata ulti mempertahankan progres target', () => {
    const target = enemy('BUG');
    engine.enemies = [target];
    engine.handleKey('B');
    const score = engine.score;
    engine.beginUltimate();
    engine.handleKey('B');
    engine.handleKey('A');
    engine.handleKey('Backspace');
    expect(engine.ultimateProgress).toBe(1);
    expect(engine.score).toBe(score);
    engine.handleKey('Z');
    expect(engine.ultimateProgress).toBe(0);
    expect(target.progress).toBe(1);
    engine.handleKey('B');
    engine.handleKey('Escape');
    engine.handleKey('A');
    advance(2);
    expect(engine.ultimateProgress).toBe(1);
    expect(engine.status).toBe('paused');
    engine.handleKey('Escape');
    engine.handleKey('Tab');
    expect(engine.ultimateCasting).toBe(false);
    expect(engine.targetId).toBe(target.id);
    expect(engine.ultimateCharge).toBe(100);
    expect(target.progress).toBe(1);
    expect(engine.score).toBe(score);
  });

  it.each(['shooting', 'boxing'] as const)(
    'ulti %s membersihkan arena, peluru, dan serangan tertunda sekali saja',
    (style) => {
      engine.menu();
      engine.setCombatStyle(style);
      engine.start();
      engine.enemies = [enemy('BUG'), enemy('HOAX'), enemy('HALU')];
      engine.enemyProjectiles = [incoming()];
      engine.meleeStrikes = [
        { targetId: engine.enemies[0].id, remaining: 0.1, finisher: false },
      ];
      engine.beginUltimate();
      for (const key of engine.ultimateWord) engine.handleKey(key);
      expect(engine.enemies).toHaveLength(0);
      expect(engine.enemyProjectiles).toHaveLength(0);
      expect(engine.projectiles).toHaveLength(0);
      expect(engine.meleeStrikes).toHaveLength(0);
      expect(engine.kills).toBe(3);
      expect(engine.levelKills).toBe(3);
      expect(engine.lives).toBe(5);
      expect(
        vi
          .mocked(gameAudio.play)
          .mock.calls.filter(([sound]) => sound === 'ultimate')
      ).toHaveLength(1);
      advance(0.7);
      expect(engine.levelKills).toBe(3);
      expect(engine.lives).toBe(5);
    }
  );

  it.each(['shooting', 'boxing'] as const)(
    'pengetikan ulti %s menahan semua serangan dan spawn, termasuk saat typo atau jeda',
    (style) => {
      engine.menu();
      engine.setCombatStyle(style);
      engine.start();
      const target = enemy('BUG', style === 'boxing' ? BOX_CONTACT_X : 900);
      const queued = enemy('HOAX', 1100);
      engine.enemies = [target, queued];
      engine.handleKey('B');
      target.attackTimer = 0.01;
      target.counterPending = 0.01;
      target.punchTimer = 0.31;
      queued.attackTimer = 0.01;
      engine.enemyProjectiles = [incoming()];
      engine.beginUltimate();
      const held = structuredClone({
        enemies: engine.enemies,
        shots: engine.projectiles,
        hostile: engine.enemyProjectiles,
        strikes: engine.meleeStrikes,
      });
      const score = engine.score;
      const levelTime = engine.levelElapsed;
      vi.clearAllMocks();
      engine.handleKey('Z');
      advance(5);
      expect(engine.snapshot.ultimateError).toBe(false);
      engine.spawn();
      expect({
        enemies: engine.enemies,
        shots: engine.projectiles,
        hostile: engine.enemyProjectiles,
        strikes: engine.meleeStrikes,
      }).toEqual(held);
      expect(engine.lives).toBe(5);
      expect(engine.kills).toBe(0);
      expect(engine.score).toBe(score);
      expect(engine.levelElapsed).toBe(levelTime);
      expect(engine.ultimateCasting).toBe(true);
      expect(gameAudio.play).not.toHaveBeenCalledWith('shot');
      expect(gameAudio.play).not.toHaveBeenCalledWith('punch');
      expect(gameAudio.play).not.toHaveBeenCalledWith('punchHeavy');
      engine.handleKey('B');
      engine.handleKey('Escape');
      advance(2);
      engine.handleKey('A');
      expect(engine.ultimateProgress).toBe(1);
      engine.handleKey('Escape');
      advance(1);
      engine.handleKey('A');
      expect(engine.ultimateProgress).toBe(2);
      expect(engine.targetId).toBe(target.id);
      expect(target.progress).toBe(1);
      engine.handleKey('Tab');
      advance(0.05);
      expect(engine.ultimateCasting).toBe(false);
      expect(engine.ultimateCharge).toBe(100);
      expect(target.attackTimer).toBeGreaterThan(held.enemies[0].attackTimer!);
      expect(engine.levelElapsed).toBeGreaterThan(levelTime);
    }
  );

  it.each(['shooting', 'boxing'] as const)(
    'pembatalan ulti %s melanjutkan finisher tanpa musuh tersangkut atau dihitung dua kali',
    (style) => {
      engine.menu();
      engine.setCombatStyle(style);
      engine.start();
      const target = enemy('BUG', style === 'boxing' ? BOX_CONTACT_X : 650);
      engine.enemies = [target, enemy('HOAX', 1100)];
      for (const key of 'BUG') engine.handleKey(key);
      expect(engine.kills).toBe(1);
      expect(engine.levelKills).toBe(0);
      engine.beginUltimate();
      advance(5);
      expect(engine.enemies).toHaveLength(2);
      expect(engine.levelKills).toBe(0);
      engine.handleKey('Tab');
      advance(0.7);
      expect(engine.enemies).toHaveLength(1);
      expect(engine.enemies[0].word).toBe('HOAX');
      expect(engine.levelKills).toBe(1);
      expect(engine.kills).toBe(1);
      expect(engine.projectiles).toHaveLength(0);
      expect(engine.meleeStrikes).toHaveLength(0);
    }
  );

  it('kontrol menghindar tetap berjalan dan typo ulti tidak tertinggal setelah dibatalkan', () => {
    engine.beginUltimate();
    engine.handleKey('Z');
    engine.dodge('jump');
    engine.dodge('duck');
    advance(JUMP_DURATION + 0.05);
    expect(engine.dodging).toBe(true);
    expect(engine.dodgeStyle).toBe('duck');
    expect(engine.queuedDodge).toBeNull();
    engine.handleKey('Z');
    expect(engine.snapshot.ultimateError).toBe(true);
    engine.handleKey('Tab');
    expect(engine.snapshot.ultimateError).toBe(false);
  });

  it.each(['shooting', 'boxing'] as const)(
    'ulti %s membatasi pengetikan 8 detik lalu melanjutkan pertarungan tanpa membuang energi atau progres target',
    (style) => {
      engine.menu();
      engine.setCombatStyle(style);
      engine.start();
      const target = enemy('BUG', style === 'boxing' ? BOX_CONTACT_X : 900);
      engine.enemies = [target];
      engine.handleKey('B');
      target.attackTimer = 0.01;
      target.counterPending = 0.01;
      engine.beginUltimate();
      engine.handleKey('B');
      expect(engine.snapshot.ultimateTimeLeft).toBe(8);
      for (let i = 0; i < 159; i++) engine.update(0.05);
      expect(engine.ultimateCasting).toBe(true);
      expect(engine.lives).toBe(5);
      expect(engine.ultimateTimeLeft).toBeCloseTo(0.05);
      engine.update(0.05);
      expect(engine.ultimateCasting).toBe(false);
      expect(engine.ultimateTimeLeft).toBe(0);
      expect(engine.snapshot.ultimateTimedOut).toBe(true);
      expect(engine.ultimateProgress).toBe(0);
      expect(engine.ultimateCharge).toBe(100);
      expect(engine.ultimateUses).toBe(0);
      expect(engine.kills).toBe(0);
      expect(engine.lives).toBe(5);
      expect(target.progress).toBe(1);
      expect(engine.targetId).toBe(target.id);
      expect(
        engine.texts.some((text) => text.text === 'WAKTU ULTI HABIS!')
      ).toBe(true);
      engine.update(0.05);
      expect(target.attackTimer).toBeGreaterThan(0.01);
      engine.beginUltimate();
      expect(engine.ultimateTimeLeft).toBe(8);
      expect(engine.ultimateTimedOut).toBe(false);
      for (const key of engine.ultimateWord) engine.handleKey(key);
      expect(engine.ultimateCharge).toBe(0);
      expect(engine.ultimateTimeLeft).toBe(0);
      expect(engine.kills).toBe(1);
    }
  );

  it('jeda menghentikan batas waktu, sementara typo, Backspace, dan Enter tidak mengulang hitung mundur', () => {
    engine.beginUltimate();
    advance(3);
    const remaining = engine.ultimateTimeLeft;
    engine.handleKey('Z');
    engine.handleKey('B');
    engine.handleKey('Backspace');
    engine.handleKey('Enter');
    expect(engine.ultimateTimeLeft).toBe(remaining);
    engine.handleKey('Escape');
    advance(20);
    expect(engine.ultimateTimeLeft).toBe(remaining);
    expect(engine.ultimateCasting).toBe(true);
    engine.handleKey('Escape');
    advance(1);
    expect(engine.ultimateTimeLeft).toBeCloseTo(remaining - 1);
    engine.handleKey('Tab');
    expect(engine.ultimateTimeLeft).toBe(0);
    expect(engine.ultimateTimedOut).toBe(false);
    engine.beginUltimate();
    expect(engine.ultimateTimeLeft).toBe(8);
    engine.menu();
    expect(engine.ultimateTimeLeft).toBe(0);
    expect(engine.ultimateTimedOut).toBe(false);
  });

  it.each(['shooting', 'boxing'] as const)(
    'pemberitahuan melayang ulti %s muncul pada awal permainan dan sekali setiap energi kembali penuh',
    (style) => {
      engine.menu();
      engine.setCombatStyle(style);
      engine.start();
      const notices = () =>
        engine.texts.filter((text) => text.text === 'ULTI SIAP!');
      expect(notices()).toHaveLength(1);
      expect(notices()[0].x).toBe(engine.playerX + 25);
      expect(notices()[0].y).toBeLessThan(190);
      expect(notices()[0].color).toBe('#ed5037');
      engine.beginUltimate();
      expect(notices()).toHaveLength(0);
      for (const key of engine.ultimateWord) engine.handleKey(key);
      engine.enemies = [
        enemy('HOAX', style === 'boxing' ? BOX_CONTACT_X : 900),
      ];
      engine.ultimateCharge = 95;
      engine.handleKey('H');
      expect(notices()).toHaveLength(1);
      engine.handleKey('O');
      engine.handleKey('A');
      expect(notices()).toHaveLength(1);
      engine.menu();
      engine.setBattleMode('duel');
      engine.start();
      expect(notices()).toHaveLength(1);
    }
  );

  it('ulti menunggu energi penuh sebelum bisa digunakan', () => {
    engine.ultimateCharge = 95;
    engine.beginUltimate();
    expect(engine.ultimateCasting).toBe(false);
    engine.enemies = [enemy('BUG')];
    engine.handleKey('B');
    expect(engine.ultimateCharge).toBe(100);
    engine.beginUltimate();
    expect(engine.ultimateCasting).toBe(true);
  });

  it.each([
    ['duel', 'shooting'],
    ['duel', 'boxing'],
    ['horde', 'shooting'],
    ['horde', 'boxing'],
  ] as const)(
    'ulti %s %s bisa dipakai lagi setelah energi terisi, termasuk untuk boss',
    (mode, style) => {
      engine.menu();
      engine.setBattleMode(mode);
      engine.setCombatStyle(style);
      engine.start();
      expect(engine.ultimateReady).toBe(true);
      expect(engine.texts.some((text) => text.text === 'ULTI SIAP!')).toBe(
        true
      );
      engine.beginUltimate();
      const firstWord = engine.ultimateWord;
      for (const key of firstWord) engine.handleKey(key);
      expect(engine.ultimateCharge).toBe(0);
      expect(engine.kills).toBe(1);
      expect(engine.levelKills).toBe(1);
      engine.enemies = [
        enemy(
          'ABCDEFGHIJKLMNOPQRSTU',
          style === 'boxing' ? BOX_CONTACT_X : 1030
        ),
      ];
      engine.beginUltimate();
      expect(engine.ultimateCasting).toBe(false);
      for (const key of 'ABCDEFGHIJKLMNOPQRST') engine.handleKey(key);
      expect(engine.ultimateCharge).toBe(100);
      expect(engine.ultimateReady).toBe(true);
      expect(engine.texts.some((text) => text.text === 'ULTI SIAP!')).toBe(
        true
      );
      const target = engine.enemies[0];
      const position = target.x;
      target.kind = 'boss';
      target.attackTimer = 0.01;
      target.counterPending = 0.01;
      engine.beginUltimate();
      advance(7);
      expect(engine.lives).toBe(5);
      expect(target.x).toBe(position);
      expect(engine.ultimateTimeLeft).toBeCloseTo(1);
      expect(target.progress).toBe(20);
      expect(engine.ultimateWord).not.toBe(firstWord);
      for (const key of engine.ultimateWord) engine.handleKey(key);
      expect(engine.ultimateUses).toBe(2);
      expect(engine.ultimateCharge).toBe(0);
      expect(engine.kills).toBe(2);
      expect(engine.levelKills).toBe(2);
      expect(engine.enemies).toHaveLength(0);
      expect(engine.projectiles).toHaveLength(0);
      expect(engine.meleeStrikes).toHaveLength(0);
      advance(1.5);
      expect(engine.enemies.length).toBeGreaterThan(0);
      if (mode === 'duel') expect(engine.enemies).toHaveLength(1);
    }
  );

  it('energi penuh tetap bisa dipakai di sela lawan dan membersihkan peluru tanpa mengarang jumlah kill', () => {
    engine.menu();
    engine.setBattleMode('duel');
    engine.start();
    engine.enemies = [];
    engine.enemyProjectiles = [incoming()];
    expect(engine.ultimateReady).toBe(true);
    engine.handleKey('Enter');
    expect(engine.ultimateCasting).toBe(true);
    for (const key of engine.ultimateWord) engine.handleKey(key);
    expect(engine.ultimateUses).toBe(1);
    expect(engine.ultimateCharge).toBe(0);
    expect(engine.enemyProjectiles).toHaveLength(0);
    expect(engine.kills).toBe(0);
    expect(engine.levelKills).toBe(0);
    expect(engine.lives).toBe(5);
    advance(1.5);
    expect(engine.enemies).toHaveLength(1);
  });

  it.each(['shooting', 'boxing'] as const)(
    'By One %s langsung membuka ulti saat huruf terakhir mengisi energi, tanpa menggandakan kill',
    (style) => {
      engine.menu();
      engine.setBattleMode('duel');
      engine.setCombatStyle(style);
      engine.start();
      engine.enemies = [
        enemy('BUG', style === 'boxing' ? BOX_CONTACT_X : 1030),
      ];
      engine.ultimateCharge = 85;
      for (const key of 'BUG') engine.handleKey(key);
      expect(engine.enemies[0].finishing).toBe(true);
      expect(engine.ultimateReady).toBe(true);
      expect(engine.kills).toBe(1);
      expect(engine.levelKills).toBe(0);
      engine.beginUltimate();
      expect(engine.ultimateCasting).toBe(true);
      for (const key of engine.ultimateWord) engine.handleKey(key);
      expect(engine.kills).toBe(1);
      expect(engine.levelKills).toBe(1);
      expect(engine.enemies).toHaveLength(0);
      expect(engine.ultimateCharge).toBe(0);
      expect(engine.ultimateUses).toBe(1);
      advance(0.7);
      expect(engine.kills).toBe(1);
      expect(engine.levelKills).toBe(1);
    }
  );

  it('energi terisi dari huruf lawan, dengan kata baru setelah ulti digunakan', () => {
    engine.enemies = [enemy('BUG')];
    const firstWord = engine.ultimateWord;
    engine.beginUltimate();
    for (const key of firstWord) engine.handleKey(key);
    expect(engine.ultimateWord).not.toBe(firstWord);
    engine.beginUltimate();
    expect(engine.ultimateCasting).toBe(false);
    engine.enemies = [enemy('ABCDEFGHIJKLMNOPQRST')];
    type('ABCDEFGHIJKLMNOPQRST');
    expect(engine.ultimateCharge).toBe(100);
    expect(engine.ultimateUses).toBe(1);
  });

  it('ulti tidak menghitung ulang finisher, menyelesaikan level dengan benar, dan mempertahankan energi antarlevel', () => {
    engine.levelKills = 3;
    engine.kills = 3;
    engine.enemies = [enemy('BUG'), enemy('HOAX')];
    for (const key of 'BUG') engine.handleKey(key);
    expect(engine.kills).toBe(4);
    expect(engine.levelKills).toBe(3);
    engine.beginUltimate();
    for (const key of engine.ultimateWord) engine.handleKey(key);
    expect(engine.kills).toBe(5);
    expect(engine.levelKills).toBe(5);
    advance(1.6);
    expect(engine.status).toBe('levelComplete');
    expect(engine.kills).toBe(5);
    engine.nextLevel();
    expect(engine.level).toBe(2);
    expect(engine.ultimateCharge).toBe(0);
    expect(engine.ultimateCasting).toBe(false);
    expect(engine.ultimateUses).toBe(1);
  });
});
