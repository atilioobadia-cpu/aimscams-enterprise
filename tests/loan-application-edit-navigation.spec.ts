import { expect, type Page, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

const application = {
  id: 'application-edit-1',
  memberName: 'Alpha Associates',
  productName: 'EMERGENCY LOAN',
  loanOfficerName: 'Officer',
  stage: 'KYC & Documentation',
  status: 'Pending',
  tenure: 5,
  tenurePeriod: 'Months',
  createdDate: '2026-12-06',
  principalAmount: 700000,
  interestRate: 3.5,
  interestRatePeriod: 'Month',
  interestCalculationMethod: 'REDUCING_BALANCE_EQUAL_INSTALLMENT',
  gracePeriod: 0,
  paymentDestination: 'CASH',
  clientId: 'client-edit-1',
};

async function mockLoanApplicationApis(page: Page) {
  const base = '/api/access/loan-applications/application-edit-1';
  await page.route((url) => url.pathname === '/api/access/loan-applications', (route) => route.fulfill({ json: [application] }));
  await page.route((url) => url.pathname === base, (route) => route.fulfill({ json: application }));
  for (const suffix of ['documents', 'notes', 'stage-history', 'audit-events']) {
    await page.route((url) => url.pathname === `${base}/${suffix}`, (route) => route.fulfill({ json: [] }));
  }
  await page.route((url) => url.pathname === '/api/clients/client-edit-1', (route) => route.fulfill({
    json: { id: 'client-edit-1', fullName: 'Alpha Associates', memberNo: '123', profileJson: '{}' },
  }));
  await page.route((url) => url.pathname === '/api/clients', (route) => route.fulfill({
    json: [{ id: 'client-edit-1', fullName: 'Alpha Associates', referenceNo: '123', status: 'Active' }],
  }));
  await page.route((url) => url.pathname === '/api/settings/loan-products', (route) => route.fulfill({
    json: [{
      id: 'product-edit-1', name: 'EMERGENCY LOAN', status: 'Active', interestRate: 3.5,
      interestRateCalculationMethod: 'Reducing Balance With Equal Installment', minimumLoanAmount: 50000,
      maximumLoanAmount: 10000000, tenureMin: 1, tenureMax: 24, tenureUnit: 'Months', gracePeriod: 0,
      interestOnGracePeriod: false, interestRatePeriod: 'Month',
    }],
  }));
}

test('row action Edit opens the edit wizard instead of the review popup', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApplicationApis(page);
  await page.goto('/account/loan-application');

  const row = page.getByRole('row').filter({ hasText: 'Alpha Associates' });
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: 'Actions for loan application Alpha Associates' }).click();
  await page.getByRole('menuitem', { name: 'Edit loan application Alpha Associates' }).click();

  const wizard = page.locator('dialog.loan-application-dialog');
  await expect(wizard).toBeVisible();
  await expect(wizard.locator('h2').first()).toHaveText('Edit loan application');
  await expect(page.locator('dialog.client-detail-dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/account\/loan-application\/edit\/application-edit-1$/);
  await expect(wizard.locator('input[type="number"]').first()).toHaveValue('700000');
});

test('review popup Edit opens the wizard and closing it returns to the list', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApplicationApis(page);
  await page.goto('/account/loan-application');

  await page.getByRole('row').filter({ hasText: 'Alpha Associates' }).click();
  const dialog = page.locator('dialog.client-detail-dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /Edit/ }).click();

  const wizard = page.locator('dialog.loan-application-dialog');
  await expect(wizard).toBeVisible();
  await expect(page).toHaveURL(/\/account\/loan-application\/edit\/application-edit-1$/);

  await wizard.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(page).toHaveURL(/\/account\/loan-application$/);
  await expect(wizard).toHaveCount(0);
});
