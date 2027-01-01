const { test, expect } = require('@playwright/test');

// Re-run against each deployed production commit; fail on any first-party boot error.
const BASE_URL = process.env.GAME_URL || 'https://dreamland-3d.onrender.com';

test('mobile browser can boot the 3D game and enter the island', async ({ page }) => {
  const pageErrors = [];
  const firstPartyFailures = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('requestfailed', request => {
    if (request.url().startsWith(BASE_URL)) {
      firstPartyFailures.push(request.url() + ' :: ' + (request.failure()?.errorText || 'request failed'));
    }
  });

  const health = await page.request.get(BASE_URL + '/healthz');
  expect(health.status(), 'health endpoint').toBe(200);
  expect(await health.json()).toMatchObject({ ok: true, service: 'dreamland-3d' });

  const response = await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
  expect(response && response.status(), 'homepage HTTP status').toBe(200);
  await expect(page.locator('#go')).toBeVisible();

  // Catch a module 404, syntax error, missing Three.js build, or WebGL startup failure.
  await page.waitForFunction(() => window.dreamlandReady === true, { timeout: 30000 });
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(pageErrors, 'browser runtime errors before entering').toEqual([]);

  await page.locator('#go').click();
  await expect.poll(async () => page.locator('#msg').textContent(), {
    message: 'the game should connect and complete the island join',
    timeout: 20000
  }).toContain('Welcome to our island');

  expect(pageErrors, 'browser runtime errors after entering').toEqual([]);
  expect(firstPartyFailures, 'failed first-party requests').toEqual([]);
});
