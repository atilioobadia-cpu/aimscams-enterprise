import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

const loan = {
  id: 'loan-1',
  accountNumber: 'LN-001',
  memberName: 'Synthetic member',
  productName: 'Synthetic loan product',
  loanOfficerName: 'Synthetic officer',
  status: 'ACTIVE',
  tenure: 12,
  tenureUnit: 'Months',
  loanAmount: 500000,
  balance: 450000,
  disbursedPrincipalMinorUnits: 50000000,
  repaidPrincipalMinorUnits: 5000000,
  provisionedMinorUnits: 0,
  overdueDays: 0,
  provisioningStatus: 'CURRENT',
  createdDate: '2026-11-01T08:00:00Z',
  createdAt: '2026-11-01T08:00:00Z',
  minimumLoanAmount: 50000,
  maximumLoanAmount: 5000000,
  gracePeriod: 0,
  interestOnGracePeriod: false,
  multiplierOnSavings: 1,
  multiplierOnShares: 1,
  beforeDueDateNotificationDays: 3,
  gracePeriodBeforeArrear: 0,
  overDueDateNotificationDays: 1,
  daysBeforeNPA: 90,
  afterDefaultNotificationDays: 7,
  loanProvisioning: 'AUTO',
  enableMultipleDisbursements: false,
  enableMultipleLoans: false,
  quickLoan: false,
  excludeHolidaysOnArrears: false,
  interestRate: 12,
  interestRateType: 'Fixed',
  interestRatePeriod: 'Month',
  interestRateCalculationMethod: 'Reducing Balance With Equal Installment',
  fixedYearlyInterest: false,
  configureType: 'Accrual',
  accrualInterestCalculationTerm: 'On Due Date',
  accrueInterestAfterMaturity: false,
  capOnPrincipalBorrowed: null,
  repaymentStrategy: 'Charges, Interest and Principal',
  advancePaymentStrategy: null,
  advancePaymentsAdjustment: 'Adjust Next Installment',
  preClosureInterestCalculation: null,
  recalculateInterestOnRepayment: false,
  recalculateInterestOnAccrual: false,
  interestCompoundingOn: null,
  guarantors: 'Others',
  minimumGuarantors: 2,
  collateralType: 'Others',
  collateralRatio: 150,
  charges: [],
};

async function mockLoanApis(page: import('@playwright/test').Page) {
  await page.route((url) => url.pathname === '/api/access/loan-accounts', (route) => route.fulfill({ json: [loan] }));
  await page.route((url) => url.pathname === '/api/access/loan-accounts/loan-1', (route) => route.fulfill({ json: loan }));
  await page.route((url) => url.pathname === '/api/access/loan-accounts/loan-1/schedule', (route) => route.fulfill({ json: [] }));
  await page.route((url) => url.pathname === '/api/access/loan-accounts/loan-1/recovery-notices', (route) => route.fulfill({ json: [] }));
  await page.route((url) => url.pathname === '/api/access/loan-accounts/loan-1/disbursements', (route) => route.fulfill({ json: [] }));
  await page.route((url) => url.pathname === '/api/access/loan-accounts/loan-1/guarantors', (route) => route.fulfill({
    json: [{ id: 'guarantor-1', guarantorClientId: 'client-g', guaranteedAmountMinorUnits: 10000000, createdAt: '2026-11-02T08:00:00Z' }],
  }));
  await page.route((url) => url.pathname === '/api/clients', (route) => route.fulfill({
    json: [{ id: 'client-g', fullName: 'Guarantor Person', referenceNo: 'REF-G', status: 'ACTIVE' }],
  }));
}

test('clicking a loan row opens the full loan detail view', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApis(page);
  await page.goto('/account/loan');

  await page.getByRole('row').filter({ hasText: 'LN-001' }).getByRole('cell', { name: 'LN-001', exact: true }).click();

  await expect(page).toHaveURL(/\/account\/loan\/loan-1$/);
  const overview = page.getByRole('region', { name: 'Loan overview' });
  await expect(overview).toBeVisible();
  await expect(overview).toContainText('Synthetic member');
  await expect(page.getByText('Disbursed').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Guarantors' }).click();
  await expect(page.getByText('Guarantor Person')).toBeVisible();
  await expect(page.getByText('Last updated')).toHaveCount(0);
  await expect(page.getByText('No guarantors are recorded on this loan account.')).toHaveCount(0);
});

test('recording a tranche saves it as pending without moving money', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApis(page);
  await page.route((url) => url.pathname === '/api/access/loan-accounts/loan-1', (route) => route.fulfill({
    json: { ...loan, enableMultipleDisbursements: true },
  }));
  const posted: Array<Record<string, unknown>> = [];
  await page.route((url) => url.pathname === '/api/access/loan-accounts/loan-1/disbursements', async (route) => {
    if (route.request().method() === 'POST') {
      posted.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({ status: 201, json: {} });
      return;
    }
    await route.fulfill({ json: [] });
  });
  await page.goto('/account/loan/loan-1');

  await page.getByRole('button', { name: 'Plan tranche' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add tranche' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Expected disbursement date' }).click();
  const calendar = page.getByRole('dialog', { name: /^Choose date,/ });
  await calendar.getByLabel('Calendar month').selectOption('11');
  await calendar.getByLabel('Calendar year').selectOption('2026');
  await calendar.locator('[data-date="2026-12-20"]').click();
  await dialog.getByLabel('Principal (TZS)').fill('2500');
  await dialog.getByRole('button', { name: 'Save' }).click();

  await expect.poll(() => posted.length).toBe(1);
  expect(posted[0]).toMatchObject({
    expectedDisbursementDate: '2026-12-20',
    principalMinorUnits: 250000,
    status: 'Pending',
  });
  await expect(dialog).toHaveCount(0);
});

test('loan row actions expose View details and Edit for permitted roles', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApis(page);
  await page.goto('/account/loan');

  await page.getByRole('button', { name: 'Actions for loan LN-001' }).click();
  await expect(page.getByRole('menuitem', { name: 'View loan LN-001' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Edit loan LN-001' }).click();

  await expect(page).toHaveURL(/\/account\/loan\/edit\/loan-1$/);
  await expect(page.getByRole('region', { name: 'Edit loan' })).toBeVisible();
});

test('loan print opens the reusable viewer with a printable register', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApis(page);
  await page.goto('/account/loan');

  await page.getByRole('button', { name: 'Print', exact: true }).click();

  const viewer = page.locator('dialog.record-viewer-dialog');
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Print', exact: true })).toBeEnabled();
  await expect(viewer.getByText('LN-001')).toBeVisible();
  await expect(viewer.getByText('Synthetic member')).toBeVisible();
});

test('loan detail print opens the reusable viewer with the financial summary', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApis(page);
  await page.goto('/account/loan/loan-1');

  await expect(page.getByRole('region', { name: 'Loan overview' })).toBeVisible();
  await page.getByRole('button', { name: 'Print', exact: true }).click();

  const viewer = page.locator('dialog.record-viewer-dialog');
  await expect(viewer).toBeVisible();
  await expect(viewer.getByText('Outstanding balance')).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Print', exact: true })).toBeEnabled();
});
