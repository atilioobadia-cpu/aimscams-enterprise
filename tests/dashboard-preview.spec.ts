import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('shows a collapsible navigation and honest dashboard views', async ({ page }, testInfo) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('img', { name: 'MFSL' })).toBeVisible();
  await expect(page.getByText('English', { exact: true })).toBeVisible();
  await expect(page.getByText('Branch', { exact: true })).toBeVisible();
  await expect(page.locator('.shell-logo')).toHaveCSS('border-top-color', 'rgb(17, 17, 17)');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText('Reporting is not connected')).toBeVisible();
  await expect(page.getByText('No member data.')).toBeVisible();
  await expect(page.getByText('Outstanding loan principal', { exact: true })).toBeVisible();
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  if (await expand.isVisible()) await expand.click();
  await page.getByRole('button', { name: 'Collapse navigation' }).click();
  await expect(page.getByRole('button', { name: 'Expand navigation' })).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'Expand navigation' }).click();
  const accounts = page.getByRole('button', { name: 'Accounts', exact: true });
  await accounts.click();
  await expect(accounts).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Applications', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute('aria-current', 'page');
  await accounts.click();
  await expect(page.getByText('Applications', { exact: true })).toBeHidden();
  // Below 600px the expanded navigation overlays the content, so close the rail
  // before using the dashboard tabs that sit underneath it.
  if ((page.viewportSize()?.width ?? 0) <= 600) {
    await page.getByRole('button', { name: 'Collapse navigation' }).click();
  }
  await page.getByRole('button', { name: 'Members', exact: true }).click();
  await expect(page.getByText('Reporting is not connected')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Members growth (cumulative)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Branch', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Loans', exact: true }).click();
  await expect(page.getByText('Loans data is unavailable')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Loan product insights' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('dashboard-preview.png'), fullPage: true });
});

test('signed-in header shows profile and handles failed logout', async ({ page }, testInfo) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: { authenticated: true, userId: 'synthetic', name: 'Synthetic staff', email: 'staff@example.invalid' },
  }));
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 500 }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
  await page.goto('/dashboard');
  const profile = page.getByLabel('Account menu for Synthetic staff');
  await expect(profile).toBeVisible();
  await profile.click();
  await expect(page.getByRole('link', { name: 'staff@example.invalid' })).toBeVisible();
  await expect(page.getByText('My groups (not connected)')).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include('.shell-header')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(accessibility.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('profile-menu.png') });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Log out' })).toBeHidden();
  await expect(profile).toBeFocused();
  await profile.click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('alert')).toHaveText('Could not sign out. Try again.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('successful profile logout returns to sign in', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: { authenticated: true, userId: 'synthetic', name: 'Synthetic staff' },
  }));
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 200 }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
  await page.goto('/dashboard');
  await page.getByLabel('Account menu for Synthetic staff').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/access$/);
});

test('shows returned member figures rather than an empty state', async ({ page }, testInfo) => {
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '3', activeMembers: '2' },
  }));
  await page.goto('/dashboard');
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Total members' })).toContainText('3');
  await page.getByRole('button', { name: 'Members', exact: true }).click();
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Active members' })).toContainText('2');
  await expect(page.getByText('No member data.')).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('member-summary.png'), fullPage: true });
});

test('shows zero member totals when the report succeeds with an empty scope', async ({ page }, testInfo) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
  await page.goto('/dashboard');
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Total members' }).locator('strong')).toHaveText('0');
  await page.getByRole('button', { name: 'Members', exact: true }).click();
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Active members' }).locator('strong')).toHaveText('0');
  await expect(page.getByText('No member data.')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('empty-member-summary.png'), fullPage: true });
});

test('rejects invalid member data instead of showing zero', async ({ page }) => {
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '1', activeMembers: '2' },
  }));
  await page.goto('/dashboard');
  await expect(page.getByText('Member data could not be read.')).toBeVisible();
  await expect(page.getByText('No member data.')).toBeHidden();
});

test('shows denied access rather than no data', async ({ page }) => {
  await page.route('**/api/dashboard/members', (route) => route.fulfill({ status: 403 }));
  await page.goto('/dashboard');
  await expect(page.getByText('You do not have access to member data.')).toBeVisible();
  await expect(page.getByText('No member data.')).toBeHidden();
});

test('shows the original navigation groups and their unavailable destinations', async ({ page }, testInfo) => {
  await page.goto('/dashboard');
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  if (await expand.isVisible()) await expand.click();
  const groups = [
    ['Accounts', 'Applications'],
    ['Transactions', 'Teller'],
    ['Accounting', 'Chart of accounts'],
    ['Campaigns', 'Active campaigns'],
    ['Reports', 'Statement'],
    ['Import', 'Member'],
    ['Settings', 'Services'],
  ];
  for (const [group, child] of groups) {
    await page.getByRole('button', { name: group, exact: true }).click();
    await expect(page.getByText(child, { exact: true })).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath('navigation-expanded.png'), fullPage: true });
});
