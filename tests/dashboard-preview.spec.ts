import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { emptyDashboardReport, mockSignedIn } from './helpers/session';

type DashboardReportFixture = ReturnType<typeof emptyDashboardReport>;

function reportFixture(change: (report: DashboardReportFixture) => void): DashboardReportFixture {
  const report = JSON.parse(JSON.stringify(emptyDashboardReport())) as DashboardReportFixture;
  change(report);
  return report;
}

test('shows dashboard views using only database-backed report content', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/dashboard');
  const headerLogo = page.locator('.shell-header').getByRole('img', { name: 'Mafanikio', exact: true });
  await expect(headerLogo).toBeVisible();
  await expect(headerLogo).toHaveCSS('width', '90px');
  await expect(headerLogo).toHaveAttribute('src', await page.locator('.shell-sidebar-logo').getAttribute('src') ?? '');
  await expect(page.locator('.shell-header').getByText('AIMSCAMS Enterprise', { exact: true })).toHaveCount(0);
  await expect(page.getByText('English', { exact: true })).toBeVisible();
  await expect(page.getByText('Branch', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText('No records in the current branch scope.')).toBeVisible();
  await expect(page.locator('.dashboard-filters')).toHaveCount(0);
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Total members' }).locator('strong')).toHaveText('0');
  await expect(page.locator('.shell-panel').getByText(/synthetic/i)).toHaveCount(0);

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
  if ((page.viewportSize()?.width ?? 0) <= 600) {
    await page.getByRole('button', { name: 'Collapse navigation' }).click();
  }

  await page.getByRole('button', { name: 'Members', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Members growth (cumulative)' })).toBeVisible();
  await expect(page.locator('.dashboard-filters')).toHaveCount(0);

  await page.getByRole('button', { name: 'Loans', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Loan application stages' })).toBeVisible();
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Amount disbursed (minor units)' }).locator('strong')).toHaveText('0');
  await expect(page.locator('.shell-panel').getByText(/synthetic/i)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('dashboard-preview.png'), fullPage: true });
});

test('renders charts from returned database values', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  const report = reportFixture((draft) => {
    draft.metrics.totalMembers.value = '3';
    draft.metrics.activeMembers.value = '2';
    draft.metrics.newMembersThisMonth.value = '1';
    draft.metrics.loansDisbursed.value = '4';
    draft.metrics.amountDisbursedMinor.value = '1234567';
    draft.charts.membersGrowth.labels = ['Oct 2026', 'Nov 2026'];
    draft.charts.membersGrowth.series[0].values = ['2', '3'];
    draft.charts.loanDisbursementsByMonth.labels = ['Oct', 'Nov'];
    draft.charts.loanDisbursementsByMonth.series[0].values = ['100000', '250000'];
    draft.charts.loanDisbursementsByProduct.labels = ['Emergency', 'Business'];
    draft.charts.loanDisbursementsByProduct.series = [{
      label: 'Disbursed', values: ['350000', '125000'], format: 'minor-units',
    }];
    draft.charts.loanApplicationStages.labels = ['Submitted', 'Approved'];
    draft.charts.loanApplicationStages.series = [{
      label: 'Applications', values: ['2', '1'], format: 'count',
    }];
    draft.charts.clientsByStatus.labels = ['ACTIVE', 'INACTIVE'];
    draft.charts.clientsByStatus.series = [{
      label: 'Clients', values: ['2', '1'], format: 'count',
    }];
  });
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');
  await expect(page.getByRole('status')).toHaveText('Showing records in your granted branch scope.');

  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Total members' }).locator('strong')).toHaveText('3');
  const growth = page.getByRole('img', { name: 'Members growth (cumulative): bar chart from database records' });
  await expect(growth).toBeVisible();
  await expect(page.locator('.dashboard-data-panel').first().locator('.dashboard-chart-bar')).toHaveCount(2);
  await expect(page.locator('.dashboard-data-panel').first().locator('.dashboard-panel-value').getByText('3', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Loans', exact: true }).click();
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Amount disbursed (minor units)' }).locator('strong')).toHaveText('1,234,567');
  await expect(page.getByText('Values are integer minor units.').first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Disbursements by product: bar chart from database records' })).toBeVisible();
  await expect(page.getByText('350,000', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Loan application stages: bar chart from database records' })).toBeVisible();

  await page.getByRole('button', { name: 'Members', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Clients by status: bar chart from database records' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const accessibility = await new AxeBuilder({ page }).include('.dashboard-panels')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(accessibility.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('dashboard-charts.png'), fullPage: true });
});

test('shows unsupported metrics as unavailable instead of inventing values', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  const report = reportFixture((draft) => {
    draft.unavailable.push({
      key: 'outstandingLoanPrincipal',
      title: 'Outstanding loan principal',
      reason: 'Outstanding principal, as distinct from account balance, is not recorded in the local schema.',
    });
  });
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');
  await expect(page.getByRole('status')).toHaveText('No records in the current branch scope.');

  await expect(page.getByRole('heading', { name: 'Unavailable in the current data model' })).toBeVisible();
  await expect(page.getByText('Outstanding loan principal', { exact: true })).toBeVisible();
  await expect(page.getByText('Outstanding principal, as distinct from account balance, is not recorded in the local schema.')).toBeVisible();
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Outstanding loan principal' })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('dashboard-unavailable.png'), fullPage: true });
});

test('shows zero values when the report succeeds with an empty scope', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: emptyDashboardReport() }));
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('No records in the current branch scope.');

  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Total members' }).locator('strong')).toHaveText('0');
  await page.getByRole('button', { name: 'Members', exact: true }).click();
  await expect(page.locator('.dashboard-metric').filter({ hasText: 'Active members' }).locator('strong')).toHaveText('0');
  await page.screenshot({ path: testInfo.outputPath('empty-dashboard-report.png'), fullPage: true });
});

test('keeps the latest refresh when an older response arrives later', async ({ page }) => {
  await mockSignedIn(page);
  let releaseOlder = () => {};
  const olderGate = new Promise<void>((resolve) => { releaseOlder = resolve; });
  let olderStarted = () => {};
  const olderRequest = new Promise<void>((resolve) => { olderStarted = resolve; });
  let releaseLatest = () => {};
  const latestGate = new Promise<void>((resolve) => { releaseLatest = resolve; });
  let latestStarted = () => {};
  const latestRequest = new Promise<void>((resolve) => { latestStarted = resolve; });
  let count = 0;
  const older = reportFixture((draft) => { draft.metrics.totalMembers.value = '2'; });
  const latest = reportFixture((draft) => { draft.metrics.totalMembers.value = '3'; });
  await page.route('**/api/dashboard/reports', async (route) => {
    count += 1;
    if (count === 1) return route.fulfill({ json: emptyDashboardReport() });
    if (count === 2) {
      olderStarted();
      await olderGate;
      return route.fulfill({ json: older });
    }
    latestStarted();
    await latestGate;
    return route.fulfill({ json: latest });
  });

  try {
    await page.goto('/dashboard');
    const status = page.getByRole('status');
    const total = page.locator('.dashboard-metric').filter({ hasText: 'Total members' }).locator('strong');
    await expect(status).toHaveText('No records in the current branch scope.');
    await page.getByRole('button', { name: 'Refresh' }).click();
    await olderRequest;
    await expect(status).toHaveText('Loading database report.');
    await expect(total).toHaveText('—');
    await page.getByRole('button', { name: 'Refresh' }).click();
    await latestRequest;
    releaseLatest();
    await expect(total).toHaveText('3');
    const olderResponse = page.waitForResponse((response) =>
      response.url().includes('/api/dashboard/reports') && response.request().method() === 'GET');
    releaseOlder();
    await olderResponse;
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(total).toHaveText('3');
    await expect(status).toHaveText('Showing records in your granted branch scope.');
  } finally {
    releaseOlder();
    releaseLatest();
  }
});

test('shows loading and then an error when refresh fails', async ({ page }) => {
  await mockSignedIn(page);
  let release = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let started = () => {};
  const requestStarted = new Promise<void>((resolve) => { started = resolve; });
  let count = 0;
  await page.route('**/api/dashboard/reports', async (route) => {
    count += 1;
    if (count === 1) return route.fulfill({ json: emptyDashboardReport() });
    started();
    await gate;
    return route.fulfill({ status: 500 });
  });

  try {
    await page.goto('/dashboard');
    await expect(page.getByRole('status')).toHaveText('No records in the current branch scope.');
    await page.getByRole('button', { name: 'Refresh' }).click();
    await requestStarted;
    await expect(page.getByRole('status')).toHaveText('Loading database report.');
    release();
    await expect(page.getByRole('status')).toHaveText('Report data could not be loaded.');
  } finally {
    release();
  }
});

test('rejects inconsistent or malformed report values instead of showing zero', async ({ page }) => {
  await mockSignedIn(page);
  const report = reportFixture((draft) => {
    draft.metrics.totalMembers.value = '1';
    draft.metrics.activeMembers.value = '2';
  });
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');

  await expect(page.getByRole('status')).toHaveText('Report data could not be read.');
  await expect(page.getByRole('status')).not.toContainText('No records in the current branch scope.');
});

test('rejects a chart value that is not a non-negative integer', async ({ page }) => {
  await mockSignedIn(page);
  const report = reportFixture((draft) => {
    draft.charts.membersGrowth.series[0].values = ['2', '12.5'];
  });
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');

  await expect(page.getByRole('status')).toHaveText('Report data could not be read.');
  await expect(page.locator('svg.dashboard-chart')).toHaveCount(0);
});

test('shows denied access rather than no data', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ status: 403 }));
  await page.goto('/dashboard');

  await expect(page.getByRole('status')).toHaveText('You do not have access to report data.');
  await expect(page.getByRole('status')).not.toContainText('No records in the current branch scope.');
});

test('signed-in header shows profile and handles failed logout', async ({ page }, testInfo) => {
  await mockSignedIn(page, { name: 'Synthetic staff', email: 'staff@example.invalid' });
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 500 }));
  await page.goto('/dashboard');
  const profile = page.getByLabel('Account menu for Synthetic staff');
  await expect(profile).toBeVisible();
  await profile.click();
  await expect(page.getByRole('link', { name: 'staff@example.invalid' })).toBeVisible();
  await expect(page.getByText('My groups', { exact: true })).toBeVisible();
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
  await mockSignedIn(page, { name: 'Synthetic staff' });
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 200 }));
  await page.goto('/dashboard');
  await page.getByLabel('Account menu for Synthetic staff').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/access$/);
});

test('shows the original navigation groups and their reachable destinations', async ({ page }, testInfo) => {
  await mockSignedIn(page);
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
