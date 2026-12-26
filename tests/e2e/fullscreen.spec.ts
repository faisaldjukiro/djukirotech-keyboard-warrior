import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function start(page: Page, style: string) {
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: style, exact: true }).click();
  await page.getByRole('button', { name: /Keroyokan/ }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
}

async function expectPanelFitsScreen(page: Page) {
  const bounds = await page.locator('.arena-panel').boundingBox();
  const viewport = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
  }));
  expect(bounds!.x).toBeCloseTo(0);
  expect(bounds!.y).toBeCloseTo(0);
  expect(bounds!.width).toBeCloseTo(viewport.width);
  expect(bounds!.height).toBeCloseTo(viewport.height);
  await expect(page.locator('.hud')).toBeInViewport();
  await expect(page.locator('.arena-bottomline')).toBeInViewport();
  await expect(
    page.getByRole('button', { name: 'Meloncat', exact: true })
  ).toBeInViewport();
  expect(
    await page.locator('.arena-viewport').evaluate((el) => el.clientHeight)
  ).toBeGreaterThan(80);
  const exit = page.getByRole('button', {
    name: 'Keluar layar penuh',
    exact: true,
  });
  await expect(exit).toBeInViewport();
  await expect(exit).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('.site-footer')).toBeHidden();
}

for (const style of ['Tembak', 'Tinju']) {
  test(`layar penuh ${style} hanya membesarkan panel, mempertahankan ulti, dan Esc menjeda`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await start(page, style);
    await page.keyboard.press('Enter');
    await page.keyboard.press('B');
    await expect(page.locator('.ultimate-word > span')).toHaveText('B');
    await page
      .getByRole('button', { name: 'Layar penuh pertarungan', exact: true })
      .click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.fullscreenElement?.classList.contains('arena-panel')
        )
      )
      .toBe(true);
    await expectPanelFitsScreen(page);
    // Header/footer stay outside the element promoted to the fullscreen layer.
    expect(
      await page.evaluate(() =>
        document.fullscreenElement?.querySelector(
          '.site-header, .site-footer, .page-intro'
        )
      )
    ).toBeNull();
    await page.clock.runFor(100);
    await page.screenshot({
      path: `test-results/fullscreen-${style.toLowerCase()}.png`,
      fullPage: true,
    });
    await page
      .getByRole('button', { name: 'Jeda permainan', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'LAGI REHAT.' })
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Keluar layar penuh', exact: true })
      .click();
    await expect
      .poll(() => page.evaluate(() => document.fullscreenElement === null))
      .toBe(true);
    await expect(
      page.getByRole('heading', { name: 'LAGI REHAT.' })
    ).toBeVisible();
    await expect(page.locator('.ultimate-word > span')).toHaveText('B');
    await page
      .getByRole('button', { name: 'Layar penuh pertarungan', exact: true })
      .click();
    await page.getByRole('button', { name: 'LANJUTKAN PERANG' }).click();
    await page.keyboard.press('Escape');
    await expect
      .poll(() => page.evaluate(() => document.fullscreenElement === null))
      .toBe(true);
    await expect(
      page.getByRole('heading', { name: 'LAGI REHAT.' })
    ).toBeVisible();
    await page.getByRole('button', { name: 'LANJUTKAN PERANG' }).click();
    const word = await page.locator('.ultimate-word').innerText();
    await page.keyboard.type(word.slice(1));
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '0');
    expect(errors).toEqual([]);
  });
}

test('keluar dari layar penuh lewat browser menjeda tanpa menghapus progres', async ({
  page,
}) => {
  await start(page, 'Tembak');
  await page.keyboard.press('Enter');
  await page.keyboard.press('B');
  await page
    .getByRole('button', { name: 'Layar penuh pertarungan', exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement !== null))
    .toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect(
    page.getByRole('heading', { name: 'LAGI REHAT.' })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Layar penuh pertarungan', exact: true })
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.ultimate-word > span')).toHaveText('B');
});

for (const width of [390, 844]) {
  test(`panel tetap memenuhi layar ${width}px jika fullscreen browser tidak tersedia`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 390 });
    await page.addInitScript(() => {
      Element.prototype.requestFullscreen = () =>
        Promise.reject(new Error('Fullscreen unavailable'));
    });
    await start(page, 'Tinju');
    await page
      .getByRole('button', { name: 'Layar penuh pertarungan', exact: true })
      .click();
    await expect(page.locator('.arena-panel')).toHaveClass(/arena-fullscreen/);
    await expectPanelFitsScreen(page);
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe(
      'hidden'
    );
    await page.keyboard.press('Enter');
    await page.clock.resume();
    await expectPanelFitsScreen(page);
    await expect
      .poll(() =>
        page.locator('canvas').evaluate((canvas) => {
          const data = (canvas as HTMLCanvasElement)
            .getContext('2d')!
            .getImageData(
              0,
              0,
              (canvas as HTMLCanvasElement).width,
              (canvas as HTMLCanvasElement).height
            ).data;
          return data.some((value, index) => index % 4 === 3 && value > 0);
        })
      )
      .toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight)
    ).toBeLessThanOrEqual(await page.evaluate(() => innerHeight));
    await page.screenshot({
      path: `test-results/fullscreen-${width}px.png`,
      fullPage: true,
    });
    await page.keyboard.press('Escape');
    await expect(page.locator('.arena-panel')).not.toHaveClass(
      /arena-fullscreen/
    );
    await expect(
      page.getByRole('heading', { name: 'LAGI REHAT.' })
    ).toBeVisible();
    await expect(page.locator('.site-header')).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  });
}
