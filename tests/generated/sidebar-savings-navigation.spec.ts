// spec: Enterprise UI end-to-end coverage
// seed: tests/helpers/generator-seed.ts

import { expect, test } from '@playwright/test';
import { seedSignedInDashboard } from '../helpers/generator-seed';

test.describe('Sidebar navigation', () => {
  test('Navigate to Savings through the sidebar', async ({ page }) => {
    await seedSignedInDashboard(page);
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

    // On the 320px viewport the sidebar starts collapsed, so expand it first.
    const expandNavigation = page.getByRole('button', { name: 'Expand navigation' });
    if (await expandNavigation.count()) await expandNavigation.click();

    // Open the Accounts navigation group to reach the Savings page
    await page.getByRole('button', { name: 'Accounts' }).click();

    // Navigate to the Savings page through the sidebar
    await page.getByRole('link', { name: 'Savings' }).click();

    // Verify the Savings page heading is visible after sidebar navigation
    await expect(page).toHaveURL(/\/account\/saving$/);
    await expect(page.getByRole('heading', { name: 'Savings', level: 1 })).toBeVisible();

    // At narrow widths the expanded navigation overlays the page content.
    if ((page.viewportSize()?.width ?? 0) <= 600) {
      await page.getByRole('button', { name: 'Collapse navigation' }).click();
    }

    // Open the new savings account dialog to verify CRUD interaction
    await page.getByRole('button', { name: 'New savings account' }).click();
    const dialog = page.getByRole('dialog', { name: 'New savings account' });
    await expect(dialog).toBeVisible();
    const accountNumber = dialog.getByRole('textbox', { name: 'Account number' });
    await expect(accountNumber).toBeVisible();
    await expect(accountNumber).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Save account' })).toBeVisible();
  });
});
