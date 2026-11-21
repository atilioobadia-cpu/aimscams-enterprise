import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test('client workspace shows the connected clients register', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  await expect(page.getByRole('heading', { name: 'Clients', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0);
  await expect(page.getByText('Client management', { exact: true })).toHaveCount(0);
  await expect(page.getByText('No clients found.')).toBeVisible();
});

test('filters loaded synthetic clients and resets pagination', async ({ page }) => {
  await mockSignedIn(page);
  const clients = Array.from({ length: 12 }, (_, index) => ({
    id: `synthetic-${index}`,
    fullName: `Synthetic client ${String(index + 1).padStart(2, '0')}`,
    clientType: index === 11 ? 'Group' : 'Individual',
    status: index === 11 ? 'Pending' : 'Active',
    referenceNo: `SYN-${index}`,
    phone: null,
    email: null,
  }));
  await page.route('**/api/clients**', (route) => route.fulfill({ json: clients }));
  await page.goto('/clients');
  await expect(page.getByText('1–10 of 12 clients')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('11–12 of 12 clients')).toBeVisible();
  await page.getByRole('combobox', { name: 'Type', exact: true }).selectOption('Group');
  await expect(page.getByText('1–1 of 1 clients')).toBeVisible();
  await expect(page.getByText('Synthetic client 12')).toBeVisible();
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('Active');
  await expect(page.getByText('No clients match the filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Search loaded clients').fill('SYN-11');
  await expect(page.getByText('Synthetic client 12')).toBeVisible();
  await expect(page.getByText('1–1 of 1 clients')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'National ID' })).toBeVisible();
  await expect(page.getByText('Not displayed').first()).toBeVisible();
});

test('client register remains usable at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [{
    id: 'synthetic-1', fullName: 'Synthetic client', clientType: 'Individual',
    status: 'Active', referenceNo: 'SYN-1', phone: null, email: null,
  }] }));
  await page.goto('/clients');
  await page.getByLabel('Search loaded clients').fill('Synthetic');
  await expect(page.getByText('Synthetic client', { exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Clients pages' })).toBeVisible();
  const grid = page.locator('.grid-wrap');
  await expect.poll(() => grid.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await grid.hover();
  await page.mouse.wheel(600, 0);
  await expect.poll(() => grid.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
});

test('client register reports forbidden access', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ status: 403 }));
  await page.goto('/clients');
  await expect(page.getByRole('alert')).toHaveText('You do not have access to clients.');
  await expect(page.getByLabel('Search loaded clients')).toHaveCount(0);
});

test('client register reports malformed successful responses as errors', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: { unexpected: [] } }));
  await page.goto('/clients');
  await expect(page.getByRole('alert')).toHaveText('Could not load clients.');
  await expect(page.getByText('No clients found.')).toHaveCount(0);
  await expect(page.getByLabel('Search loaded clients')).toHaveCount(0);
});

test('client filters are operable with the keyboard', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [{
    id: 'synthetic-1', fullName: 'Synthetic client', clientType: 'Individual',
    status: 'Active', referenceNo: 'SYN-1', phone: null, email: null,
  }] }));
  await page.goto('/clients');
  const search = page.getByRole('searchbox', { name: 'Search loaded clients' });
  await search.focus();
  await page.keyboard.type('missing');
  await expect(page.getByText('No clients match the filters.')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Type', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Synthetic client', { exact: true })).toBeVisible();
});

test('new client membership preview is disconnected and dismissible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await mockSignedIn(page);
  let mutations = 0;
  await page.route('**/api/clients**', (route) => {
    if (route.request().method() !== 'GET') mutations += 1;
    return route.fulfill({ json: [] });
  });
  await page.goto('/clients');
  const open = page.getByRole('button', { name: 'New client' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'New client' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Policy *')).toBeDisabled();
  await expect(dialog.getByLabel('Client manager (optional)')).toBeDisabled();
  await expect(dialog.getByLabel('Group name')).toBeDisabled();
  await expect(dialog.getByLabel('Branch name *')).toHaveValue('Main Branch');
  await dialog.getByLabel('Branch name *').selectOption({ label: 'Arusha Branch' });
  await dialog.getByLabel('Date of joining *').fill('2026-01-10');
  await dialog.getByLabel('Reference number').fill('SYN-123');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(dialog.getByText('Section 2 of 6: Personal details')).toBeVisible();
  await dialog.getByLabel('Full name').fill('Synthetic person');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByLabel('Email address').fill('synthetic@example.test');
  await dialog.getByRole('button', { name: '6. Employment' }).click();
  await dialog.getByLabel('Company name').fill('Synthetic company');
  await dialog.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(dialog.getByText('Section 5 of 6: Residence')).toBeVisible();
  await dialog.getByRole('button', { name: '2. Personal details' }).click();
  await expect(dialog.getByLabel('Full name')).toHaveValue('Synthetic person');
  await dialog.getByRole('button', { name: '1. Membership details' }).click();
  await expect(dialog.getByLabel('Reference number')).toHaveValue('SYN-123');
  await expect(dialog.getByRole('button', { name: 'Create unavailable' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  await open.click();
  await expect(dialog.getByLabel('Reference number')).toHaveValue('');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  expect(mutations).toBe(0);
});

test('client cells stay single-line without overflowing the page', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [{
    id: 'synthetic-long', fullName: 'Synthetic Very Long First And Last Name For Layout',
    clientType: 'Individual', status: 'Active', referenceNo: 'SYN-REFERENCE-LONG',
    phone: null, email: 'synthetic.long.address@example.test',
  }] }));
  await page.goto('/clients');
  const row = page.getByRole('row').filter({ hasText: 'Synthetic Very Long First And Last Name For Layout' });
  await expect(row).toBeVisible();
  const cells = row.getByRole('cell');
  for (const cell of await cells.all()) {
    await expect(cell).toHaveCSS('white-space', 'nowrap');
    const lines = await cell.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    });
    expect(lines).toBe(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('registration fields have consistent size and a non-blue focus cue', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  await page.getByRole('button', { name: 'New client' }).click();
  const dialog = page.getByRole('dialog', { name: 'New client' });
  const reference = dialog.getByLabel('Reference number');
  const date = dialog.getByLabel('Date of joining *');
  const branch = dialog.getByLabel('Branch name *');
  await page.keyboard.press('Tab');
  for (const field of [reference, date, branch]) {
    await expect(field).toHaveCSS('height', '32px');
    await expect(field).toHaveCSS('border-top-color', 'rgb(119, 119, 119)');
    const before = await field.boundingBox();
    await field.focus();
    await expect(field).toHaveCSS('outline-color', 'rgb(230, 189, 102)');
    await expect(field).toHaveCSS('outline-style', 'solid');
    const after = await field.boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
  }
});

test('register filters have neutral borders and amber focus without resizing', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  await page.keyboard.press('Tab');
  for (const field of [
    page.getByRole('searchbox', { name: 'Search loaded clients' }),
    page.getByRole('combobox', { name: 'Type', exact: true }),
    page.getByRole('combobox', { name: 'Status', exact: true }),
  ]) {
    await expect(field).toHaveCSS('height', '32px');
    await expect(field).toHaveCSS('border-top-color', 'rgb(119, 119, 119)');
    const before = await field.boundingBox();
    await field.focus();
    await expect(field).toHaveCSS('outline-color', 'rgb(230, 189, 102)');
    await expect(field).toHaveCSS('outline-style', 'solid');
    const after = await field.boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
  }
});
