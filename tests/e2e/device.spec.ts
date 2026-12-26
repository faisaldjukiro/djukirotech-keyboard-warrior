import { devices, expect, test } from '@playwright/test';

for (const name of ['Pixel 7', 'iPhone 13', 'iPad Pro 11']) {
  test.describe(name, () => {
    const { userAgent, viewport, deviceScaleFactor, isMobile, hasTouch } =
      devices[name];
    test.use({ userAgent, viewport, deviceScaleFactor, isMobile, hasTouch });
    test('menampilkan pemberitahuan desktop dan memblokir permainan meski layar diputar', async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/');
      await expect(page.getByRole('alert')).toContainText(
        'desktop atau laptop dengan keyboard fisik'
      );
      await expect(
        page.getByRole('heading', { name: 'BUKA DI DESKTOP.' })
      ).toBeVisible();
      await expect(page.locator('canvas, .arena-panel')).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'MULAI PERANG' })
      ).toHaveCount(0);
      await page.keyboard.press('Enter');
      await page.keyboard.type('BADAI');
      await expect(page.locator('canvas')).toHaveCount(0);
      await page.screenshot({
        path: `test-results/desktop-only-${name.replace(/ /g, '-')}.png`,
        fullPage: true,
      });
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(page.getByRole('alert')).toBeVisible();
      await expect(page.locator('.arena-panel')).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}

test('iPad dalam mode situs desktop tetap diblokir', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      userAgent: {
        value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1',
      },
      platform: { value: 'MacIntel' },
      maxTouchPoints: { value: 5 },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('desktop dengan jendela kecil tetap dapat memulai permainan', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Jeda permainan' })
  ).toBeEnabled();
});
