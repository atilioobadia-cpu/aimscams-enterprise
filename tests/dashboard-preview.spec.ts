import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { emptyDashboardReport, mockSignedIn } from './helpers/session';

type DashboardReportFixture = ReturnType<typeof emptyDashboardReport>;

function reportFixture(change: (report: DashboardReportFixture) => void): DashboardReportFixture {
  const report = JSON.parse(JSON.stringify(emptyDashboardReport())) as DashboardReportFixture;
  change(report);
  return report;
}

const bannedTexts = [
  'Workspace',
  'Report data',
  'Showing records in your granted branch scope.',
  'Unavailable in the current data model',
  'integer minor units',
];

test('dashboard renders clean layout without banned text', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.goto('/dashboard');

  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Refresh|Refreshing/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Members' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Loans' })).toBeVisible();

  for (const text of bannedTexts) {
    await expect(page.locator(`text=${text}`)).toHaveCount(0);
  }
  await expect(page.locator('.dashboard-metric-card a, .dashboard-metric-card button')).toHaveCount(0);
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: /\brecords\b/i })).toHaveCount(0);
  await expect(page.locator('.dashboard-metric-card')).toHaveCount(4);

  await page.getByRole('tab', { name: 'Members' }).click();
  await expect(page.getByRole('heading', { name: 'Members Growth (Cumulative)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'New vs Recurring Members' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Registered Users Over Time' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Churned Members by Gender' })).toBeVisible();

  await page.getByRole('tab', { name: 'Loans' }).click();
  await expect(page.getByRole('heading', { name: 'Disbursements by Product' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Loan Application Stages' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Loan Transactions Amount: Disbursements vs Repayments' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Loan Product Insights' })).toBeVisible();

  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('dashboard-clean.png'), fullPage: true });
});

test('dashboard renders charts, tooltips, and formatting from report data', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  const report = reportFixture((draft) => {
    draft.metrics.totalMembers.value = '12';
    draft.metrics.activeMembers.value = '9';
    draft.metrics.newMembersThisMonth.value = '2';
    draft.metrics.loansDisbursed.value = '3';
    draft.metrics.amountDisbursedMinor.value = '123456700';
    draft.metrics.loanApplicationsRecorded.value = '5';
    draft.metrics.membersWithActiveLoans.value = '4';
    draft.charts.memberGrowth = {
      kind: 'line', state: 'ready',
      labels: ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May'],
      series: [
        { label: 'Total Members', values: ['1', '2', '3', '5', '8', '12'], format: 'count', color: '#0F766E' },
        { label: 'New Members', values: ['1', '1', '1', '2', '3', '4'], format: 'count', color: '#C45B45' },
      ],
      emptyMessage: null,
    };
    draft.charts.loanTransactionsAmount = {
      kind: 'bar', state: 'ready', labels: ['Dec', 'Jan', 'Feb'],
      series: [
        { label: 'Disbursements', values: ['10000000', '25000000', '5000000'], format: 'minor-units', color: '#0F766E' },
        { label: 'Repayments', values: ['1', '2', '0'], format: 'count', color: '#C45B45' },
      ],
      emptyMessage: null,
    };
  });
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');

  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Total members' }).locator('.dashboard-metric-value')).toHaveText('12');
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Clients in arrears' }).locator('.dashboard-metric-value')).toHaveText('0');

  await page.getByRole('tab', { name: 'Members' }).click();
  await expect(page.locator('[aria-label="Registered Users Over Time chart"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'New vs Recurring Members' })).toBeVisible();
  await expect(page.locator('.dashboard-chart-panel').filter({ has: page.getByRole('heading', { name: 'New vs Recurring Members' }) })).toContainText('Data unavailable');

  await page.getByRole('tab', { name: 'Loans' }).click();
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Loans disbursed' }).locator('.dashboard-metric-value')).toHaveText('3');
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Amount disbursed' }).locator('.dashboard-metric-value')).toHaveText('TZS 1,234,567');
  const chartTitle = 'Loan Transactions Amount: Disbursements vs Repayments chart';
  await expect(page.locator(`[aria-label="${chartTitle}"]`)).toBeVisible();
  const chart = page.getByRole('img', { name: chartTitle });
  const groups = chart.locator('.dashboard-chart-group');
  await expect(groups).toHaveCount(3);
  for (const [index, period, amount, compact, count] of [
    [0, 'Dec', '100,000', '100K', '1'],
    [1, 'Jan', '250,000', '250K', '2'],
    [2, 'Feb', '50,000', '50K', '0'],
  ] as const) {
    const group = groups.nth(index);
    await expect(group.locator('.dashboard-chart-bar-wrap')).toHaveCount(1);
    await expect(group.locator('.dashboard-chart-bar-wrap')).toHaveAttribute(
      'title', `${period} · Disbursements: TZS ${amount} · Repayments: ${count}`,
    );
    await expect(group.locator('.dashboard-chart-bar-value')).toHaveText(compact);
    await expect(group.getByText(`Repayments: ${count}`, { exact: true })).toBeVisible();
  }
  const values = page.getByRole('table', { name: 'Loan Transactions Amount: Disbursements vs Repayments values' });
  await expect(values).toContainText('TZS 100,000');
  await expect(values).toContainText('Repayments');

  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.getByRole('heading', { name: 'Funds In vs Funds Out' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Total Savings, Shares & Loans' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Risk Snapshot: PAR Buckets' })).toBeVisible();
  await expect(page.locator('.dashboard-chart-empty')).toHaveCount(3);

  const accessibility = await new AxeBuilder({ page }).include('.dashboard-page')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(accessibility.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('dashboard-data.png'), fullPage: true });
});

test('distinguishes unavailable charts from an empty scoped report', async ({ page }) => {
  await mockSignedIn(page);
  const report = emptyDashboardReport();
  const unavailable = {
    kind: 'bar', state: 'unavailable', labels: [], series: [],
    emptyMessage: 'Data unavailable', reason: 'Synthetic unavailable reason',
  };
  Object.assign(report.charts.fundsInVsFundsOut, unavailable);
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');
  const unavailablePanel = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Funds In vs Funds Out' }) });
  const emptyPanel = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Total Savings, Shares & Loans' }) });
  await expect(unavailablePanel).toContainText('Data unavailable');
  await expect(unavailablePanel).not.toContainText('0');
  await expect(emptyPanel).toContainText('0');
  await expect(emptyPanel.getByRole('status', { name: '0 records' })).toBeVisible();
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Total members' })).toContainText('0');
});

for (const [name, mutate] of [
  ['inconsistent counts', (r: DashboardReportFixture) => { r.metrics.totalMembers.value = '1'; r.metrics.activeMembers.value = '2'; }],
  ['invalid metric', (r: DashboardReportFixture) => { r.metrics.totalMembers.value = '-1'; }],
  ['incorrect metric format', (r: DashboardReportFixture) => { r.metrics.totalMembers.format = 'minor-units'; }],
  ['invalid chart value', (r: DashboardReportFixture) => {
    r.charts.memberGrowth = { kind: 'line', state: 'ready', labels: ['Jan'], series: [{ label: 'Members', values: ['12.5'], format: 'count', color: null }], emptyMessage: null };
  }],
  ['mismatched chart lengths', (r: DashboardReportFixture) => {
    r.charts.memberGrowth = { kind: 'line', state: 'ready', labels: ['Jan', 'Feb'], series: [{ label: 'Members', values: ['1'], format: 'count', color: null }], emptyMessage: null };
  }],
] as const) {
  test(`rejects malformed report: ${name}`, async ({ page }) => {
    await mockSignedIn(page);
    await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: reportFixture(mutate) }));
    await page.goto('/dashboard');
    await expect(page.getByText('Dashboard data could not be read.')).toBeVisible();
    await expect(page.locator('.dashboard-metric-value').filter({ hasText: '0' })).toHaveCount(0);
    await expect(page.locator('.dashboard-chart-card')).toHaveCount(0);
  });
}

for (const [status, message] of [
  [403, 'Dashboard access is not available for this account.'],
  [500, 'Dashboard data could not be loaded.'],
] as const) {
  test(`shows report error for HTTP ${status}, not empty data`, async ({ page }) => {
    await mockSignedIn(page);
    await page.route('**/api/dashboard/reports', (route) => route.fulfill({ status }));
    await page.goto('/dashboard');
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.locator('.dashboard-metric-value').filter({ hasText: '0' })).toHaveCount(0);
    await expect(page.locator('.dashboard-chart-empty')).toHaveCount(0);
  });
}

test('expired report session returns to sign in', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ status: 401 }));
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/access$/);
});

test('dashboard remains within viewport in each view', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/dashboard');
  for (const view of ['Overview', 'Members', 'Loans']) {
    await page.getByRole('tab', { name: view }).click();
    await expect(page.getByRole('tab', { name: view })).toHaveAttribute('aria-selected', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const text of bannedTexts) await expect(page.getByText(text, { exact: false })).toHaveCount(0);
    await expect(page.locator('.dashboard-metric-card').filter({ hasText: /\brecords\b/i })).toHaveCount(0);
  }
});

test('dashboard has no banned strings and no removed chart identifiers in UI', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/dashboard');
  const body = await page.content();
  for (const text of bannedTexts) {
    expect(body).not.toContain(text);
  }
  const removed = ['Members growth (cumulative)', 'Loans disbursed by month', 'Disbursements by product', 'Loan application stages', 'Clients by status'];
  for (const text of removed) {
    expect(body).not.toContain(text);
  }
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
    ['Campaigns', 'Run campaign'],
    ['Reports', 'Loan'],
    ['Import', 'Member'],
    ['Settings', 'General'],
  ];
  for (const [group, child] of groups) {
    const button = page.getByRole('button', { name: group, exact: true });
    await button.click();
    await expect(page.getByText(child, { exact: true })).toBeVisible();
    await button.click();
    await expect(page.getByText(child, { exact: true })).toBeHidden();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('navigation.png'), fullPage: true });
});
