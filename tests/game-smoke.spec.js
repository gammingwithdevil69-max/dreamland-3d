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


test('fireworks launch far over the ocean and move the camera upward', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(BASE_URL + '/?e2e=1', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.dreamlandReady === true, { timeout: 30000 });
  await page.locator('#go').click();
  await expect.poll(() => page.locator('#msg').textContent(), { timeout: 20000 }).toContain('Welcome to our island');
  await page.evaluate(() => window.__dreamlandTest.startFireworks());
  await expect.poll(() => page.evaluate(() => window.__dreamlandTest.getFireworksCamera().showActive), { timeout: 3000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__dreamlandTest.getFireworksCamera().directionY), { timeout: 5000 }).toBeGreaterThan(0.2);
  expect(errors).toEqual([]);
});

test('the swing stays still when empty, swings while occupied, then settles', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(BASE_URL + '/?e2e=1', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.dreamlandReady === true, { timeout: 30000 });
  await page.locator('#go').click();
  await expect.poll(() => page.locator('#msg').textContent(), { timeout: 20000 }).toContain('Welcome to our island');
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => Math.abs(window.__dreamlandTest.getSwingAngle()))).toBeLessThan(0.005);
  await page.evaluate(() => window.__dreamlandTest.startSwing());
  await expect.poll(() => page.evaluate(() => Math.abs(window.__dreamlandTest.getSwingAngle())), { timeout: 5000 }).toBeGreaterThan(0.06);
  await page.evaluate(() => window.__dreamlandTest.stopSwing());
  await expect.poll(() => page.evaluate(() => Math.abs(window.__dreamlandTest.getSwingAngle())), { timeout: 7000 }).toBeLessThan(0.015);
  expect(errors).toEqual([]);
});

test('island uses clean sand and sidewall materials without bump-map artifacts', async ({ page }) => {
  await page.goto(BASE_URL + '/?e2e=1', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.dreamlandReady === true, { timeout: 30000 });
  const materials = await page.evaluate(() => window.__dreamlandTest.getTextureState());
  expect(materials).toEqual({ islandHasMap: false, islandHasBump: false, sandHasMap: true, sandHasBump: false });
});
