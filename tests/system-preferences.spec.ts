import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('Local preference coverage', () => {
  test('appearance section presents the shared AIMSCAMS palette', async ({ page }) => {
    await mockSignedIn(page);

    await page.goto('/settings/account');
    await page.getByRole('tab', { name: 'Appearance' }).click();

    const appearance = page.getByRole('region', { name: 'Current appearance' });
    await expect(appearance.getByRole('heading', { name: 'Current appearance', level: 2 })).toBeVisible();
    await expect(appearance).toContainText('Appearance changes are managed centrally.');
    await expect(appearance.getByText('Primary blue')).toBeVisible();
    await expect(appearance.getByText('Charcoal surfaces')).toBeVisible();
    await expect(appearance.getByText('High contrast text')).toBeVisible();
    await expect(appearance.locator('.settings-palette-primary')).toHaveCSS('background-color', 'rgb(8, 123, 181)');
    await expect(appearance.locator('.settings-palette-surface')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(appearance.locator('.settings-palette-text')).toHaveCSS('background-color', 'rgb(32, 42, 53)');

    // Appearance is centrally managed; the former local controls are gone.
    await expect(page.locator('input[type="range"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save settings' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Reset to defaults' })).toHaveCount(0);
  });

  test('inter-branch ledger preference saves, reloads and resets', async ({ page }) => {
    let settings: Record<string, unknown> = {
      decimalPlaces: 2,
      countryId: 1,
      taxPercentage: 0,
      taxAmount: 0,
      currencySymbol: 'TZS',
      currencyFormat: '#,##0.00',
      dateFormat: 'yyyy-MM-dd',
      timezone: 'Africa/Dar_es_Salaam',
      interBranchLedgerId: null,
    };
    const savedLedgerIds: (string | null)[] = [];

    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/accounting/settings', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: settings });
      return route.fulfill({ status: 405, json: { error: 'Unexpected method' } });
    });
    await page.route((url) => url.pathname === '/api/accounting/settings/inter-branch-ledger', async (route) => {
      const body = route.request().postDataJSON() as { ledgerId: string | null };
      savedLedgerIds.push(body.ledgerId);
      settings = { ...settings, interBranchLedgerId: body.ledgerId };
      return route.fulfill({ json: settings });
    });

    await page.goto('/settings/accounting-settings');
    await expect(page.getByRole('tab', { name: 'Inter branch setting' })).toHaveAttribute('aria-selected', 'true');
    const ledger = page.getByRole('combobox', { name: 'Inter-branch ledger code' });
    await expect(ledger).toBeVisible();

    await ledger.click();
    const option = page.locator('li').filter({ hasText: 'GL-001 Synthetic ledger' });
    await expect(option).toBeVisible();
    await option.click();
    await expect(ledger).toHaveValue('GL-001 Synthetic ledger');

    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Inter-branch ledger saved.')).toBeVisible();
    await expect.poll(() => savedLedgerIds).toEqual(['ledger-1']);

    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Inter-branch ledger code' })).toHaveValue('GL-001 Synthetic ledger');

    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Inter-branch ledger saved.')).toBeVisible();
    await expect.poll(() => savedLedgerIds).toEqual(['ledger-1', null]);
    await expect(page.getByRole('combobox', { name: 'Inter-branch ledger code' })).toHaveValue('');
  });

  test('missing accounting settings lead to an explicit setup form without guessed defaults', async ({ page }) => {
    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/accounting/settings', (route) => route.fulfill({ status: 404, json: { error: 'Not configured' } }));

    await page.goto('/settings/accounting-settings');
    await expect(page.getByText('Accounting settings are not saved for this institution. Configure the general settings with approved values to enable ledger selection.')).toBeVisible();
    await page.getByRole('button', { name: 'Configure general settings' }).click();
    await expect(page.getByRole('tab', { name: 'General settings' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('No accounting settings are saved for this institution. Enter values from the approved configuration to create the record.')).toBeVisible();

    await page.getByRole('button', { name: 'Configure settings', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Configure general accounting settings' })).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue('');
    await expect(page.getByLabel('Currency symbol')).toHaveValue('');
    await expect(page.getByLabel('Decimal places')).toHaveValue('');
    await expect(page.getByLabel('Tax percentage')).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  });
});
