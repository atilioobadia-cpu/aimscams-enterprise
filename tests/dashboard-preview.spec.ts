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
  'Data unavailable',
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

  const overviewTab = page.getByRole('tab', { name: 'Overview' });
  await overviewTab.click();
const insetFocusCue = await overviewTab.evaluate((element) =>
    getComputedStyle(element).boxShadow.includes('inset'),
  );
  expect(insetFocusCue).toBe(true);

  for (const text of bannedTexts) {
    await expect(page.locator(`text=${text}`)).toHaveCount(0);
  }
  await expect(page.locator('.dashboard-metric-card a, .dashboard-metric-card button')).toHaveCount(0);
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: /\brecords\b/i })).toHaveCount(0);
  await expect(page.locator('.dashboard-metric-card')).toHaveCount(4);

  await page.getByRole('tab', { name: 'Members' }).click();
  await expect(page.getByRole('heading', { name: 'Member Growth' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Member Activity' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Loan Participation' })).toBeVisible();

  await page.getByRole('tab', { name: 'Loans' }).click();
  await expect(page.getByRole('heading', { name: 'Loan Disbursement Trends' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Defaults by Loan Product' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Portfolio at Risk (PAR)' })).toBeVisible();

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
    draft.metrics.outstandingLoanPrincipal.value = '987654321';
    draft.metrics.principalInArrears.value = '123456700';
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
    draft.charts.loanDisbursementTrends = {
      kind: 'line', state: 'ready', labels: ['Dec', 'Jan', 'Feb'],
      series: [
        { label: 'Disbursed amount', values: ['10000000', '25000000', '5000000'], format: 'minor-units', color: '#0F766E' },
        { label: 'Disbursement count', values: ['1', '2', '0'], format: 'count', color: '#C45B45' },
      ],
      emptyMessage: null,
    };
  });
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');

  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Total members' }).locator('.dashboard-metric-value')).toHaveText('12');
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Clients in arrears' }).locator('.dashboard-metric-value')).toHaveText('0');
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Outstanding loan principal' }).locator('.dashboard-metric-value')).toHaveText('TZS 9,876,543.21');
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Principal in arrears' }).locator('.dashboard-metric-value')).toHaveText('TZS 1,234,567');

  await page.getByRole('tab', { name: 'Members' }).click();
  const memberChart = page.getByRole('img', { name: 'Member Growth chart' });
  await expect(memberChart).toBeVisible();
  await expect(memberChart.locator('text.dashboard-chart-axis-label')).toHaveText(['12', '8', '4', '0']);
  await expect(page.getByRole('heading', { name: 'Member Growth' })).toBeVisible();

  await page.getByRole('tab', { name: 'Loans' }).click();
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Loans disbursed' }).locator('.dashboard-metric-value')).toHaveText('3');
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Amount disbursed' }).locator('.dashboard-metric-value')).toHaveText('TZS 1,234,567');
  const chart = page.getByRole('img', { name: 'Loan Disbursement Trends chart' });
  await expect(chart).toBeVisible();
  await expect(chart.locator('text.dashboard-chart-label')).toHaveText(['Dec', 'Jan', 'Feb']);
  await expect(chart.locator('text.dashboard-chart-axis-label')).toHaveText(['250K', '166K', '83K', '0']);
  await expect(chart.locator('line.dashboard-chart-axis')).toHaveCount(2);
  await expect(chart.locator('line.dashboard-chart-gridline')).toHaveCount(4);
  await expect(chart.locator('path.dashboard-chart-line')).toHaveCount(2);
  const points = chart.locator('circle[tabindex="0"]');
  await expect(points).toHaveCount(6);
  await expect(chart.locator('circle[aria-label="Disbursed amount, Dec: TZS 100,000"]')).toHaveCount(1);
  await expect(chart.locator('circle[aria-label="Disbursement count, Dec: 1"]')).toHaveCount(1);
  await expect(chart.locator('circle[aria-label="Disbursed amount, Jan: TZS 250,000"]')).toHaveCount(1);
  await expect(chart.locator('circle[aria-label="Disbursement count, Jan: 2"]')).toHaveCount(1);

  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.getByRole('heading', { name: 'Funds In vs Funds Out' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Total Savings, Shares & Loans' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Risk Snapshot: PAR Buckets' })).toBeVisible();
  await expect(page.locator('.dashboard-chart-empty')).toHaveCount(3);

  await page.locator('main').evaluate((el) => Promise.all(
    el.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)),
  ));
  const accessibility = await new AxeBuilder({ page }).include('.dashboard-page')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(accessibility.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('dashboard-data.png'), fullPage: true });
});

test('member dashboard gender and age filters send selected values to the report API', async ({ page }) => {
  await mockSignedIn(page);
  const report = reportFixture((draft) => {
    draft.filterOptions = {
      branches: [], products: [], clientTypes: [],
      genders: [{ value: 'Female', label: 'Female' }, { value: 'Male', label: 'Male' }],
      ages: [{ value: '31', label: '31 years' }, { value: '42', label: '42 years' }],
    };
  });
  const requests: URL[] = [];
  await page.route('**/api/dashboard/reports**', async (route) => {
    requests.push(new URL(route.request().url()));
    await route.fulfill({ json: report });
  });
  await page.goto('/dashboard');
  await page.getByRole('tab', { name: 'Members' }).click();

  const gender = page.getByRole('combobox', { name: /^Gender filter:/ });
  await expect(gender).toBeEnabled();
  await gender.click();
  await page.getByRole('option', { name: 'Female' }).click();
  await expect.poll(() => requests.some((url) => url.searchParams.get('gender') === 'Female')).toBe(true);

  const age = page.getByRole('spinbutton', { name: 'Age filter' });
  await expect(age).toBeEnabled();
  await age.fill('31');
  await expect.poll(() => requests.some((url) => url.searchParams.get('gender') === 'Female' && url.searchParams.get('age') === '31')).toBe(true);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect.poll(() => requests.some((url) => !url.searchParams.has('gender') && !url.searchParams.has('age'))).toBe(true);
});

test('distinguishes unavailable charts from an empty scoped report', async ({ page }) => {
  await mockSignedIn(page);
  const report = emptyDashboardReport();
  const unavailable = {
    kind: 'bar', state: 'unavailable', labels: [], series: [],
    emptyMessage: 'No chart data', reason: 'Synthetic unavailable reason',
  };
  Object.assign(report.charts.fundsInVsFundsOut, unavailable);
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');
  const unavailablePanel = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Funds In vs Funds Out' }) });
  const emptyPanel = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Total Savings, Shares & Loans' }) });
  await expect(unavailablePanel).toContainText('No chart data');
  await expect(unavailablePanel).not.toContainText('0');
  await expect(emptyPanel).toContainText('No records yet');
  await expect(emptyPanel.getByRole('status')).toContainText('No records for the selected period');
  await expect(page.locator('.dashboard-metric-card').filter({ hasText: 'Total members' })).toContainText('0');
});

test('shows no trend state for an all-zero ready line chart', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  const report = reportFixture((draft) => {
    draft.charts.loanDisbursementTrends = {
      kind: 'line', state: 'ready', labels: ['Jan', 'Feb'],
      series: [
        { label: 'Disbursed amount', values: ['0', '0'], format: 'minor-units', color: null },
        { label: 'Disbursement count', values: ['0', '0'], format: 'count', color: null },
      ],
      emptyMessage: null,
    };
  });
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({ json: report }));
  await page.goto('/dashboard');
  await page.getByRole('tab', { name: 'Loans' }).click();

  const trendPanel = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Loan Disbursement Trends' }) });
  await expect(trendPanel).toContainText('No trend data');
  await expect(page.getByRole('img', { name: 'Loan Disbursement Trends chart' })).toHaveCount(0);
  await expect(trendPanel.locator('svg:not(.lucide)')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('dashboard-no-trend.png'), fullPage: true });
});

for (const [name, mutate] of [
  ['inconsistent counts', (r: DashboardReportFixture) => { r.metrics.totalMembers.value = '1'; r.metrics.activeMembers.value = '2'; }],
  ['invalid metric', (r: DashboardReportFixture) => { r.metrics.totalMembers.value = '-1'; }],
  ['incorrect metric format', (r: DashboardReportFixture) => { r.metrics.totalMembers.format = 'minor-units'; }],
  ['incorrect outstanding principal format', (r: DashboardReportFixture) => { r.metrics.outstandingLoanPrincipal.format = 'count'; }],
  ['invalid arrears value', (r: DashboardReportFixture) => { r.metrics.principalInArrears.value = '-1'; }],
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
  const body = await page.locator('body').textContent();
  for (const text of bannedTexts) {
    expect(body).not.toContain(text);
  }
  const removed = ['Members growth (cumulative)', 'Loans disbursed by month', 'Disbursements by product', 'Loan application stages', 'Clients by status'];
  for (const text of removed) {
    expect(body).not.toContain(text);
  }
});

test('sidebar profile opens and handles failed logout', async ({ page }, testInfo) => {
  await mockSignedIn(page, { name: 'Synthetic staff', email: 'staff@example.invalid' });
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 500 }));
  await page.goto('/dashboard');
  const profile = page.getByLabel('Account menu for Synthetic staff');
  await profile.waitFor({ state: 'attached' });
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  if (await expand.isVisible()) await expand.click();
  await expect(profile).toBeVisible();
  await profile.click();
  await expect(page.getByText('staff@example.invalid', { exact: true })).toBeVisible();
  await expect(page.getByText('My Groups', { exact: true })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include('.shell-sidebar')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(accessibility.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('profile-menu.png') });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem', { name: 'Log out' })).toBeHidden();
  await expect(profile).toBeFocused();
  await profile.click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.locator('.shell-profile-signout-error')).toHaveText(/server could not end your session \(HTTP 500\)/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('sidebar profile uses the full name and uppercase initials', async ({ page }) => {
  await mockSignedIn(page, { name: 'staff@example.invalid', fullName: 'Atilio Obadia', email: 'staff@example.invalid' });
  await page.goto('/dashboard');
  const profile = page.getByLabel('Account menu for Atilio Obadia');
  await profile.waitFor({ state: 'attached' });
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  if (await expand.isVisible()) await expand.click();
  await expect(profile).toBeVisible();
  await expect(profile.locator('.shell-sidebar-profile-name')).toHaveText(/Atilio obadia/i);
  await expect(profile).not.toContainText('staff@example.invalid');
  await expect(profile.locator('.shell-profile-initials')).toHaveCSS('background-color', 'rgb(8, 123, 181)');
  await expect(profile.locator('.shell-profile-initials')).toHaveCSS('text-transform', 'uppercase');
});

test('successful profile logout returns to sign in', async ({ page }) => {
  await mockSignedIn(page, { name: 'Synthetic staff' });
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 204 }));
  await page.goto('/dashboard');
  const profile = page.getByLabel('Account menu for Synthetic staff');
  await profile.waitFor({ state: 'attached' });
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  if (await expand.isVisible()) await expand.click();
  await profile.click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/access$/);
});

test('shows the original navigation groups and their reachable destinations', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  await page.goto('/dashboard');
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  const collapse = page.getByRole('button', { name: 'Collapse navigation' });
  await expect(expand.or(collapse)).toBeVisible();
  if (await expand.isVisible()) {
    await expand.click();
  }
  await expect(collapse).toBeVisible();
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
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(page.getByText(child, { exact: true })).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button.locator('xpath=following-sibling::div[contains(@class,"shell-submenu-motion")]')).toHaveAttribute('aria-hidden', 'true');
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('navigation.png'), fullPage: true });
});
