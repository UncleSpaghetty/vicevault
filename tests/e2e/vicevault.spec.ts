import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

async function openCatalog(page: Page) {
  await page.getByRole('link', { name: 'Catalog', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Catalog', exact: true })).toBeVisible();
}

async function openMyGarage(page: Page) {
  await page
    .getByRole('link', { name: /^My garage/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'My garage', exact: true })).toBeVisible();
}

async function addComet(
  page: Page,
  options: { owner?: 'Jason' | 'Lucia'; garage?: string; customName?: string } = {},
) {
  await openCatalog(page);
  await page.getByRole('searchbox').fill('Pfister Comet S2');
  const card = page.getByRole('article').filter({ hasText: 'Pfister Comet S2' }).first();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /Add: Pfister Comet S2/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Add to garage' })).toBeVisible();
  if (options.owner === 'Lucia') await dialog.getByRole('button', { name: 'Lucia' }).click();
  if (options.garage) {
    await dialog.getByLabel('Create a garage now').check();
    await dialog.getByLabel('New garage name').fill(options.garage);
  }
  if (options.customName) await dialog.getByLabel(/Custom name/).fill(options.customName);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog).toBeHidden();
}

test('first run, catalog, duplicate instances, garage and persistence', async ({ page }) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const providerRequests: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('request', (request) => {
    if (/leonidapedia\.wiki|kerosene\.gg|vice-city\.app/.test(request.url()))
      providerRequests.push(request.url());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My garage' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your vault is ready' })).toBeVisible();

  await addComet(page, { garage: 'Main Garage', customName: 'Silver Comet' });
  await openMyGarage(page);
  await expect(page.getByRole('heading', { name: 'Silver Comet' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'Main Garage' })).toBeVisible();

  await addComet(page, { owner: 'Lucia' });
  await openMyGarage(page);
  await expect(page.getByText('2 vehicles')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Silver Comet' })).toBeVisible();
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(providerRequests).toEqual([]);
});

test('owned vehicle editing, photo lifecycle, favorite and garage move', async ({ page }) => {
  await page.goto('/');
  await addComet(page, { garage: 'Ocean View', customName: 'Track car' });
  await openMyGarage(page);
  await page.getByRole('heading', { name: 'Track car' }).click();
  await expect(page.getByRole('heading', { name: 'Owned vehicle' })).toBeVisible();
  await page.getByRole('button', { name: 'Favorite' }).click();
  await page.getByRole('button', { name: 'Lucia' }).click();
  await page.getByLabel(/Color/).fill('Midnight blue');
  await page.getByLabel(/Plate/).fill('VICE 6');
  await page.getByLabel(/Notes/).fill('Saved after the first race.');
  await page
    .locator('input[type="file"][accept*="image/jpeg"]')
    .setInputFiles(path.resolve('public', 'pwa-192.png'));
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Color/)).toHaveValue('Midnight blue');
  await expect(page.getByRole('button', { name: 'Remove photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.getByRole('button', { name: 'Remove photo' })).toBeHidden();
});

test('backup export, invalid import, localization and unknown route', async ({ page }) => {
  await page.goto('/');
  await addComet(page);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^vicevault-backup-.*\.json$/);

  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{not-json'),
  });
  await expect(page.getByText('The selected file is not valid JSON.')).toBeVisible();

  await page.getByLabel('Language').selectOption('it');
  await expect(page.getByRole('heading', { name: 'Impostazioni' })).toBeVisible();
  await page.goto('/not-a-real-route');
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
  await expect(page.getByText('Questa pagina non esiste')).toBeVisible();
});

test('offline shell and local catalog remain available after first load', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Offline emulation is not reliable for WebKit in Playwright.',
  );
  await page.goto('/catalog');
  await expect(page.getByRole('heading', { name: 'Catalog' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Catalog' })).toBeVisible();
  await expect(page.getByText(/Offline/)).toBeVisible();
  await context.setOffline(false);
});

test('no horizontal overflow across required viewports and visual screenshots', async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName !== 'chromium', 'Visual QA is captured once with Chromium.');
  const viewports = [
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto('/catalog');
    await expect(page.getByRole('heading', { name: 'Catalog' })).toBeVisible();
    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflows, `${viewport.width}x${viewport.height} overflow`).toBe(false);
    await page.screenshot({
      path: testInfo.outputPath(`catalog-${viewport.width}x${viewport.height}.png`),
      fullPage: false,
    });
  }
});
