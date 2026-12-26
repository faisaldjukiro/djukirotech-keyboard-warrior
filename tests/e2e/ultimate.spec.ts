import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function lockTarget(page: Page) {
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    await page.keyboard.press(letter);
    if (await page.locator('.target-word').count()) return;
  }
  throw new Error('Target tidak ditemukan');
}

for (const style of ['Tembak', 'Tinju']) {
  test(`meloncat ${style} bisa diklik berulang tanpa cooldown dan ketikan tetap tersimpan`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.getByRole('button', { name: style, exact: true }).click();
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await lockTarget(page);
    const typed = await page.locator('.target-word span').innerText();
    const jump = page.getByRole('button', { name: 'Meloncat', exact: true });
    await jump.click();
    await page.clock.runFor(250);
    await expect(jump).toBeEnabled();
    await expect(jump).toHaveClass(/dodging/);
    await page.screenshot({
      path: `test-results/20-meloncat-${style.toLowerCase()}.png`,
      fullPage: true,
    });
    await jump.click();
    await expect(jump).toContainText('LOMPAT LAGI SIAP');
    await page.clock.runFor(550);
    await expect(jump).toBeEnabled();
    await expect(jump).toHaveClass(/dodging/);
    await expect(jump).not.toContainText('LOMPAT LAGI SIAP');
    await expect(page.locator('.target-word span')).toHaveText(typed);
    const scroll = await page.evaluate(() => scrollY);
    await page.keyboard.press('ArrowUp');
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
    await expect(jump).toBeEnabled();
    await expect(
      page.getByRole('button', { name: 'Merunduk', exact: true })
    ).toBeEnabled();
    await expect(
      page.getByRole('button', { name: 'Mengelak mundur', exact: true })
    ).toBeEnabled();
    await expect(page.locator('.ultimate-panel')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Siapkan ulti' })
    ).toBeEnabled();
  });

  test(`ulti By One ${style} bisa dipakai, diisi kembali, dan digunakan lagi saat siap`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.getByRole('button', { name: style, exact: true }).click();
    await expect(page.getByRole('button', { name: /By One/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await expect(page.locator('.ultimate-panel')).toContainText('ULTI ARENA');
    await expect(
      page.getByRole('button', { name: 'Siapkan ulti' })
    ).toBeEnabled();
    await page.clock.runFor(100);
    await page.screenshot({
      path: `test-results/26-ulti-by-one-${style.toLowerCase()}.png`,
      fullPage: true,
    });
    if (style === 'Tinju')
      await page.getByRole('button', { name: 'Siapkan ulti' }).click();
    else await page.keyboard.press('Enter');
    const firstWord = await page.locator('.ultimate-word').innerText();
    await expect(
      page.getByRole('timer', { name: 'Sisa waktu mengetik ulti' })
    ).toContainText('8.0 dtk');
    await page.clock.runFor(7000);
    await expect(page.getByLabel('5 dari 5 nyawa')).toBeVisible();
    await expect(page.locator('.ultimate-protection')).toBeVisible();
    await page.keyboard.type(firstWord.toLowerCase());
    await expect(
      page.getByRole('progressbar', { name: 'Progres level 1' })
    ).toHaveAttribute('aria-valuenow', '1');
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '0');
    await page.clock.runFor(1300);
    await page.keyboard.press('Enter');
    await expect(page.locator('.ultimate-cast')).toHaveCount(0);
    for (let i = 0; i < 8; i++) {
      await lockTarget(page);
      const word = (await page.locator('.target-word').innerText()).trim();
      await page.keyboard.type(word.slice(1));
      await page.clock.runFor(1300);
      if (
        await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).isVisible()
      ) {
        await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).click();
      }
      if (
        (await page
          .getByRole('progressbar', { name: 'Energi ulti' })
          .getAttribute('aria-valuenow')) === '100'
      )
        break;
      await expect(
        page.getByRole('button', { name: 'Siapkan ulti' })
      ).toBeDisabled();
    }
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '100');
    await expect(
      page.getByRole('button', { name: 'Siapkan ulti' })
    ).toBeEnabled();
    await expect(page.locator('.ultimate-notice')).toContainText(
      'ULTI SUDAH TERBUKA!'
    );
    const kills = Number(
      await page.locator('.level-progress').getAttribute('aria-valuenow')
    );
    await page.keyboard.press('Enter');
    const nextWord = await page.locator('.ultimate-word').innerText();
    expect(nextWord).not.toBe(firstWord);
    await page.keyboard.type(nextWord.toLowerCase());
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '0');
    await expect(page.locator('.level-progress')).toHaveAttribute(
      'aria-valuenow',
      String(kills + 1)
    );
    expect(errors).toEqual([]);
  });

  test(`ulti Keroyokan ${style} harus diselesaikan lewat kata khusus dan menghabiskan energi`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.getByRole('button', { name: style, exact: true }).click();
    await page.getByRole('button', { name: /Keroyokan/ }).click();
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await expect(page.locator('.ultimate-notice')).toContainText(
      'ULTI SUDAH TERBUKA!'
    );
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('ArrowUp');
      await page.clock.runFor(500);
    }
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '100');
    if (style === 'Tinju')
      await page.getByRole('button', { name: 'Siapkan ulti' }).click();
    else await page.keyboard.press('Enter');
    const word = (await page.locator('.ultimate-word').innerText()).trim();
    expect(word).not.toBe('ULTI');
    await expect(page.locator('.ultimate-protection')).toHaveText(
      'KETIK ULTI · SEMUA SERANGAN DITAHAN'
    );
    await expect(page.locator('.ultimate-notice')).toBeHidden();
    await page.clock.runFor(1000);
    const heldArena = await page
      .locator('canvas')
      .evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
    await page.clock.runFor(6000);
    expect(
      await page
        .locator('canvas')
        .evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL())
    ).toBe(heldArena);
    await expect(page.getByLabel('5 dari 5 nyawa')).toBeVisible();
    await expect(
      page.getByRole('progressbar', { name: 'Progres level 1' })
    ).toHaveAttribute('aria-valuenow', '0');
    await page.keyboard.type('ulti');
    await expect(page.locator('.ultimate-cast')).toContainText(
      'ULANGI KATANYA'
    );
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '100');
    await page.clock.runFor(500);
    await expect(page.locator('.ultimate-panel')).not.toHaveClass(
      /typing-error/
    );
    await page.keyboard.type(word.toLowerCase());
    await expect(page.locator('.ultimate-cast')).toHaveCount(0);
    await expect(page.locator('.ultimate-protection')).toHaveCount(0);
    await expect(page.locator('.ultimate-notice')).toBeHidden();
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '0');
    await expect(
      page.getByRole('progressbar', { name: 'Progres level 1' })
    ).toHaveAttribute('aria-valuenow', '3');
    await expect(page.locator('.arena-bottomline')).toContainText(
      '03 MUSUH KALAH'
    );
    await page.clock.runFor(200);
    await page.screenshot({
      path: `test-results/21-ulti-${style.toLowerCase()}.png`,
      fullPage: true,
    });
    await page.clock.runFor(1200);
    await page.keyboard.press('Enter');
    await expect(page.locator('.ultimate-cast')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Siapkan ulti' })
    ).toBeDisabled();
    expect(errors).toEqual([]);
  });

  test(`pemberitahuan melayang dan batas 8 detik ulti ${style} menghormati jeda serta mempertahankan progres saat waktu habis`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const labels = new Set<string>();
      Object.assign(window, { ultimateCanvasLabels: labels });
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (
        ...args: Parameters<CanvasRenderingContext2D['fillText']>
      ) {
        if (args[0] === 'ULTI SIAP!' || args[0] === 'WAKTU ULTI HABIS!')
          labels.add(args[0]);
        return fillText.apply(this, args);
      };
    });
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.getByRole('button', { name: style, exact: true }).click();
    await page.getByRole('button', { name: /Keroyokan/ }).click();
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await page.clock.runFor(100);
    expect(
      await page.evaluate(() =>
        (
          window as unknown as { ultimateCanvasLabels: Set<string> }
        ).ultimateCanvasLabels.has('ULTI SIAP!')
      )
    ).toBe(true);
    await page.screenshot({
      path: `test-results/24-ulti-siap-${style.toLowerCase()}.png`,
      fullPage: true,
    });
    await lockTarget(page);
    const progress = await page.locator('.target-word span').innerText();
    await page.keyboard.press('Enter');
    const timer = page.getByRole('timer', { name: 'Sisa waktu mengetik ulti' });
    await expect(timer).toContainText('8.0 dtk');
    await page.keyboard.press('B');
    await page.clock.runFor(3000);
    const remaining = Number((await timer.innerText()).match(/[\d.]+/)![0]);
    expect(remaining).toBeGreaterThan(4.8);
    expect(remaining).toBeLessThan(5.2);
    await page.keyboard.press('Z');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter');
    expect(Number((await timer.innerText()).match(/[\d.]+/)![0])).toBeLessThan(
      5.2
    );
    await page.keyboard.press('Escape');
    const pausedTime = await timer.innerText();
    await page.clock.runFor(10000);
    await expect(timer).toHaveText(pausedTime);
    await page.keyboard.press('Escape');
    await page.clock.runFor(4700);
    await expect(timer).toHaveClass(/urgent/);
    await expect(page.locator('.ultimate-cast')).toBeVisible();
    await expect(page.getByLabel('5 dari 5 nyawa')).toBeVisible();
    await page.screenshot({
      path: `test-results/25-ulti-hitung-mundur-${style.toLowerCase()}.png`,
      fullPage: true,
    });
    await page.clock.runFor(400);
    await expect(timer).toHaveCount(0);
    await expect(page.locator('.ultimate-cast')).toHaveCount(0);
    await expect(page.locator('.ultimate-notice')).toContainText(
      'WAKTU ULTI HABIS'
    );
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '100');
    await expect(page.locator('.target-word span')).toHaveText(progress);
    expect(
      await page.evaluate(() =>
        (
          window as unknown as { ultimateCanvasLabels: Set<string> }
        ).ultimateCanvasLabels.has('WAKTU ULTI HABIS!')
      )
    ).toBe(true);
    await page.keyboard.press('Enter');
    await expect(timer).toContainText('8.0 dtk');
    const word = await page.locator('.ultimate-word').innerText();
    await page.keyboard.type(word.toLowerCase());
    await expect(timer).toHaveCount(0);
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '0');
  });
}

test('pemberitahuan ulti muncul kembali setelah energi terisi dan ulti berikutnya memakai kata baru', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: /Keroyokan/ }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await page.keyboard.press('Enter');
  const firstWord = await page.locator('.ultimate-word').innerText();
  await page.keyboard.type(firstWord);
  await expect(page.locator('.ultimate-notice')).toBeHidden();
  for (let i = 0; i < 8; i++) {
    if (
      await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).isVisible()
    ) {
      await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).click();
    }
    // Allow a replacement to enter while dodging existing shots.
    for (let tick = 0; tick < 8; tick++) {
      await page.keyboard.press('ArrowUp');
      await page.clock.runFor(500);
    }
    await lockTarget(page);
    const word = (await page.locator('.target-word').innerText()).trim();
    await page.keyboard.type(word.slice(1));
    await page.clock.runFor(1500);
    if (
      await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).isVisible()
    ) {
      await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).click();
    }
    if (
      (await page
        .getByRole('progressbar', { name: 'Energi ulti' })
        .getAttribute('aria-valuenow')) === '100'
    )
      break;
    await expect(page.locator('.ultimate-notice')).toBeHidden();
  }
  await expect(
    page.getByRole('progressbar', { name: 'Energi ulti' })
  ).toHaveAttribute('aria-valuenow', '100');
  await expect(page.locator('.ultimate-notice')).toContainText(
    'ULTI SUDAH TERBUKA!'
  );
  for (let tick = 0; tick < 12; tick++) {
    if (await page.getByRole('button', { name: 'Siapkan ulti' }).isEnabled())
      break;
    await page.keyboard.press('ArrowUp');
    await page.clock.runFor(500);
  }
  await expect(
    page.getByRole('button', { name: 'Siapkan ulti' })
  ).toBeEnabled();
  await page.screenshot({
    path: 'test-results/23-ulti-terbuka-kembali.png',
    fullPage: true,
  });
  await page.keyboard.press('Enter');
  await expect(page.locator('.ultimate-word')).not.toHaveText(firstWord);
  const secondWord = await page.locator('.ultimate-word').innerText();
  await page.keyboard.type(secondWord);
  await expect(
    page.getByRole('progressbar', { name: 'Energi ulti' })
  ).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('.ultimate-notice')).toBeHidden();
});

test('kontrol meloncat dan ulti muat di layar kecil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /Keroyokan/ }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect(
    page.getByRole('button', { name: 'Meloncat', exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Merunduk', exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Mengelak mundur', exact: true })
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  await page.getByRole('button', { name: 'Siapkan ulti' }).click();
  await expect(page.locator('.ultimate-word')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
  await page.screenshot({
    path: 'test-results/22-ulti-seluler.png',
    fullPage: true,
  });
});
