export interface LevelRules {
  number: number;
  title: string;
  goal: number;
  minLength: number;
  maxLength: number;
  botEvery: number;
  speed: number;
  spawnInterval: number;
  maxEnemies: number;
  counterSpeed: number;
  bossAtEnd: boolean;
  description: string;
}

const LEVELS: Omit<LevelRules, 'number'>[] = [
  {
    title: 'Pemanasan',
    goal: 5,
    minLength: 3,
    maxLength: 5,
    botEvery: 0,
    speed: 0.9,
    spawnInterval: 3.6,
    maxEnemies: 3,
    counterSpeed: 0.9,
    bossAtEnd: false,
    description: 'Lima lawan dengan kata pendek. Cari ritmemu dulu.',
  },
  {
    title: 'Mulai Panas',
    goal: 6,
    minLength: 4,
    maxLength: 7,
    botEvery: 4,
    speed: 1.1,
    spawnInterval: 3,
    maxEnemies: 4,
    counterSpeed: 1.05,
    bossAtEnd: true,
    description:
      'Lawan lebih cepat, bot mulai datang, dan boss menunggu di akhir.',
  },
  {
    title: 'Lawan Jago',
    goal: 7,
    minLength: 5,
    maxLength: 9,
    botEvery: 3,
    speed: 1.3,
    spawnInterval: 2.5,
    maxEnemies: 5,
    counterSpeed: 1.2,
    bossAtEnd: true,
    description:
      'Kata makin panjang dan balasan tinju lebih cepat. Jaga akurasi!',
  },
  {
    title: 'Mental Baja',
    goal: 8,
    minLength: 6,
    maxLength: 12,
    botEvery: 2,
    speed: 1.5,
    spawnInterval: 2,
    maxEnemies: 6,
    counterSpeed: 1.4,
    bossAtEnd: true,
    description:
      'Lebih banyak frasa, serangan lebih rapat, dan boss di penghujung ronde.',
  },
  {
    title: 'Arena Legenda',
    goal: 10,
    minLength: 6,
    maxLength: 14,
    botEvery: 2,
    speed: 1.7,
    spawnInterval: 1.6,
    maxEnemies: 7,
    counterSpeed: 1.6,
    bossAtEnd: true,
    description:
      'Ujian mental baja: sepuluh lawan yang sudah jago, termasuk boss terakhir.',
  },
];

export function getLevel(number: number): LevelRules {
  const level = Math.max(1, Math.floor(number));
  const base = LEVELS[Math.min(level, LEVELS.length) - 1];
  const extra = Math.max(0, level - LEVELS.length);
  return {
    ...base,
    number: level,
    title: extra ? `Legenda ${extra + 1}` : base.title,
    goal: Math.min(16, base.goal + extra),
    speed: Math.min(2.2, base.speed + extra * 0.06),
    spawnInterval: Math.max(0.95, base.spawnInterval - extra * 0.08),
    maxEnemies: Math.min(8, base.maxEnemies + extra),
    counterSpeed: Math.min(1.9, base.counterSpeed + extra * 0.04),
  };
}
