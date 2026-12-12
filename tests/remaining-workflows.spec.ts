import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('Remaining workflows', () => {
  test.beforeEach(async ({ page }) => {
    await mockSignedIn(page);
    await page.route('**/api/clients**', (r) => r.fulfill({ json: [{ id: 'c1', fullName: 'Test Member', referenceNo: 'REF1', status: 'ACTIVE', memberNo: 'M001' }] }));
    await page.route('**/api/access/loans**', (r) => r.fulfill({ json: [{ id: 'l1', accountNumber: 'LN-001', memberName: 'Test', balanceMinorUnits: 100000, status: 'ACTIVE', currency: 'TZS' }] }));
    await page.route('**/api/access/savings-accounts**', (r) => r.fulfill({ json: [{ id: 's1', accountNumber: 'SA-001', memberName: 'Test', balanceMinorUnits: 50000, status: 'Active', currency: 'TZS' }] }));
    await page.route('**/api/groups**', (r) => r.fulfill({ json: [{ id: 'g1', name: 'Test Group', status: 'ACTIVE' }] }));
    await page.route('**/api/groups/*/members', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/access/loan-accounts/*/guarantors', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/accounting/arrears-classification/history', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/transactions/overpayments/pending', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/loans/restructuring/history', (r) => r.fulfill({ json: [] }));
  });

  test('member exit page loads', async ({ page }) => {
    await page.goto('/account/member-exit');
    await expect(page.getByRole('heading', { name: 'Member exit and suspension' })).toBeVisible();
  });

  test('group membership page loads', async ({ page }) => {
    await page.goto('/account/groups');
    await expect(page.getByRole('heading', { name: 'Group membership management' })).toBeVisible();
  });

  test('guarantor page loads', async ({ page }) => {
    await page.goto('/account/guarantors');
    await expect(page.getByRole('heading', { name: 'Guarantor and collateral management' })).toBeVisible();
  });

  test('early settlement page loads', async ({ page }) => {
    await page.goto('/account/early-settlement');
    await expect(page.getByRole('heading', { name: 'Early settlement' })).toBeVisible();
  });

  test('write-off page loads', async ({ page }) => {
    await page.goto('/account/write-off');
    await expect(page.getByRole('heading', { name: 'Write-off and recovery' })).toBeVisible();
  });

  test('savings transaction page loads', async ({ page }) => {
    await page.goto('/account/saving/transactions');
    await expect(page.getByRole('heading', { name: 'Savings transactions' })).toBeVisible();
  });

  test('arrears classification page loads', async ({ page }) => {
    await page.goto('/account/arrears');
    await expect(page.getByRole('heading', { name: 'Arrears classification' })).toBeVisible();
  });

  test('overpayment management page loads', async ({ page }) => {
    await page.goto('/account/overpayments');
    await expect(page.getByRole('heading', { name: 'Overpayment management' })).toBeVisible();
  });

  test('restructuring management page loads', async ({ page }) => {
    await page.goto('/account/restructuring');
    await expect(page.getByRole('heading', { name: 'Loan restructuring management' })).toBeVisible();
  });
});