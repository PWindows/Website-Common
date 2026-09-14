import { test, expect } from '@playwright/test';

for (const site of ['website', 'shop'].filter(name => !process.env.BROWSER_SITE || process.env.BROWSER_SITE === name)) {
  const base = `http://127.0.0.1:${site === 'website' ? 4175 : 4176}`;
  test(`${site}: skip link and menu keyboard lifecycle`, async ({ page }) => {
    await page.goto(base);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
    await page.setViewportSize({ width: 375, height: 812 });
    const menu = page.locator('#hamburger');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('main')).toHaveAttribute('inert', '');
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
    const first = page.locator('#mobileMenu a[href]').first();
    await expect(first).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(menu).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();
    await menu.click();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await menu.click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('main')).not.toHaveAttribute('inert', '');
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden');
  });

  for (const locale of ['', '/ar-sa', '/he-il']) {
    test(`${site}: ${locale || 'English'} responsive logo and footer`, async ({ page }) => {
      await page.goto(`${base}${locale}/`);
      for (const width of [320, 375, 540, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => {
          const logo = document.querySelector('.logo').getBoundingClientRect();
          return Math.abs(logo.x + logo.width / 2 - innerWidth / 2);
        })).toBeLessThan(2);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        expect(overflow).toBe(false);
        if (width <= 540) {
          const rects = await page.locator('.footer-column').evaluateAll(elements => elements.map(e => e.getBoundingClientRect().toJSON()));
          for (let i = 1; i < rects.length; i++) expect(rects[i].top).toBeGreaterThanOrEqual(rects[i - 1].bottom - 1);
        }
      }
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main h1')).toBeVisible();
    });
  }
}
