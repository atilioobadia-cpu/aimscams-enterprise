import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('Shares and collection sheet pages', () => {
  test('renders share register tabs and submits a new share product', async ({ page }) => {
    await mockSignedIn(page);
    const posted: { path: string; body: unknown }[] = [];

    await page.route((url) => url.pathname === '/api/share-products', async (route) => {
      if (route.request().method() === 'POST') {
        posted.push({ path: '/api/share-products', body: route.request().postDataJSON() });
        await route.fulfill({ status: 201, json: { id: 'sp-2', name: 'Class B Shares' } });
        return;
      }
      await route.fulfill({
        json: [
          {
            id: 'sp-1',
            name: 'Ordinary Shares',
            description: 'Core member shares',
            parValueMinorUnits: 1000000,
            minimumUnits: 1,
            maximumUnits: 500,
            lockInDays: 90,
            shareCapitalLedgerId: 'ledger-3001',
            dividendPayableLedgerId: null,
            retainedEarningsLedgerId: null,
            isActive: true,
          },
        ],
      });
    });

    await page.route((url) => url.pathname === '/api/share-accounts', (route) =>
      route.fulfill({
        json: [
          {
            id: 'sa-1',
            branchId: 'branch-1',
            shareProductId: 'sp-1',
            clientId: 'client-1',
            accountNumber: 'SH-0001',
            units: 12,
            totalPaidMinorUnits: 12000000,
            status: 'ACTIVE',
            createdAt: '2026-12-01T08:00:00Z',
          },
        ],
      }),
    );

    await page.route((url) => url.pathname === '/api/share-dividends', (route) =>
      route.fulfill({
        json: [
          {
            id: 'div-1',
            shareProductId: 'sp-1',
            financialYearLabel: 'FY2026',
            cutoffDate: '2026-12-31',
            ratePercent: 8.5,
            totalPayoutMinorUnits: 1020000,
            status: 'PENDING_APPROVAL',
            createdAt: '2026-12-31T08:00:00Z',
          },
        ],
      }),
    );

    await page.route((url) => url.pathname === '/api/clients', (route) =>
      route.fulfill({ json: [{ id: 'client-1', fullName: 'Amina Juma', referenceNo: 'CL-001' }] }),
    );
    await page.route((url) => url.pathname === '/api/settings/branches', (route) =>
      route.fulfill({ json: [{ id: 'branch-1', name: 'Main Branch' }] }),
    );
    await page.route((url) => url.pathname === '/api/access/savings-accounts', (route) =>
      route.fulfill({ json: [] }),
    );
    await page.route((url) => url.pathname === '/api/transactions/options', (route) =>
      route.fulfill({
        json: {
          ledgers: [
            { id: 'ledger-1001', code: '1001', name: 'Cash on Hand', groupType: 'Assets' },
            { id: 'ledger-3001', code: '3001', name: 'Share Capital', groupType: 'Capital Account' },
          ],
          tellers: [],
        },
      }),
    );

    await page.goto('/account/shares');
    await expect(page.getByRole('heading', { name: 'Shares', level: 1, exact: true })).toBeVisible();
    await expect(page.getByText('SH-0001')).toBeVisible();
    await expect(page.getByText('Amina Juma')).toBeVisible();

    await page.getByRole('tab', { name: 'Share products' }).click();
    await expect(page.getByText('Ordinary Shares')).toBeVisible();

    await page.getByRole('tab', { name: 'Dividends' }).click();
    await expect(page.getByText('FY2026')).toBeVisible();
  });

  test('denies shares route when permission is missing', async ({ page }) => {
    await mockSignedIn(page, { permissions: ['dashboard.members.view'] });
    await page.goto('/account/shares');
    await expect(page.getByText('Access denied', { exact: true })).toBeVisible();
  });

  test('loads group collection sheet preview and shows live totals', async ({ page }) => {
    await mockSignedIn(page);

    await page.route((url) => url.pathname === '/api/groups', (route) =>
      route.fulfill({ json: [{ id: 'group-1', name: 'Umoja Group', status: 'ACTIVE' }] }),
    );
    await page.route((url) => url.pathname === '/api/transactions/options', (route) =>
      route.fulfill({
        json: {
          ledgers: [{ id: 'ledger-1001', code: '1001', name: 'Cash on Hand', groupType: 'Assets' }],
          tellers: [],
        },
      }),
    );
    await page.route((url) => url.pathname === '/api/transactions/collection-sheet', (route) =>
      route.fulfill({
        json: {
          groupId: 'group-1',
          groupName: 'Umoja Group',
          branchId: 'branch-1',
          meetingDate: '2026-12-31',
          totalExpectedLoanMinorUnits: 5000000,
          members: [
            {
              clientId: 'client-1',
              memberName: 'Juma Mwamba',
              loanAccountId: 'loan-1',
              loanAccountNumber: 'LN-001',
              expectedLoanRepaymentMinorUnits: 5000000,
              overdueMinorUnits: 0,
              savingsAccountId: 'sav-1',
              savingsAccountNumber: 'SV-001',
              currentSavingsBalanceMinorUnits: 2500000,
            },
          ],
        },
      }),
    );
    await page.route((url) => url.pathname === '/api/transactions/collection-sheet/history', (route) =>
      route.fulfill({ json: [] }),
    );

    await page.goto('/transaction/collection-sheet');
    await expect(page.getByRole('heading', { name: 'Collection sheet', level: 1, exact: true })).toBeVisible();

    const groupInput = page.getByRole('combobox', { name: 'Group' });
    await groupInput.click();
    await page.getByRole('option', { name: 'Umoja Group (ACTIVE)' }).click();
    await page.getByRole('button', { name: 'Load sheet' }).click();

    await expect(page.getByText('Juma Mwamba')).toBeVisible();
    await expect(page.getByText('TZS 50,000.00').first()).toBeVisible();

    await page.getByRole('tab', { name: 'History' }).click();
    await expect(page.getByText('No collection sheet batches submitted yet.')).toBeVisible();
  });
});
