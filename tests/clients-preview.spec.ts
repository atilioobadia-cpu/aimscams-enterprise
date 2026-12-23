import { expect, test } from '@playwright/test';
import { isClientRecordUrl, mockSignedIn } from './helpers/session';
import { choosePopupOption, choosePopupOptionWithKeyboard, popupTrigger, selectedPopupLabel } from './helpers/popup-select';

test('client workspace shows the connected clients register', async ({ page }) => {
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [] }));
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
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: clients }));
  await page.goto('/clients');
  await expect(page.getByText('1–10 of 12 clients')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('11–12 of 12 clients')).toBeVisible();
  await choosePopupOption(page, 'Type', 'Group');
  await expect(page.getByText('1–1 of 1 clients')).toBeVisible();
  await expect(page.getByText('Synthetic client 12')).toBeVisible();
  await choosePopupOption(page, 'Status', 'Active');
  await expect(page.getByText('No clients match the filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Search clients').fill('SYN-11');
  await expect(page.getByText('Synthetic client 12')).toBeVisible();
  await expect(page.getByText('1–1 of 1 clients')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'National ID' })).toBeVisible();
  await expect(page.getByText('N/A').first()).toBeVisible();
});

test('client detail uses form-style summary fields and keyboard-accessible tabs', async ({ page }) => {
  await mockSignedIn(page);
  const client = {
    id: 'synthetic-view', fullName: 'Synthetic view client', clientType: 'Individual', status: 'Active',
    referenceNo: 'SYN-100', phone: '+255700000100', email: 'view@example.test', nationalId: '100100',
    kycStatus: 'VERIFIED', memberNo: 'MEM-100', groupId: null, membershipPolicyId: null,
    joinedAt: '2026-12-16T00:00:00Z', phoneVerified: true, emailVerified: true,
    clientManagerUserId: null, branchId: null,
    profileJson: JSON.stringify({ gender: 'Female', nationality: 'Tanzanian', maritalStatus: 'Single' }),
  };
  await page.route(isClientRecordUrl, (route) => {
    const pathname = new URL(route.request().url()).pathname;
    return route.fulfill({ json: pathname === '/api/clients' ? [client] : client });
  });
  await page.goto('/clients');
  await page.getByText('Synthetic view client', { exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Synthetic view client' });
  const tabs = dialog.getByRole('tablist', { name: 'Client detail sections' });
  await expect(tabs.getByRole('tab', { name: 'Summary' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('tabpanel')).toContainText('Membership details');
  await expect(dialog.locator('.record-detail-fields')).toHaveCount(7);
  await expect(dialog.locator('.client-detail-table-panel table')).toHaveCount(0);
  expect(await tabs.evaluate((element) => getComputedStyle(element).flexWrap)).toBe('nowrap');

  await tabs.getByRole('tab', { name: 'Users' }).press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'Accounts' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('tabpanel')).toContainText('Savings accounts');
});

test('client register remains usable at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [{
    id: 'synthetic-1', fullName: 'Synthetic client', clientType: 'Individual',
    status: 'Active', referenceNo: 'SYN-1', phone: null, email: null,
  }] }));
  await page.goto('/clients');
  await page.getByLabel('Search clients').fill('Synthetic');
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
  await page.route(isClientRecordUrl, (route) => route.fulfill({ status: 403 }));
  await page.goto('/clients');
  await expect(page.getByRole('alert')).toHaveText('You do not have access to clients.');
  await expect(page.getByLabel('Search clients')).toHaveCount(0);
});

test('client register reports malformed successful responses as errors', async ({ page }) => {
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: { unexpected: [] } }));
  await page.goto('/clients');
  await expect(page.getByRole('alert')).toHaveText('Could not load clients.');
  await expect(page.getByText('No clients found.')).toHaveCount(0);
  await expect(page.getByLabel('Search clients')).toHaveCount(0);
});

test('client filters are operable with the keyboard', async ({ page }) => {
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [{
    id: 'synthetic-1', fullName: 'Synthetic client', clientType: 'Individual',
    status: 'Active', referenceNo: 'SYN-1', phone: null, email: null,
  }] }));
  await page.goto('/clients');
  const search = page.getByRole('searchbox', { name: 'Search clients' });
  await search.focus();
  await page.keyboard.type('missing');
  await expect(page.getByText('No clients match the filters.')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(popupTrigger(page, 'Type')).toBeFocused();
  await choosePopupOptionWithKeyboard(page, 'Type', 'Individual');
  await expect(await selectedPopupLabel(popupTrigger(page, 'Type'))).toBe('Individual');
  await page.keyboard.press('Tab');
  await expect(popupTrigger(page, 'Status')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Synthetic client', { exact: true })).toBeVisible();
});

test('new client membership preview is disconnected and dismissible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await mockSignedIn(page);
  await page.route((url) => url.pathname === '/api/clients/registration-options', (route) => route.fulfill({
    json: {
      branches: [
        { id: 'branch-1', name: 'Main Branch', isDefault: true },
        { id: 'branch-2', name: 'Arusha Branch', isDefault: false },
      ],
      membershipPolicies: [],
      groups: [],
      nextMemberNo: 'SYN-M-001',
      nextReferenceNo: 'SYN-R-001',
    },
  }));
  let mutations = 0;
  await page.route(isClientRecordUrl, (route) => {
    if (route.request().method() !== 'GET') mutations += 1;
    return route.fulfill({ json: [] });
  });
  await page.goto('/clients');
  const open = page.getByRole('button', { name: 'Add Client' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('combobox', { name: /^Policy \*:/ })).toBeDisabled();
  await expect(dialog.getByRole('combobox', { name: /^Client manager \(optional\):/ })).toBeDisabled();
  await expect(dialog.getByRole('combobox', { name: /^Group name:/ })).toBeDisabled();
  await expect(popupTrigger(page, 'Branch name *')).toContainText('Main Branch');
  await choosePopupOption(page, 'Branch name *', 'Arusha Branch');

  const dateTrigger = dialog.getByRole('combobox', { name: 'Date of joining *' });
  await dateTrigger.click();
  const calendar = page.getByRole('dialog', { name: /^Choose date,/ });
  await calendar.getByLabel('Calendar month').selectOption('0');
  await calendar.getByLabel('Calendar year').selectOption('2026');
  await calendar.locator('[data-date="2026-01-10"]').click();
  const memberId = dialog.getByLabel('Member ID');
  const referenceNumber = dialog.getByLabel('Reference number');
  await expect(memberId).toHaveValue('SYN-M-001');
  await expect(referenceNumber).toHaveValue('SYN-R-001');
  await expect(memberId).toHaveAttribute('readonly', '');
  await expect(referenceNumber).toHaveAttribute('readonly', '');

  const next = dialog.getByRole('button', { name: 'Next', exact: true });
  const back = dialog.getByRole('button', { name: 'Back', exact: true });
  await next.click();
  await expect(dialog.getByText('Personal details', { exact: true })).toBeVisible();
  await dialog.getByLabel('Full name').fill('Synthetic person');
  await next.click();
  await dialog.getByLabel('Email address').fill('synthetic@example.test');
  await next.click();
  await expect(dialog.getByText('Identity number', { exact: true })).toBeVisible();
  await next.click();
  await expect(dialog.getByText('Residence', { exact: true })).toBeVisible();
  await next.click();
  await expect(dialog.getByText('Employment', { exact: true })).toBeVisible();
  await dialog.getByLabel('Company name').fill('Synthetic company');

  await back.click();
  await expect(dialog.getByText('Residence', { exact: true })).toBeVisible();
  await back.click();
  await back.click();
  await expect(dialog.getByLabel('Email address')).toHaveValue('synthetic@example.test');
  await back.click();
  await expect(dialog.getByLabel('Full name')).toHaveValue('Synthetic person');
  await back.click();
  await expect(dialog.getByText('Membership details', { exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Reference number')).toHaveValue('SYN-R-001');
  await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  await open.click();
  await expect(dialog.getByLabel('Reference number')).toHaveValue('SYN-R-001');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(mutations).toBe(0);
});

test('client cells stay single-line without overflowing the page', async ({ page }) => {
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [{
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

test('registration fields have consistent size and a visible focus cue', async ({ page }) => {
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  const reference = dialog.getByLabel('Reference number');
  const date = dialog.getByRole('combobox', { name: 'Date of joining *' });
  const branchTrigger = popupTrigger(page, 'Branch name *');
  const fields = [
    { control: reference, focusTarget: reference },
    { control: date, focusTarget: date },
    { control: branchTrigger.locator('..'), focusTarget: branchTrigger },
  ];
  await page.keyboard.press('Tab');
  await page.mouse.move(0, 0);
  for (const { control, focusTarget } of fields) {
    await expect(control).toHaveCSS('height', '32px');
    await expect(control).toHaveCSS('border-top-color', 'rgb(119, 119, 119)');
    const before = await control.boundingBox();
    await focusTarget.focus();
    await expect(focusTarget).toHaveCSS('outline-color', 'rgb(7, 134, 199)');
    await expect(focusTarget).toHaveCSS('outline-style', 'solid');
    const after = await control.boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
  }
});

test('register filters have neutral borders and visible focus without resizing', async ({ page }) => {
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  const search = page.getByRole('searchbox', { name: 'Search clients' });
  const typeTrigger = popupTrigger(page, 'Type');
  const statusTrigger = popupTrigger(page, 'Status');
  const fields = [
    { control: search, focusTarget: search },
    { control: typeTrigger.locator('..'), focusTarget: typeTrigger },
    { control: statusTrigger.locator('..'), focusTarget: statusTrigger },
  ];
  await page.keyboard.press('Tab');
  for (const { control, focusTarget } of fields) {
    await expect(control).toHaveCSS('height', '32px');
    await expect(control).toHaveCSS('border-top-color', 'rgb(119, 119, 119)');
    const before = await control.boundingBox();
    await focusTarget.focus();
    await expect(focusTarget).toHaveCSS('outline-color', 'rgb(7, 134, 199)');
    await expect(focusTarget).toHaveCSS('outline-style', 'solid');
    const after = await control.boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
  }
});
