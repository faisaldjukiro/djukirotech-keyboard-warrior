import { describe, expect, it } from 'vitest';
import { createWordQueues, WORD_BANK } from '../src/data/words';
import { getLevel } from '../src/game/levels';

describe('kamus tema', () => {
  it('seluruh kata unik dalam kategorinya dan dapat diketik dengan kontrol permainan', () => {
    for (const [name, words] of Object.entries(WORD_BANK)) {
      expect(new Set(words).size, name).toBe(words.length);
      for (const word of words)
        expect(word, name).toMatch(/^[A-Z]+(?: [A-Z]+)*$/);
    }
    expect(
      Object.values(WORD_BANK).reduce((sum, words) => sum + words.length, 0)
    ).toBeGreaterThanOrEqual(1500);
  });

  for (const mode of ['netizen', 'developer'] as const) {
    it(`${mode}: setiap jenis lawan menghabiskan kamus temanya tanpa campuran atau pengulangan`, () => {
      const queues = createWordQueues(mode);
      const expected =
        mode === 'developer'
          ? {
              netizen: WORD_BANK.developerWords,
              spamBot: WORD_BANK.developer,
              boss: WORD_BANK.developerBoss,
            }
          : {
              netizen: WORD_BANK.netizen,
              spamBot: WORD_BANK.spamBot,
              boss: WORD_BANK.boss,
            };
      for (const kind of ['netizen', 'spamBot', 'boss'] as const) {
        const firstRound = Array.from({ length: expected[kind].length }, () =>
          queues[kind].next()
        );
        expect(new Set(firstRound)).toEqual(new Set(expected[kind]));
        expect(firstRound).toHaveLength(new Set(firstRound).size);
        expect(queues[kind].next()).not.toBe(firstRound.at(-1));
      }
    });

    it(`${mode}: semua level memiliki banyak pilihan sesuai batas panjang kata`, () => {
      const bank =
        mode === 'developer' ? WORD_BANK.developerWords : WORD_BANK.netizen;
      for (let level = 1; level <= 6; level++) {
        const { minLength, maxLength } = getLevel(level);
        const eligible = bank.filter(
          (word) => word.length >= minLength && word.length <= maxLength
        );
        expect(eligible.length).toBeGreaterThan(30);
        const queue = createWordQueues(mode, minLength, maxLength).netizen;
        expect(
          new Set(Array.from({ length: eligible.length }, () => queue.next()))
        ).toEqual(new Set(eligible));
      }
    });
  }

  it('IT tidak mengambil potongan kata umum dari kalimat atau kamus Netizen', () => {
    const queue = createWordQueues('developer').netizen;
    const words = Array.from({ length: WORD_BANK.developerWords.length }, () =>
      queue.next()
    );
    for (const fragment of [
      'KOPI',
      'HABIS',
      'KURANG',
      'TIDUR',
      'TERUS',
      'NANTI',
      'DIKIT',
      'SEMUA',
      'HOAX',
      'JULID',
    ]) {
      expect(words).not.toContain(fragment);
    }
    expect(WORD_BANK.developer).toContain('SERVER MINTA LIBUR');
    expect(WORD_BANK.developerBoss).toContain(
      'FIX SATU BUG MALAH BUKA CABANG TIGA'
    );
  });
});
