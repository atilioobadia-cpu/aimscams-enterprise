import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('Local preference coverage', () => {
  test('appearance settings persist and reset in localStorage', async ({ page }) => {
    const key = 'aimscams-enterprise:appearance';
    await mockSignedIn(page);

    // Open the appearance tab from General settings.
    await page.goto('/settings/account');
    await page.getByRole('tab', { name: 'Appearance' }).click();
    await expect(page.getByRole('heading', { name: 'Appearance style', level: 2 })).toBeVisible();

    // Change every appearance control and save the local preference.
    await page.getByRole('radio', { name: 'Modern' }).check();
    await page.getByRole('checkbox', { name: /Dark mode/ }).check();
    await page.getByRole('button', { name: 'Blue', exact: true }).click();
    await page.locator('input[type="range"]').fill('7');
    await expect(page.getByText('5 · 7 / 20')).toBeVisible();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByText('Appearance saved for this browser.')).toBeVisible();

    // Verify the exact stored preference object.
    await expect.poll(() => page.evaluate((storageKey) => {
      const stored = window.localStorage.getItem(storageKey) ?? '{}';
      return JSON.parse(stored) as Record<string, unknown>;
    }, key)).toEqual({
      preset: 'Modern',
      darkMode: true,
      primaryColor: 'Blue',
      uiScale: 7,
    });

    // Reload and confirm the saved controls are restored.
    await page.reload();
    await page.getByRole('tab', { name: 'Appearance' }).click();
    await expect(page.getByRole('radio', { name: 'Modern' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Dark mode/ })).toBeChecked();
    await expect(page.getByRole('button', { name: 'Blue', exact: true })).toHaveClass(/button-primary/);
    await expect(page.locator('input[type="range"]')).toHaveValue('7');

    // Reset to defaults and save again.
    await page.getByRole('button', { name: 'Reset to defaults' }).click();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect.poll(() => page.evaluate((storageKey) => {
      const stored = window.localStorage.getItem(storageKey) ?? '{}';
      return JSON.parse(stored) as Record<string, unknown>;
    }, key)).toEqual({
      preset: 'Wakandi',
      darkMode: false,
      primaryColor: 'Teal',
      uiScale: 2,
    });
  });

  test('inter-branch ledger preference saves, reloads and resets', async ({ page }) => {
    const key = 'aimscams-enterprise:inter-branch-ledger';
    await mockSignedIn(page);

    // Open the accounting settings page with the inter-branch tab active.
    await page.goto('/settings/accounting-settings');
    await expect(page.getByRole('tab', { name: 'Inter branch setting' })).toHaveAttribute('aria-selected', 'true');
    const ledger = page.getByRole('combobox', { name: 'Inter-branch ledger code' });
    await expect(ledger).toBeVisible();

    // Select the synthetic ledger from the searchable options.
    await ledger.click();
    const option = page.locator('li').filter({ hasText: 'GL-001 Synthetic ledger' });
    await expect(option).toBeVisible();
    await option.click();
    await expect(ledger).toHaveValue('GL-001 Synthetic ledger');

    // Save the preference and verify the stored ledger code.
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Inter-branch ledger saved for this browser.')).toBeVisible();
    await expect.poll(() => page.evaluate((storageKey) => window.localStorage.getItem(storageKey), key)).toBe('GL-001');

    // Reload to verify the selected ledger is restored.
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Inter-branch ledger code' })).toHaveValue('GL-001 Synthetic ledger');

    // Reset removes the preference from localStorage and clears the combobox.
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect.poll(() => page.evaluate((storageKey) => window.localStorage.getItem(storageKey), key)).toBeNull();
    await expect(page.getByRole('combobox', { name: 'Inter-branch ledger code' })).toHaveValue('');
  });
});
