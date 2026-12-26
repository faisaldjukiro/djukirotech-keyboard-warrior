import { describe, expect, it } from 'vitest';
import {
  boxingLabelLayout,
  layoutBoxingLabels,
  wrapLabelText,
} from '../src/game/labels';
import { WORD_BANK } from '../src/data/words';
import type { Enemy } from '../src/game/engine';

const measure = (text: string, size: number) => text.length * size * 0.6;
const enemy = (
  id: number,
  word: string,
  x: number,
  kind: Enemy['kind'] = 'spamBot'
) => ({ id, word, x, y: 370, kind });

describe('label kata Tinju', () => {
  it('membungkus kata sambil menjaga setiap huruf, spasi, dan indeks progres', () => {
    for (const word of [
      'GORENGANKU BUKAN PROMO',
      'TYPESCRIPT MINTA KEPASTIAN',
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    ]) {
      const lines = wrapLabelText(word, 96, (text) => measure(text, 14));
      expect(lines.map((line) => line.text).join('')).toBe(word);
      let progress = 0;
      for (const line of lines) {
        expect(line.start).toBe(progress);
        expect(measure(line.text, 14)).toBeLessThanOrEqual(96);
        progress += line.text.length;
      }
    }
  });

  it('kasus pada screenshot: frasa panjang terpisah dari CILOK dan label pemain', () => {
    const layouts = layoutBoxingLabels(
      [enemy(1, 'GORENGANKU BUKAN PROMO', 640), enemy(2, 'CILOK', 785)],
      1280,
      measure
    );
    const front = layouts.get(1)!;
    const queued = layouts.get(2)!;
    expect(front.top + front.height + 4).toBeLessThan(queued.top - 22);
    expect(front.top + front.height + 4).toBeLessThan(194); // Label KAMU!
    expect(front.lines.map((line) => line.text).join('')).toBe(
      'GORENGANKU BUKAN PROMO'
    );
    expect(queued.lines.map((line) => line.text).join('')).toBe('CILOK');
  });

  it('semua frasa antrean muat, terbaca, dan tidak melewati tiga baris', () => {
    for (const word of [
      ...WORD_BANK.netizen,
      ...WORD_BANK.spamBot,
      ...WORD_BANK.developerWords,
      ...WORD_BANK.developer,
    ]) {
      const layout = boxingLabelLayout(
        enemy(1, word, 785),
        true,
        1280,
        measure
      )!;
      expect(layout.width, word).toBeLessThanOrEqual(124.001);
      expect(layout.lines.length, word).toBeLessThanOrEqual(3);
      expect(layout.fontSize, word).toBeGreaterThanOrEqual(11);
      expect(layout.top + layout.height).toBe(243);
      expect(layout.lines.map((line) => line.text).join('')).toBe(word);
    }
  });

  it('boss dengan kalimat terpanjang tetap terpisah dari antrean', () => {
    const queued = boxingLabelLayout(
      enemy(2, 'TYPESCRIPT MINTA KEPASTIAN', 785),
      true,
      1280,
      measure
    )!;
    for (const word of [...WORD_BANK.boss, ...WORD_BANK.developerBoss]) {
      const layout = boxingLabelLayout(
        enemy(1, word, 660, 'boss'),
        false,
        1280,
        measure
      )!;
      expect(layout.top + layout.height + 4, word).toBeLessThan(
        queued.top - 22
      );
      expect(layout.left).toBeGreaterThanOrEqual(20);
      expect(layout.left + layout.width).toBeLessThanOrEqual(1260);
      expect(layout.lines.map((line) => line.text).join('')).toBe(word);
    }
  });

  it('antrean yang sedang berjalan rapat tetap memiliki ruang untuk setiap kotak dan caption', () => {
    const layouts = layoutBoxingLabels(
      [
        enemy(4, 'BUILD KURANG KASIH SAYANG', 835),
        enemy(2, 'CILOK', 785),
        enemy(1, 'GORENGANKU BUKAN PROMO', 640),
        enemy(3, 'TYPESCRIPT MINTA KEPASTIAN', 810),
      ],
      1280,
      measure
    );
    let previousCenter = -Infinity;
    for (const id of [2, 3, 4]) {
      const layout = layouts.get(id)!;
      const center = layout.left + layout.width / 2;
      expect(center - previousCenter).toBeGreaterThanOrEqual(145 - 0.001);
      previousCenter = center;
    }
  });

  it('lawan di luar layar tidak menumpuk label di tepi kanan', () => {
    const layouts = layoutBoxingLabels(
      Array.from({ length: 8 }, (_, i) =>
        enemy(i, 'SERVER MINTA LIBUR', 640 + i * 145)
      ),
      1280,
      measure
    );
    expect([...layouts.keys()]).toEqual([0, 1, 2, 3]);
    for (const layout of layouts.values())
      expect(layout.left + layout.width + 4).toBeLessThanOrEqual(1280);
  });
});
