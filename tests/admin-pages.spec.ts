import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('Admin pages', () => {
  test.beforeEach(async ({ page }) => {
    await mockSignedIn(page);
    await page.route('**/api/accounting/interest-accrual/settings', (r) => r.fulfill({ json: { configured: true, debitLedgerId: 'd1', debitLedgerCode: '1505', debitLedgerName: 'Interest Receivable', creditLedgerId: 'c1', creditLedgerCode: '4001', creditLedgerName: 'Interest Income', systemActorUserId: 'u1', currency: 'TZS', enabled: false, effectiveFrom: null } }));
    await page.route('**/api/accounting/interest-accrual/history', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/accounting/interest-accrual/scheduler', (r) => r.fulfill({ json: { enabled: false, timeZoneId: 'Africa/Dar_es_Salaam', runAtLocalTime: '23:30', maxRetries: 3, retryDelaySeconds: 60, runOnStartupIfMissed: true, configError: null, lastRun: null, nextRunUtc: null } }));
    await page.route('**/api/monitoring/status', (r) => r.fulfill({ json: { databaseReachable: true, databaseLatencyMs: 5, recentAccrualFailures: 0, recentAccrualBlocked: 0, backupStale: false, backupStatusMessage: 'ok', checkedAtUtc: new Date().toISOString() } }));
    await page.route('**/api/monitoring/backup/history', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/accounting/penalty-posting/settings', (r) => r.fulfill({ json: { configured: false, debitLedgerId: null, debitLedgerCode: null, debitLedgerName: null, creditLedgerId: null, creditLedgerCode: null, creditLedgerName: null, systemActorUserId: null, currency: 'TZS', enabled: false, effectiveFrom: null } }));
    await page.route('**/api/accounting/ledgers', (r) => r.fulfill({ json: [{ id: 'l1', code: '1505', name: 'Interest Receivable' }] }));
  });

  test('accrual settings page loads', async ({ page }) => {
    await page.goto('/settings/accrual');
    await expect(page.getByRole('heading', { name: 'Interest accrual settings' })).toBeVisible();
  });

  test('scheduler admin page loads', async ({ page }) => {
    await page.goto('/settings/scheduler');
    await expect(page.getByRole('heading', { name: 'Accrual scheduler administration' })).toBeVisible();
    await expect(page.getByText('Africa/Dar_es_Salaam')).toBeVisible();
  });

  test('monitoring page loads', async ({ page }) => {
    await page.goto('/settings/monitoring');
    await expect(page.getByRole('heading', { name: 'Operational monitoring' })).toBeVisible();
    await expect(page.getByText('Database reachable:')).toBeVisible();
  });

  test('backup history page loads', async ({ page }) => {
    await page.goto('/settings/backup-history');
    await expect(page.getByRole('heading', { name: 'Backup execution history' })).toBeVisible();
  });

  test('penalty settings page loads', async ({ page }) => {
    await page.goto('/settings/penalty');
    await expect(page.getByRole('heading', { name: 'Penalty posting settings' })).toBeVisible();
  });
});