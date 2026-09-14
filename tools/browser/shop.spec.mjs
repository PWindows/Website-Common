import { test, expect } from '@playwright/test';

test.skip(process.env.BROWSER_SITE === 'website', 'Shop only');
const base = 'http://127.0.0.1:4176';
const player = { username: 'TestPlayer', uuid: '0123456789abcdef0123456789abcdef' };

async function seedPlayer(page, extra = {}) {
  await page.addInitScript(value => sessionStorage.setItem('pwindows_player_lookup_v2', JSON.stringify(value)), { ...player, ...extra });
}

test('catalog and product templates fit narrow and wide screens', async ({ page }) => {
  await seedPlayer(page);
  for (const locale of ['', '/ar-sa']) {
    for (const route of ['/products/', '/products/1300']) {
      await page.goto(`${base}${locale}${route}`);
      for (const width of [320, 375, 540, 768, 1440]) {
        await page.setViewportSize({ width, height: 740 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(page.locator('main h1')).toBeVisible();
      }
    }
  }
});

test('catalog filters actually hide cards and empty states', async ({ page }) => {
  await seedPlayer(page);
  await page.goto(`${base}/products/`);
  const cards = page.locator('.grid-item');
  expect(await cards.count()).toBeGreaterThan(1);
  await page.locator('#shop-search').fill('no-such-bundle');
  await expect(page.locator('.grid-item:visible')).toHaveCount(0);
  await expect(page.locator('#no-results')).toBeVisible();
  await page.locator('#shop-search').fill('');
  await page.locator('.cat-btn[data-cat="coins"]').click();
  await expect(page.locator('.grid-item[data-cat="donate"]')).toBeHidden();
  await expect(page.locator('.grid-item[data-cat="coins"]').first()).toBeVisible();
  await expect(page.locator('#no-results')).toBeHidden();
  await expect(page.locator('#cart-count')).toBeHidden();
});

test('tokenless lookup survives navigation and legacy null tokens', async ({ page }) => {
  await page.route('https://api.pwindows.qzz.io/shop/login?*', route => route.fulfill({ json: { exists: true, ...player } }));
  await page.goto(base);
  await page.locator('#gate-username').fill(player.username);
  await page.locator('#gate-enter-btn').click();
  await expect(page.locator('#gate-title')).toBeVisible();
  await expect(page.locator('#gate-player-name')).toHaveText(player.username);
  await expect(page.locator('#gate-player-name')).toBeFocused();
  await page.locator('#gate-shop-link').click();
  await expect(page).toHaveURL(/\/products\/?$/);
  await expect(page.locator('#shop-user-name')).toHaveText(player.username);
  await page.evaluate(() => {
    const saved = JSON.parse(sessionStorage.getItem('pwindows_player_lookup_v2'));
    saved.lookupToken = null;
    sessionStorage.setItem('pwindows_player_lookup_v2', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator('#shop-user-name')).toHaveText(player.username);
});

test('cart preserves detail price and announces prelaunch checkout', async ({ page }) => {
  await seedPlayer(page);
  await page.goto(`${base}/products/1300`);
  await page.locator('[data-currency-select]').selectOption('USD');
  await expect(page.locator('#buy-price')).toContainText('14.00');
  await page.locator('#buy-btn').click();
  const cart = page.locator('#cart-sidebar');
  await expect(cart).toHaveAttribute('role', 'dialog');
  await expect(cart).toHaveAttribute('aria-modal', 'true');
  await expect(page.locator('#cart-discount-row')).toBeHidden();
  await page.locator('#cart-checkout-btn').click();
  await expect(page.locator('#cart-status')).toContainText(/coming soon|not available|not ready/i);
  expect(await page.locator('#cart-status').evaluate(e => Boolean(e.closest('[inert]')))).toBe(false);
  await page.locator('#cart-close').click();
  expect(await page.evaluate(() => document.activeElement !== document.body && !document.activeElement.disabled)).toBe(true);
  await page.locator('[data-currency-select]').selectOption('MYR');
  await expect(page.locator('#buy-price')).toContainText('57.49');
  await expect(page.locator('#buy-btn')).toBeEnabled();
  await expect(page.locator('#buy-price')).toContainText('57.49');
});

test('cart remains usable when localStorage is blocked', async ({ page }) => {
  await seedPlayer(page);
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }));
  await page.goto(`${base}/products/1300`);
  await page.locator('#buy-btn').click();
  await expect(page.locator('#cart-items')).toContainText('1300');
  await expect(page.locator('#cart-storage-notice')).toBeVisible();
  await expect(page.locator('#cart-storage-notice')).not.toBeEmpty();
});

test('lookup does not offer navigation after sessionStorage fails', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }));
  await page.route('https://api.pwindows.qzz.io/shop/login?*', route => route.fulfill({ json: { exists: true, ...player } }));
  await page.goto(base);
  await page.locator('#gate-username').fill(player.username);
  await page.locator('#gate-enter-btn').click();
  await expect(page.locator('#gate-error')).not.toBeEmpty();
  await expect(page.locator('#gate-success')).toBeHidden();
  await expect(page.locator('#gate-enter-btn')).toBeEnabled();
});

test('stalled lookup times out and can be retried', async ({ page }) => {
  await page.clock.install();
  await page.route('https://api.pwindows.qzz.io/shop/login?*', () => {});
  await page.goto(base);
  await page.locator('#gate-username').fill(player.username);
  await page.locator('#gate-enter-btn').click();
  await expect(page.locator('#gate-enter-btn')).toBeDisabled();
  await page.clock.fastForward(15_100);
  await expect(page.locator('#gate-error')).toContainText(/time|long|retry|try again/i);
  await expect(page.locator('#gate-enter-btn')).toBeEnabled();
  await expect(page.locator('#gate-username')).toBeEnabled();
});

test('empty promo Apply removes an earlier code', async ({ page }) => {
  await seedPlayer(page);
  await page.goto(`${base}/products/`);
  await page.locator('#cart-btn').click();
  await page.locator('#cart-promo-input').fill('OLDPROMO');
  await page.locator('#cart-promo-btn').click();
  await page.locator('#cart-promo-input').fill('');
  await page.locator('#cart-promo-btn').click();
  expect(await page.evaluate(() => localStorage.getItem('pwindows_promo'))).toBeNull();
});
