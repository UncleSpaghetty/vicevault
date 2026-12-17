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

async function createGarage(page: Page, name: string, capacity?: number) {
  await page.goto('/garages');
  await page.getByRole('button', { name: 'Create garage' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Create garage' })).toBeVisible();
  await dialog.getByLabel('Garage name').fill(name);
  if (capacity) await dialog.getByLabel(/Capacity/).fill(String(capacity));
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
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

  await openCatalog(page);
  await page.getByRole('searchbox').fill('comet7');
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('searchbox').fill('Pfister Comet S2');
  const catalogCard = page.getByRole('article').filter({ hasText: 'Pfister Comet S2' });
  await catalogCard.getByRole('link', { name: /View details/ }).click();
  await expect(page.getByRole('heading', { name: 'View details' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pfister Comet S2' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Catalog', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Filter by category: All categories' }).click();
  const categoryDialog = page.getByRole('dialog');
  await categoryDialog.getByRole('radio', { name: /Sports Cars/ }).check();
  await categoryDialog.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('button', { name: 'Filter by category: Sports Cars' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');

  await addComet(page, { garage: 'Main Garage', customName: 'Silver Comet' });
  await openMyGarage(page);
  await expect(page.getByRole('heading', { name: 'Silver Comet' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'Main Garage' })).toBeVisible();

  await addComet(page, { owner: 'Lucia' });
  await openMyGarage(page);
  await expect(page.getByText('2 vehicles')).toBeVisible();
  await page.getByRole('button', { name: 'Grid view' }).click();
  await expect(page.getByRole('button', { name: 'Grid view' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Silver Comet' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Grid view' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(providerRequests).toEqual([]);
});

test('catalog category picker searches, stages, applies and resets categories', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await addComet(page);
  await openCatalog(page);
  await page.getByRole('searchbox', { name: 'Search vehicles' }).fill('');
  await page.getByRole('button', { name: 'Filter by category: All categories' }).click();
  const aircraftDialog = page.getByRole('dialog');
  await aircraftDialog.getByRole('radio', { name: /Aircraft/ }).check();
  await aircraftDialog.getByRole('button', { name: 'Apply' }).click();
  const aircraftCard = page.getByRole('article').first();
  await aircraftCard.getByRole('button', { name: /Add:/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await openMyGarage(page);
  await expect(page.getByRole('group', { name: 'Owner' })).toBeVisible();
  await expect(page.locator('.filter-chips')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filter by category:' })).toHaveCount(0);
  await expect(page.getByLabel('Category').locator('option')).toHaveText([
    'All',
    'Aircraft',
    'Sports Cars',
  ]);
  await openCatalog(page);
  const allCategoryCount = await page.getByRole('article').count();
  const trigger = page.getByRole('button', { name: 'Filter by category: All categories' });
  await trigger.click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Filter by category' })).toBeVisible();

  const categoryList = dialog.locator('.category-selector__options');
  const categoryNames = await categoryList.locator('.category-selector__name').allTextContents();
  expect(categoryNames.slice(1)).toEqual(
    [...categoryNames.slice(1)].sort((left, right) =>
      left.localeCompare(right, undefined, { sensitivity: 'base' }),
    ),
  );
  const scrollState = await categoryList.evaluate(
    (element) => element.scrollHeight > element.clientHeight,
  );
  expect(scrollState).toBe(true);
  await expect(dialog.getByRole('button', { name: 'Apply' })).toBeInViewport();

  const categorySearch = dialog.getByRole('searchbox', { name: 'Search categories' });
  await categorySearch.fill('sPoRtS cArS');
  await expect(dialog.getByRole('radio', { name: /Sports Cars/ })).toHaveCount(1);
  await categorySearch.fill('no matching category');
  await expect(dialog.getByRole('status')).toHaveText('No categories found.');
  await expect(dialog.getByRole('radio')).toHaveCount(1);
  await categorySearch.clear();
  await dialog.getByRole('radio', { name: /Sports Cars/ }).check();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('button', { name: 'Filter by category: Sports Cars' })).toBeVisible();
  expect(await page.getByRole('article').count()).toBeGreaterThan(1);
  await page.getByLabel('In my collection').check();
  await page.getByRole('searchbox', { name: 'Search vehicles' }).fill('Pfister Comet S2');
  await page.getByLabel('Sort').selectOption('name-desc');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.getByRole('article')).toHaveCount(allCategoryCount);

  await page.getByRole('button', { name: 'Filter by category: All categories' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Sports Cars/ }).check();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await page.getByRole('button', { name: 'Filter by category: Sports Cars' }).click();
  dialog = page.getByRole('dialog');
  const firstCategory = await dialog
    .locator('.category-selector__option')
    .nth(1)
    .locator('.category-selector__name')
    .textContent();
  const lastCategory = await dialog
    .locator('.category-selector__option')
    .last()
    .locator('.category-selector__name')
    .textContent();
  if (!firstCategory || !lastCategory) throw new Error('Catalog categories were not rendered.');
  await dialog.getByRole('radio').nth(1).check();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Filter by category: Sports Cars' })).toBeVisible();

  await page.getByRole('button', { name: 'Filter by category: Sports Cars' }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radio', { name: /Sports Cars/ })).toBeChecked();
  await dialog.getByRole('radio').nth(1).check();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(
    page.getByRole('button', { name: `Filter by category: ${firstCategory}` }),
  ).toBeVisible();

  await page.getByRole('button', { name: /Filter by category:/ }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('radio').last().check();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(
    page.getByRole('button', { name: `Filter by category: ${lastCategory}` }),
  ).toBeVisible();

  await page.getByRole('button', { name: /Filter by category:/ }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Emergency & Military/ }).check();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  const categoryLabel = page.locator('.category-filter-trigger__label');
  const labelWidth = await categoryLabel.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(labelWidth.scrollWidth).toBeLessThanOrEqual(labelWidth.clientWidth);

  await page.getByRole('button', { name: /Filter by category:/ }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Clear category' }).click();
  await expect(
    page.getByRole('button', { name: 'Filter by category: All categories' }),
  ).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(allCategoryCount);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Filter by category: All categories' }).click();
  dialog = page.getByRole('dialog');
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox?.width).toBeLessThanOrEqual(580);
  await expect(dialog.getByRole('button', { name: 'Apply' })).toBeInViewport();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
});

test('owned vehicle editing, photo lifecycle, favorite and garage move', async ({ page }) => {
  await page.goto('/');
  await addComet(page, { garage: 'Ocean View', customName: 'Track car' });
  await openMyGarage(page);
  await page.getByRole('heading', { name: 'Track car' }).click();
  await expect(page.getByRole('heading', { name: 'Owned vehicle' })).toBeVisible();
  const ownedUrl = page.url();
  await createGarage(page, 'Downtown', 4);
  await page.goto(ownedUrl);
  await expect(page.getByRole('heading', { name: 'Owned vehicle' })).toBeVisible();
  await page.getByRole('button', { name: 'Favorite' }).click();
  await page.getByRole('button', { name: 'Lucia' }).click();
  await page.getByLabel('Garage').selectOption({ label: 'Downtown' });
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
  await expect(page.getByLabel('Garage').locator('option:checked')).toHaveText('Downtown');
  await expect(page.getByRole('button', { name: 'Remove photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.getByRole('button', { name: 'Remove photo' })).toBeHidden();
  await page.locator('.form-actions').getByRole('button', { name: 'Delete' }).click();
  const deleteDialog = page.getByRole('dialog');
  await deleteDialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Your vault is ready' })).toBeVisible();
});

test('garage editing and deletion preserve assigned vehicles', async ({ page }) => {
  await page.goto('/');
  await addComet(page, { garage: 'First Garage' });
  await page.goto('/garages');
  const garageCard = page.getByRole('article').filter({ hasText: 'First Garage' });
  await garageCard.getByRole('button', { name: 'Edit' }).click();
  const editDialog = page.getByRole('dialog');
  await editDialog.getByLabel('Garage name').fill('Renamed Garage');
  await editDialog.getByLabel(/Capacity/).fill('2');
  await editDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Renamed Garage' })).toBeVisible();
  const renamedCard = page.getByRole('article').filter({ hasText: 'Renamed Garage' });
  await renamedCard.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await openMyGarage(page);
  await expect(page.getByRole('article').filter({ hasText: 'Unassigned' })).toBeVisible();
  await expect(page.getByText('1 vehicles')).toBeVisible();
});

test('backup export/import, localization and unknown route', async ({ page }) => {
  await page.goto('/');
  await addComet(page);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^vicevault-backup-.*\.json$/);
  const backupPath = await download.path();
  if (!backupPath) throw new Error('Playwright did not expose the downloaded backup path.');

  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{not-json'),
  });
  await expect(page.getByText('The selected file is not valid JSON.')).toBeVisible();

  await page.getByRole('button', { name: 'Reset local data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await page.locator('input[type="file"][accept*="json"]').setInputFiles(backupPath);
  const importDialog = page.getByRole('dialog');
  await expect(importDialog.getByText(/1 vehicles, 0 garages and 0 photos/)).toBeVisible();
  await importDialog.getByRole('button', { name: 'Import backup' }).click();
  await expect(page.getByText('Backup imported successfully.')).toBeVisible();
  await openMyGarage(page);
  await expect(page.getByText('1 vehicles')).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();

  await page.getByLabel('Language').selectOption('it');
  await expect(page.getByRole('heading', { name: 'Impostazioni' })).toBeVisible();
  await page.goto('/not-a-real-route');
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
  await expect(page.getByText('Questa pagina non esiste')).toBeVisible();
});

test('all top-level routes support direct navigation', async ({ page }) => {
  const routes = [
    ['/', 'My garage'],
    ['/catalog', 'Catalog'],
    ['/garages', 'Garages'],
    ['/settings', 'Settings'],
    ['/about', 'About ViceVault'],
  ] as const;
  for (const [route, heading] of routes) {
    await page.goto(route);
    await expect(page.getByRole('heading', { name: heading, exact: true }).first()).toBeVisible();
  }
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
