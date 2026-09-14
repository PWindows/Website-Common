import { test, expect } from '@playwright/test';

test.skip(process.env.BROWSER_SITE === 'shop', 'Website only');
const base = 'http://127.0.0.1:4175';

test('content templates fit narrow and wide screens in LTR and RTL', async ({ page }) => {
  for (const locale of ['', '/ar-sa']) {
    for (const route of ['/staff', '/games', '/articles', '/departments/']) {
      await page.goto(`${base}${locale}${route}`);
      for (const width of [320, 375, 540, 768, 1440]) {
        await page.setViewportSize({ width, height: 740 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(page.locator('main h1')).toBeVisible();
      }
    }
  }
});

test('staff profiles are keyboard links with independent social links', async ({ page }) => {
  for (const route of ['/staff', '/departments/unity']) {
    await page.goto(`${base}${route}`);
    const profile = page.locator('.staff-card-link').first();
    await page.locator('.skip-link').focus();
    let found = false;
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      if (await profile.evaluate(e => e === document.activeElement)) { found = true; break; }
    }
    expect(found).toBe(true);
    const href = await profile.getAttribute('href');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`${base}${href}`);
  }
});

test('flip cards preserve keyboard access and narrow mouse controls', async ({ page }) => {
  await page.goto(base);
  const card = page.locator('[data-flip-card]').first();
  await page.locator('.hero-motion-toggle').focus();
  await page.keyboard.press('Tab');
  await expect(card).toBeFocused();
  await expect(card).toHaveClass(/is-flipped/);
  await expect(card.locator('.flip-card-back')).not.toHaveAttribute('inert', '');
  await page.keyboard.press('Escape');
  await expect(card).not.toHaveClass(/is-flipped/);
  await expect(card).toBeFocused();
  await page.setViewportSize({ width: 375, height: 812 });
  const open = card.locator('.flip-card-toggle');
  await open.click();
  const back = card.locator('.flip-card-back-toggle');
  await expect(back).toBeVisible();
  await expect(back).toBeFocused();
  await expect(card.locator('.flip-card-front')).toHaveAttribute('inert', '');
  await back.click();
  await expect(open).toBeFocused();
  await expect(card.locator('.flip-card-back')).toHaveAttribute('inert', '');
});

test('touch cards stay button-driven after focus leaves, and mouse can resume hover', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true });
  await context.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = query => {
      const result = matchMedia(query);
      if (query.includes('any-hover: hover') && query.includes('any-pointer: fine')) {
        Object.defineProperty(result, 'matches', { value: true });
      }
      return result;
    };
  });
  const page = await context.newPage();
  await page.goto(base);
  const card = page.locator('[data-flip-card]').first();
  // A hybrid device reports fine/hover capability as well as touch events.
  await card.dispatchEvent('pointerdown', { pointerType: 'touch', bubbles: true });
  await card.locator('.flip-card-toggle').tap();
  await expect(card.locator('.flip-card-back-toggle')).toBeVisible();
  await page.locator('.hero-motion-toggle').focus();
  await expect(card).not.toHaveClass(/precise-interaction/);
  await expect(card.locator('.flip-card-toggle')).toBeVisible();
  await card.hover();
  await expect(card).toHaveClass(/precise-interaction/);
  await context.close();
});

test('hero animation pauses, resumes, and respects reduced motion', async ({ page }) => {
  await page.goto(base);
  const control = page.locator('[data-hero-motion-toggle]');
  const word = page.locator('#hero-words .word').first();
  await expect(control).toBeVisible();
  await control.click();
  await expect(word).toHaveCSS('animation-play-state', 'paused');
  await control.click();
  await expect(word).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(control).toBeHidden();
  await expect(word).toHaveCSS('transform', 'none');
});
