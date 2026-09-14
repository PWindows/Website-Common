import { defineConfig } from '@playwright/test';
import path from 'node:path';

const selected = process.env.BROWSER_SITE;
const sites = ['website', 'shop'].filter(name => !selected || name === selected);
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  timeout: 30_000,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { browserName: 'chromium', viewport: { width: 1280, height: 900 }, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: sites.map(name => {
    const port = name === 'website' ? 4175 : 4176;
    const root = process.env[`${name.toUpperCase()}_SITE_DIR`];
    if (!root) throw new Error(`Set ${name.toUpperCase()}_SITE_DIR to the built site directory`);
    return { command: `node serve.mjs ${port}`, env: { STATIC_ROOT: path.resolve(root) }, url: `http://127.0.0.1:${port}`, reuseExistingServer: false };
  }),
});
