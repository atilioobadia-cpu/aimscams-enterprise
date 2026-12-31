import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('Phase 3 UI pages', () => {
  test('renders term deposits accounts, products, and operations tabs', async ({ page }) => {
    await mockSignedIn(page);

    await page.route((url) => url.pathname === '/api/term-deposit-accounts', (route) =>
      route.fulfill({
        json: [
          {
            id: 'td-1',
            branchId: 'branch-1',
            productId: 'tdp-1',
            clientId: 'client-1',
            depositType: 'FIXED',
            accountNumber: 'FD-2026-001',
            linkedSavingsAccountId: null,
            principalMinorUnits: 50000000,
            targetInstallmentMinorUnits: 0,
            tenureDays: 90,
            annualInterestRatePercent: 12,
            withholdingTaxRatePercent: 10,
            prematurePenaltyRatePercent: 20,
            startDate: '2026-01-01',
            maturityDate: '2026-04-01',
            accruedInterestMinorUnits: 147945,
            totalTaxWithheldMinorUnits: 0,
            penaltyChargedMinorUnits: 0,
            lastAccrualDate: '2026-01-10',
            maturityAction: 'ROLLOVER',
            status: 'ACTIVE',
          },
        ],
      }),
    );
    await page.route((url) => url.pathname === '/api/term-deposit-products', (route) =>
      route.fulfill({
        json: [
          {
            id: 'tdp-1',
            name: '90-Day Fixed Deposit',
            depositType: 'FIXED',
            description: 'Standard FD',
            minPrincipalMinorUnits: 10000000,
            maxPrincipalMinorUnits: 500000000,
            minTenureDays: 30,
            maxTenureDays: 365,
            annualInterestRatePercent: 12,
            withholdingTaxRatePercent: 10,
            prematurePenaltyRatePercent: 20,
            compoundingFrequency: 'MATURITY',
            isActive: true,
          },
        ],
      }),
    );
    await page.route((url) => url.pathname === '/api/clients', (route) =>
      route.fulfill({ json: [{ id: 'client-1', fullName: 'Neema Mushi', referenceNo: 'CL-001' }] }),
    );
    await page.route((url) => url.pathname === '/api/access/savings-accounts', (route) => route.fulfill({ json: [] }));
    await page.route((url) => url.pathname === '/api/transactions/options', (route) =>
      route.fulfill({ json: { ledgers: [], tellers: [] } }),
    );

    await page.goto('/account/term-deposits');
    await expect(page.getByRole('heading', { name: 'Term deposits', level: 1, exact: true })).toBeVisible();
    await expect(page.getByText('FD-2026-001')).toBeVisible();

    await page.getByRole('tab', { name: 'Products' }).click();
    await expect(page.getByText('90-Day Fixed Deposit')).toBeVisible();

    await page.getByRole('tab', { name: 'Operations' }).click();
    await expect(page.getByText('Term deposit servicing')).toBeVisible();
  });

  test('renders mobile money collections and retries a dead-letter outbox message', async ({ page }) => {
    await mockSignedIn(page);
    let retried = false;

    await page.route((url) => url.pathname === '/api/mobile-money/transactions', (route) =>
      route.fulfill({
        json: [
          {
            id: 'mm-1',
            provider: 'MPESA_TZ',
            internalReference: 'MOMO-001',
            providerReference: 'SBX-001',
            phoneNumber: '255712345678',
            amountMinorUnits: 250000,
            currency: 'TZS',
            targetType: 'SAVINGS',
            status: 'COMPLETED',
            failureReason: null,
            createdAt: '2026-12-31T08:00:00Z',
            completedAt: '2026-12-31T08:01:00Z',
          },
        ],
      }),
    );
    await page.route((url) => url.pathname === '/api/access/savings-accounts', (route) => route.fulfill({ json: [] }));
    await page.route((url) => url.pathname === '/api/access/loan-accounts', (route) => route.fulfill({ json: [] }));
    await page.route((url) => url.pathname === '/api/accounting/outbox/messages', (route) =>
      route.fulfill({
        json: [
          {
            id: 'ob-1',
            channel: 'SMS',
            eventType: 'mobile-money.completed',
            recipient: '255712345678',
            status: retried ? 'PENDING' : 'DEAD_LETTER',
            attemptCount: retried ? 0 : 5,
            maxAttempts: 5,
            lastError: retried ? null : 'Gateway timeout',
            createdAt: '2026-12-31T08:01:00Z',
          },
        ],
      }),
    );
    await page.route((url) => url.pathname === '/api/accounting/outbox/retry/ob-1', (route) => {
      retried = true;
      return route.fulfill({ json: { id: 'ob-1', status: 'PENDING' } });
    });

    await page.goto('/transaction/mobile-money');
    await expect(page.getByRole('heading', { name: 'Mobile money', level: 1, exact: true })).toBeVisible();
    await expect(page.getByText('MOMO-001')).toBeVisible();

    await page.getByRole('tab', { name: 'Outbox queue' }).click();
    await expect(page.getByText('DEAD_LETTER')).toBeVisible();
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('PENDING')).toBeVisible();
  });

  test('renders CRB export preview and batch history', async ({ page }) => {
    await mockSignedIn(page);

    await page.route((url) => url.pathname === '/api/reports/crb/history', (route) =>
      route.fulfill({
        json: [
          {
            id: 'batch-1',
            asOfDate: '2026-12-31',
            format: 'CSV',
            recordCount: 5,
            sha256Checksum: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            generatedAt: '2026-12-31T09:00:00Z',
          },
        ],
      }),
    );
    await page.route((url) => url.pathname === '/api/reports/crb/export', (route) =>
      route.fulfill({
        json: {
          batchId: 'batch-2',
          asOfDate: '2026-12-31',
          format: 'JSON',
          recordCount: 1,
          sha256Checksum: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          records: [
            {
              memberNo: 'MEM-1001',
              borrowerName: 'Juma Ally',
              nationalId: '19900101-12345-00001-12',
              phone: '255712345678',
              accountNumber: 'LN-1001',
              facilityStatus: 'DELINQUENT',
              currency: 'TZS',
              disbursedPrincipalMinorUnits: 2000000,
              outstandingPrincipalMinorUnits: 1500000,
              arrearsMinorUnits: 500000,
              daysPastDue: 100,
              classification: 'SUBSTANDARD',
              lastPaymentDate: '2026-09-01',
              guarantorCount: 2,
            },
          ],
        },
      }),
    );

    await page.goto('/reports/loan/CrbExport');
    await expect(page.getByRole('heading', { name: 'Credit Reference Bureau export', level: 1, exact: true })).toBeVisible();
    await expect(page.getByText('abcdef1234567890…')).toBeVisible();

    await page.getByRole('button', { name: 'Generate preview' }).click();
    await expect(page.getByText('LN-1001')).toBeVisible();
    await expect(page.getByText('SUBSTANDARD')).toBeVisible();
  });
});
