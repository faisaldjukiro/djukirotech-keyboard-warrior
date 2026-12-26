import { expect, test } from '@playwright/test';
import type { Enemy } from '../../src/game/engine';

for (const mode of ['netizen', 'developer'] as const) {
  test(`Tinju ${mode}: label panjang dan antrean terbaca tanpa tumpang tindih`, async ({
    page,
  }) => {
    await page.goto('/');
    const result = await page.evaluate(async (mode) => {
      const enginePath = '/src/game/engine.ts';
      const rendererPath = '/src/game/renderer.ts';
      const { GameEngine } = await import(enginePath);
      const { renderArena } = await import(rendererPath);
      const engine = new GameEngine();
      engine.status = 'playing';
      engine.combatStyle = 'boxing';
      engine.battleMode = 'horde';
      engine.mode = mode;
      const words =
        mode === 'netizen'
          ? [
              'GORENGANKU BUKAN PROMO',
              'CILOK',
              'BANGUN MASIH BUFFERING',
              'GAJI NUMPANG LEWAT',
            ]
          : [
              'BACKUP BUKAN BACKUP KALAU BELUM PERNAH DICOBA RESTORE',
              'TYPESCRIPT MINTA KEPASTIAN',
              'BUILD KURANG KASIH SAYANG',
              'SERVER MINTA LIBUR',
            ];
      const progress = words[0].length - 3;
      engine.enemies = [
        ...words,
        'LABEL TIDAK BOLEH MENUMPUK',
        'DI LUAR LAYAR',
      ].map((word, i): Enemy => ({
        id: i,
        word,
        kind: i === 0 && mode === 'developer' ? 'boss' : 'spamBot',
        x: 640 + i * 145,
        y: 370,
        progress: i === 0 ? progress : 0,
        speed: 0,
        phase: 0,
        errorUntil: 0,
      }));
      engine.targetId = 0;
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 490;
      canvas.dataset.testid = 'label-scene';
      canvas.style.cssText =
        'position:fixed;left:0;top:0;z-index:999;width:1280px;max-width:100vw;height:auto;background:#f6f3e9';
      document.body.append(canvas);
      const ctx = canvas.getContext('2d')!;
      const boxes: { x: number; y: number; width: number; height: number }[] =
        [];
      const letters: {
        text: string;
        x: number;
        y: number;
        width: number;
        size: number;
        color: string;
      }[] = [];
      const strokeRect = ctx.strokeRect.bind(ctx);
      ctx.strokeRect = (x, y, width, height) => {
        if (width >= 60 && height >= 30) boxes.push({ x, y, width, height });
        strokeRect(x, y, width, height);
      };
      const fillText = ctx.fillText.bind(ctx);
      ctx.fillText = (text, x, y, maxWidth) => {
        if (text.length === 1)
          letters.push({
            text,
            x,
            y,
            width: ctx.measureText(text).width,
            size: Number(ctx.font.match(/([\d.]+)px/)![1]),
            color: String(ctx.fillStyle),
          });
        if (maxWidth === undefined) fillText(text, x, y);
        else fillText(text, x, y, maxWidth);
      };
      renderArena(ctx, engine, 0);
      return {
        boxes: boxes.filter((_, i) => i % 2 === 1),
        letters,
        words,
        progress,
      };
    }, mode);
    expect(result.boxes).toHaveLength(4);
    expect(result.letters.map((letter) => letter.text).join('')).toBe(
      result.words.join('')
    );
    expect(
      result.letters
        .slice(0, result.progress)
        .every((letter) => letter.color === '#65804d')
    ).toBe(true);
    expect(
      result.letters
        .slice(result.progress, result.words[0].length)
        .every((letter) => letter.color === '#292b27')
    ).toBe(true);
    for (let i = 0, offset = 0; i < result.boxes.length; i++) {
      const box = result.boxes[i];
      const letters = result.letters.slice(
        offset,
        offset + result.words[i].length
      );
      for (const letter of letters) {
        expect(letter.x).toBeGreaterThanOrEqual(box.x + 13.9);
        expect(letter.x + letter.width).toBeLessThanOrEqual(
          box.x + box.width - 13.9
        );
        expect(letter.y - letter.size).toBeGreaterThanOrEqual(box.y);
        expect(letter.y + 5).toBeLessThanOrEqual(box.y + box.height);
      }
      for (const other of result.boxes.slice(i + 1)) {
        const overlaps =
          box.x < other.x + other.width + 4 &&
          box.x + box.width + 4 > other.x &&
          box.y - 22 < other.y + other.height + 4 &&
          box.y + box.height + 4 > other.y - 22;
        expect(overlaps).toBe(false);
      }
      offset += result.words[i].length;
    }
    if (mode === 'developer')
      expect(
        new Set(
          result.letters
            .slice(0, result.words[0].length)
            .map((letter) => letter.y)
        ).size
      ).toBeGreaterThan(1);
    await page
      .getByTestId('label-scene')
      .screenshot({ path: `test-results/label-tinju-${mode}.png` });
  });
}
