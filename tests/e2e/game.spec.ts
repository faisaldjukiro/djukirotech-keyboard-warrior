import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { WORD_BANK } from '../../src/data/words';

async function lockTarget(page: Page) {
  // Cari huruf awal dengan input pemain biasa, lalu baca indikator target di HUD.
  for (const char of 'abcdefghijklmnopqrstuvwxyz') {
    await page.keyboard.press(char);
    if (await page.locator('.target-word').count())
      return (await page.locator('.target-word').innerText()).trim();
  }
  throw new Error('Tidak menemukan huruf awal target');
}

test('pilihan mode, bantuan, audio, ketikan, jeda, game over, dan rekor lokal', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await expect(
    page.getByRole('heading', { name: /Ketik cepat\. Bikin mereka diam\./ })
  ).toBeVisible();
  await expect(page.getByLabel('5 dari 5 nyawa')).toBeVisible();
  await expect(page.locator('.hearts .heart.full')).toHaveCount(5);
  await page.screenshot({ path: 'test-results/01-markas.png', fullPage: true });

  await page.getByRole('button', { name: 'Cara main' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Tutup cara main' })
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'IT', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'IT', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Bisukan suara' }).click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Aktifkan suara' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Aktifkan suara' }).click();
  await page.getByRole('button', { name: /Keroyokan/ }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect(page.locator('.start-card')).toHaveCount(0);
  await page.clock.runFor(500);

  const word = await lockTarget(page);
  expect(word.length).toBeGreaterThan(1);
  await page.keyboard.type(word.slice(1).toLowerCase());
  await expect(page.locator('.arena-bottomline')).toContainText('01');
  await page.screenshot({
    path: 'test-results/02-bertarung.png',
    fullPage: true,
  });

  const scrollBefore = await page.evaluate(() => scrollY);
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('heading', { name: 'LAGI REHAT.' })
  ).toBeVisible();
  const time = await page.locator('.timer').innerText();
  await page.clock.runFor(5000);
  expect(await page.locator('.timer').innerText()).toBe(time);
  await page.getByRole('button', { name: 'LANJUTKAN PERANG' }).click();

  await page.getByRole('button', { name: 'Cara main' }).click();
  await page.keyboard.press('p');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Tutup cara main' })
  ).toBeFocused();
  await expect(
    page.getByRole('heading', { name: 'LAGI REHAT.' })
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'LANJUTKAN PERANG' }).click();

  for (let i = 0; i < 45; i++) {
    if (await page.getByRole('heading', { name: 'MENTAL KENA!' }).count())
      break;
    await page.clock.runFor(1000);
  }
  await expect(
    page.getByRole('heading', { name: 'MENTAL KENA!' })
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    Number(localStorage.getItem('keyboard-warrior:record'))
  );
  expect(saved).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/03-hasil.png', fullPage: true });
  await page.getByRole('button', { name: 'MAIN LAGI' }).click();
  await expect(page.locator('.score-stat strong')).toHaveText('00000');
  await expect(page.getByLabel('5 dari 5 nyawa')).toBeVisible();
  await page.reload();
  await expect(page.locator('.record strong')).not.toHaveText('00000');
  expect(errors).toEqual([]);
});

test('layar kecil tetap menampilkan tombol mulai dan tidak melebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'MULAI PERANG' })
  ).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  await page.screenshot({
    path: 'test-results/04-seluler.png',
    fullPage: true,
  });
});

for (const style of ['Tembak', 'Tinju']) {
  test(`tema IT ${style} memakai kata teknologi dan ulti REBOOT, serta menjeda saat kehilangan fokus`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.getByRole('button', { name: 'IT', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'IT', exact: true })
    ).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: style, exact: true }).click();
    await expect(page.locator('.start-card h2')).toContainText('Bug');
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await expect(page.locator('.arena-topline')).toContainText('/ IT /');
    const word = await lockTarget(page);
    expect(WORD_BANK.developerWords).toContain(word);
    expect(word.length).toBeGreaterThanOrEqual(3);
    expect(word.length).toBeLessThanOrEqual(5);
    await page.keyboard.type(word.slice(1));
    await page.clock.runFor(1000);
    await expect(page.locator('.arena-bottomline')).toContainText(
      '01 MUSUH KALAH'
    );
    await page.keyboard.press('Enter');
    await expect(page.locator('.ultimate-word')).toHaveText('REBOOT');
    await page.keyboard.type('REBOOT');
    await expect(page.locator('.ultimate-word')).toHaveCount(0);
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '0');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(
      page.getByRole('heading', { name: 'LAGI REHAT.' })
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText(
      'Bug-nya bisa nunggu.'
    );
  });
}

test('By One menjadi pilihan awal dan menampilkan peluru yang terbang sebelum musuh terpental', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await expect(page.getByRole('button', { name: /By One/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect(page.locator('.battle-badge')).toContainText('1 LAWAN 1');
  const word = await lockTarget(page);
  await page.keyboard.type(word.slice(1));
  await page.clock.runFor(130);
  await page.screenshot({
    path: 'test-results/05-peluru-by-one.png',
    fullPage: true,
  });
  await page.clock.runFor(1100);
  await expect(page.locator('.arena-bottomline')).toContainText(
    '01 MUSUH KALAH'
  );
  await page.screenshot({
    path: 'test-results/06-penantang-baru.png',
    fullPage: true,
  });
});

test('Tinju bisa dipilih, pemain memukul KO, dan musuh membalas', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: 'Tinju', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Tinju', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: 'Tembak', exact: true })
  ).toHaveAttribute('aria-pressed', 'false');
  await page.screenshot({
    path: 'test-results/07-pilihan-tinju.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect(page.locator('.combat-badge')).toHaveText('TINJU');
  await expect(page.locator('.boxing-status')).toContainText('MUSUH MEMBALAS');
  const word = await lockTarget(page);
  await page.keyboard.type(word.slice(1));
  await page.clock.runFor(90);
  await page.screenshot({
    path: 'test-results/08-jab-tinju.png',
    fullPage: true,
  });
  await page.clock.runFor(1100);
  await expect(page.locator('.arena-bottomline')).toContainText(
    '01 MUSUH KALAH'
  );
  await page.clock.runFor(6500);
  await expect(page.locator('.hearts')).not.toHaveAttribute(
    'aria-label',
    '5 dari 5 nyawa'
  );
  await page.screenshot({
    path: 'test-results/09-musuh-membalas.png',
    fullPage: true,
  });
  for (let i = 0; i < 45; i++) {
    if (await page.getByRole('heading', { name: 'MENTAL KENA!' }).count())
      break;
    await page.clock.runFor(1000);
  }
  await expect(
    page.getByRole('heading', { name: 'MENTAL KENA!' })
  ).toBeVisible();
  await page.getByRole('button', { name: 'MAIN LAGI' }).click();
  await expect(page.locator('.combat-badge')).toHaveText('TINJU');
  expect(errors).toEqual([]);
});

test('pilihan Tinju tetap muat di layar kecil dan dapat diganti ke Tembak', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Tinju', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'MULAI PERANG' })
  ).toBeInViewport();
  await page.screenshot({
    path: 'test-results/10-tinju-seluler.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Tembak', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Tembak', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
});

test('P tetap mengetik dan Esc menjeda meskipun sedang mengunci target', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await lockTarget(page);
  const progress = await page.locator('.target-word').innerText();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('heading', { name: 'LAGI REHAT.' })
  ).toBeVisible();
  await page.keyboard.press('p');
  await expect(
    page.getByRole('heading', { name: 'LAGI REHAT.' })
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.target-word')).toHaveText(progress);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'LAGI REHAT.' })).toHaveCount(
    0
  );
});

test('level 1 selesai, lanjut level 2, dan progres ronde baru dimulai', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  for (let i = 0; i < 5; i++) {
    const word = await lockTarget(page);
    await page.keyboard.type(word.slice(1));
    await page.clock.runFor(1300);
  }
  await expect(
    page.getByRole('heading', { name: 'LEVEL 1 SELESAI!' })
  ).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: 'Progres level 1' })
  ).toHaveAttribute('aria-valuenow', '5');
  await page.screenshot({
    path: 'test-results/11-level-selesai.png',
    fullPage: true,
  });
  const score = await page.locator('.score-stat strong').innerText();
  await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).click();
  await expect(page.locator('.level-number')).toHaveText('LEVEL 02');
  await expect(
    page.getByRole('progressbar', { name: 'Progres level 2' })
  ).toHaveAttribute('aria-valuenow', '0');
  await expect(
    page.getByRole('progressbar', { name: 'Progres level 2' })
  ).toHaveAttribute('aria-valuemax', '6');
  await expect(page.locator('.score-stat strong')).toHaveText(score);
  await page.screenshot({
    path: 'test-results/12-level-dua.png',
    fullPage: true,
  });
});

test('semua MP3 yang disediakan bisa dimuat dan berisi audio non-senyap', async ({
  page,
}) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const modulePath = '/src/game/audio.ts';
    const { AUDIO_FILES, BATTLE_MUSIC } = await import(modulePath);
    const analyze = async (url: string) => {
      const context = new OfflineAudioContext(2, 1, 48000);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Audio gagal dimuat: ${url}`);
      const buffer = await context.decodeAudioData(
        await response.arrayBuffer()
      );
      const samples = buffer.getChannelData(0);
      let energy = 0;
      let peak = 0;
      for (let i = 1; i < samples.length; i++) {
        energy += samples[i] ** 2;
        peak = Math.max(peak, Math.abs(samples[i]));
      }
      return { energy, duration: buffer.duration, peak };
    };
    return {
      punch: await analyze(AUDIO_FILES.punch),
      shot: await analyze(AUDIO_FILES.shot),
      battle: await Promise.all(BATTLE_MUSIC.map(analyze)),
      dodge: await analyze(AUDIO_FILES.dodge),
      defeat: await analyze(AUDIO_FILES.defeat),
      ultimate: await analyze(AUDIO_FILES.ultimate),
    };
  });
  expect(result.punch.energy).toBeGreaterThan(0.01);
  expect(result.shot.energy).toBeGreaterThan(0.01);
  expect(result.battle.length).toBeGreaterThanOrEqual(2);
  for (const music of result.battle) expect(music.energy).toBeGreaterThan(0.01);
  expect(result.dodge.energy).toBeGreaterThan(0.01);
  expect(result.defeat.energy).toBeGreaterThan(0.01);
  expect(result.ultimate.energy).toBeGreaterThan(0.01);
  expect(result.punch.duration).toBeLessThan(result.shot.duration);
  for (const music of result.battle) expect(music.duration).toBeGreaterThan(9);
  for (const sound of [
    result.punch,
    result.shot,
    result.dodge,
    result.defeat,
    result.ultimate,
    ...result.battle,
  ])
    expect(Number.isFinite(sound.peak)).toBe(true);
});

test('brand djukirotech tampil pada header, footer, judul tab, dan favicon', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle(
    'Keyboard Warrior — Game Mengetik Stickman | djukirotech'
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /game mengetik stickman gratis/
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    /index, follow/
  );
  await expect(page.locator('.game-description')).toContainText(
    'game mengetik stickman gratis'
  );
  await expect(
    page.getByRole('link', { name: 'djukirotech, halaman utama' })
  ).toBeVisible();
  await expect(page.locator('.footer-brand')).toContainText('djukirotech');
  const icon = await page.request.get('/favicon.svg');
  expect(icon.ok()).toBe(true);
});

test.describe('HTML awal untuk pengunjung tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('penjelasan game tetap terbaca tanpa JavaScript', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: 'Keyboard Warrior — Game Mengetik Stickman dari djukirotech',
      })
    ).toBeVisible();
    await expect(page.locator('#root')).toContainText(
      'Game adu ketik Bahasa Indonesia gratis'
    );
    expect(await page.locator('noscript').textContent()).toContain(
      'Aktifkan JavaScript'
    );
  });
});

test('musuh menembak dari tempatnya dan pemain merunduk untuk menghindari peluru', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  for (let i = 0; i < 90; i++) {
    if (
      (await page.locator('.ranged-status').innerText()).includes(
        'MUSUH MEMBIDIK'
      )
    )
      break;
    await page.clock.runFor(100);
  }
  await expect(page.locator('.ranged-status')).toContainText('MUSUH MEMBIDIK');
  await page.clock.runFor(600);
  await expect(page.locator('.ranged-status')).toContainText('MUSUH MEMBIDIK');
  await expect(page.locator('.hearts')).toHaveAttribute(
    'aria-label',
    '5 dari 5 nyawa'
  );
  await page.screenshot({
    path: 'test-results/17-bidikan-pelan.png',
    fullPage: true,
  });
  for (let i = 0; i < 30; i++) {
    if (
      (await page.locator('.ranged-status').innerText()).includes(
        'PELURU DATANG'
      )
    )
      break;
    await page.clock.runFor(100);
  }
  await expect(page.locator('.ranged-status')).toContainText('PELURU DATANG');
  await page.screenshot({
    path: 'test-results/13-tembakan-musuh.png',
    fullPage: true,
  });
  for (let i = 0; i < 80; i++) {
    if (
      (await page.locator('.ranged-status').innerText()).includes(
        'HINDARI SEKARANG'
      )
    )
      break;
    await page.clock.runFor(30);
  }
  await expect(page.locator('.ranged-status')).toContainText(
    'HINDARI SEKARANG'
  );
  const scrollBefore = await page.evaluate(() => scrollY);
  await page.keyboard.press('ArrowDown');
  await page.clock.runFor(210);
  expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
  await page.screenshot({
    path: 'test-results/14-merunduk-peluru.png',
    fullPage: true,
  });
  await page.clock.runFor(330);
  await expect(page.locator('.dodge-count b')).toHaveText('1');
  await expect(page.locator('.hearts')).toHaveAttribute(
    'aria-label',
    '5 dari 5 nyawa'
  );
  await page.keyboard.press('Escape');
  const time = await page.locator('.timer').innerText();
  await page.clock.runFor(2000);
  expect(await page.locator('.timer').innerText()).toBe(time);
});

test('Keroyokan menampilkan penembak di tiga posisi tetap tanpa bertumpuk', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const origins = new Set<number>();
    Object.assign(window, { shooterOrigins: origins });
    const translate = CanvasRenderingContext2D.prototype.translate;
    CanvasRenderingContext2D.prototype.translate = function (
      x: number,
      y: number
    ) {
      if (y === 370 && x >= 550 && x <= 1200) origins.add(x);
      return translate.call(this, x, y);
    };
  });
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: /Keroyokan/ }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await page.clock.runFor(8000);
  const positions = await page.evaluate(() =>
    [
      ...(window as unknown as { shooterOrigins: Set<number> }).shooterOrigins,
    ].sort((a, b) => a - b)
  );
  expect(positions).toEqual([650, 870, 1090]);
  await page.screenshot({
    path: 'test-results/16-penembak-posisi-tetap.png',
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test('pukulan tinju bisa dihindari dengan langkah mundur', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: 'Tinju', exact: true }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  for (let i = 0; i < 70; i++) {
    if (
      (await page.locator('.boxing-status').innerText()).includes(
        'ANCANG-ANCANG'
      )
    )
      break;
    await page.clock.runFor(100);
  }
  await expect(page.locator('.boxing-status')).toContainText('ANCANG-ANCANG');
  await page.clock.runFor(600);
  await expect(page.locator('.hearts')).toHaveAttribute(
    'aria-label',
    '5 dari 5 nyawa'
  );
  await page.screenshot({
    path: 'test-results/18-ancang-ancang-tinju.png',
    fullPage: true,
  });
  for (let i = 0; i < 60; i++) {
    if (
      (await page.locator('.boxing-status').innerText()).includes(
        'HINDARI SEKARANG'
      )
    )
      break;
    await page.clock.runFor(30);
  }
  await expect(page.locator('.boxing-status')).toContainText(
    'HINDARI SEKARANG'
  );
  await page.keyboard.press('ArrowLeft');
  await page.clock.runFor(230);
  await page.screenshot({
    path: 'test-results/15-menghindari-tinju.png',
    fullPage: true,
  });
  await page.clock.runFor(260);
  await expect(page.locator('.dodge-count b')).toHaveText('1');
  await expect(page.locator('.hearts')).toHaveAttribute(
    'aria-label',
    '5 dari 5 nyawa'
  );
});
