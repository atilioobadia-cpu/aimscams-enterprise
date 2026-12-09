import AxeBuilder from '@axe-core/playwright';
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

test('stored loan documents open in the reusable viewer without a new browser tab', async ({ page }) => {
  await mockSignedIn(page);
  await mockLoanApplicationApis(page);
  const documentUrl = '/api/access/loan-applications/application-edit-1/documents';
  await page.route((url) => url.pathname === documentUrl, (route) => route.fulfill({
    json: [
      {
        id: 'document-view-1',
        documentType: 'Identity document',
        fileName: 'identity.svg',
        comments: 'Uploaded copy',
        uploadedAt: '2026-12-08T10:00:00Z',
        contentType: 'image/svg+xml',
        sizeBytes: 120,
      },
      {
        id: 'document-view-2',
        documentType: 'Income statement',
        fileName: 'income.svg',
        comments: 'Supporting file',
        uploadedAt: '2026-12-07T10:00:00Z',
        contentType: 'image/svg+xml',
        sizeBytes: 120,
      },
    ],
  }));
  await page.route((url) => url.pathname.endsWith('/documents/document-view-1/download'), (route) => route.fulfill({
    status: 200,
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="#087bb5"/></svg>',
  }));
  await page.route((url) => url.pathname.endsWith('/documents/document-view-2/download'), (route) => route.fulfill({
    status: 200,
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><circle cx="40" cy="20" r="18" fill="#087bb5"/></svg>',
  }));
  await page.route((url) => url.pathname === '/api/access/document-audit', (route) => route.fulfill({ status: 204 }));

  await page.goto('/account/loan-application');
  await page.getByRole('row').filter({ hasText: 'Alpha Associates' }).getByRole('cell', { name: 'Alpha Associates', exact: true }).click();

  const detail = page.locator('dialog.client-detail-dialog');
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Documents', exact: true }).click();
  const documentRow = detail.getByRole('row').filter({ hasText: 'identity.svg' });
  await documentRow.getByRole('button', { name: 'Document actions' }).first().click();
  await page.getByRole('menuitem', { name: 'View' }).click();

  const viewer = page.locator('dialog.record-viewer-dialog');
  await expect(viewer).toBeVisible();
  await expect(viewer.locator('.record-viewer-toolbar')).toBeVisible();
  await expect(viewer.getByRole('img', { name: 'identity.svg' })).toBeVisible();
  const accessibility = await new AxeBuilder({ page })
    .include('dialog.record-viewer-dialog')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await viewer.getByRole('button', { name: /Income statement/ }).click();
  await expect(viewer.getByRole('img', { name: 'income.svg' })).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Search this document' })).toHaveCount(0);
  await expect(viewer.getByRole('button', { name: 'Rotate left' })).toBeEnabled();
  await expect(viewer.getByRole('button', { name: 'Print' })).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  const viewerBounds = await viewer.boundingBox();
  expect(viewerBounds?.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const imageBounds = await viewer.getByRole('img', { name: 'income.svg' }).boundingBox();
  expect(imageBounds?.width).toBeGreaterThan(200);
  const downloadPromise = page.waitForEvent('download');
  await viewer.getByRole('button', { name: 'Download original' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('income.svg');
  expect(page.context().pages()).toHaveLength(1);
});
