import { expect, test } from '@playwright/test';
import {
  localSourceLabel,
  readOnlySourceLabel,
  workspaceExpectations,
} from './helpers/expectations';
import { chooseRowAction } from './helpers/row-actions';
import { mockSignedIn } from './helpers/session';

test.describe('System workspace coverage', () => {
  test('synthetic workspaces label their data source and expose the right controls', async ({ page }) => {
    test.setTimeout(120_000);
    expect(workspaceExpectations).toHaveLength(26);
    await mockSignedIn(page);

    for (const workspace of workspaceExpectations) {
      // Open each workspace and verify its page title and synthetic data label.
      await page.goto(workspace.path);
      await expect(page.getByRole('heading', { name: workspace.title, level: 1, exact: true })).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('.ui-data-source')).toHaveText(
        workspace.source === 'local' ? localSourceLabel : readOnlySourceLabel,
      );

      // Every workspace renders its seeded records in a labelled section.
      const records = page.locator(`section[aria-label="${workspace.title} records"]`);
      await expect(records).toBeVisible();
      await expect(records.locator('tbody tr').first()).toBeVisible();

      // Every grid exposes row actions through a three-dot trigger. Read-only
      // grids only offer View when that menu is opened.
      const trigger = records.locator('button[aria-label^="Actions for "]').first();
      await expect(trigger).toBeVisible();
      await trigger.click();
      const menu = page.getByRole('menu', { name: await trigger.getAttribute('aria-label') ?? '' });
      await expect(menu.getByRole('menuitem', { name: /^View / })).toBeVisible();

      if (workspace.source === 'readOnly' || !workspace.newLabel) {
        await expect(page.locator('.ui-page-actions button')).toHaveCount(0);
        await expect(menu.getByRole('menuitem', { name: /^Edit / })).toHaveCount(0);
        await expect(menu.getByRole('menuitem', { name: /^Delete / })).toHaveCount(0);
      } else {
        // Editable local workspaces expose their specific create action and row actions.
        await expect(page.getByRole('button', { name: workspace.newLabel, exact: true })).toBeVisible();
        await expect(menu.getByRole('menuitem', { name: /^Edit / })).toBeVisible();
        await expect(menu.getByRole('menuitem', { name: /^Delete / })).toBeVisible();
      }
      await page.keyboard.press('Escape');
    }
  });

  test('read-only transaction grids expose source-aligned headers', async ({ page }) => {
    await mockSignedIn(page);
    const cases = [
      {
        path: '/transaction/teller-transaction',
        title: 'Teller transactions',
        headers: [
          'Transaction Id', 'Transaction Date', 'Transaction Type', 'Product Name',
          'Client Name', 'Account Name', 'Account Number', 'Ledger',
          'Debit (TSh minor units)', 'Credit (TSh minor units)', 'Balance (TSh minor units)', 'Status',
        ],
      },
      {
        path: '/transaction/all-transaction',
        title: 'All transactions',
        headers: [
          'Date', 'Session Date', 'Member Name', 'Transaction Number', 'Account Number',
          'Type', 'Amount (TSh minor units)', 'Transaction Status', 'Transaction Reference ID',
          'Product Name', 'Source', 'Comment', 'User',
        ],
      },
      {
        path: '/transaction/online-transaction',
        title: 'Online transactions',
        headers: [
          'Creation Date', 'Client Name', 'Account Number', 'TransactionReferenceID',
          'External Id', 'Payment Provider', 'Transaction Type', 'Status', 'Reconciled',
          'Amount (TSh minor units)',
        ],
      },
      {
        path: '/accounting/chart-of-accounts',
        title: 'Chart of accounts',
        headers: [
          'Account Name', 'Code', 'Type', 'O/P Balance (TSh minor units)',
          'C/L Balance (TSh minor units)', 'Category', 'Status',
        ],
      },
      {
        path: '/accounting/entries',
        title: 'Entries',
        headers: [
          'Date', 'Entry ID', 'Details', 'Entry Type', 'Status', 'Ledger Code',
          'Ledger Name', 'Debit (TSh minor units)', 'Credit (TSh minor units)',
        ],
      },
    ];

    for (const item of cases) {
      await page.goto(item.path);
      await expect(page.getByRole('heading', { name: item.title, level: 1, exact: true })).toBeVisible({ timeout: 20_000 });
      for (const header of item.headers) {
        await expect(page.getByRole('columnheader', { name: header, exact: true })).toHaveCount(1);
      }
    }
  });

  test('chart of accounts paginates its eleven seeded records', async ({ page }) => {
    await mockSignedIn(page);

    // Open the chart of accounts and inspect the first page of seeded rows.
    await page.goto('/accounting/chart-of-accounts');
    const records = page.locator('section[aria-label="Chart of accounts records"]');
    const rows = records.locator('tbody tr');
    await expect(rows).toHaveCount(10);
    await expect(rows.first()).toContainText('GL-001');
    await expect(page.getByText('1–10 of 11')).toBeVisible();

    // Move to the second page and verify the remaining record and disabled Next.
    const pages = page.getByRole('navigation', { name: 'Chart of accounts pages' });
    await pages.getByRole('button', { name: 'Next' }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('GL-011');
    await expect(page.getByText('11–11 of 11')).toBeVisible();
    await expect(pages.getByRole('button', { name: 'Previous' })).toBeEnabled();
    await expect(pages.getByRole('button', { name: 'Next' })).toBeDisabled();

    // Filtering resets pagination to the single matching record.
    await page.getByRole('searchbox', { name: 'Search Chart of accounts' }).fill('GL-011');
    await expect(rows).toHaveCount(1);
    await expect(page.getByText('1–1 of 1')).toBeVisible();
  });

  test('local workspace records support create, view, edit, delete and persistence', async ({ page }) => {
    await mockSignedIn(page);
    const records = page.locator('section[aria-label="Chart of accounts records"]');
    const storageKey = 'aimscams-enterprise:chartOfAccounts';

    // Create a local ledger through the workspace dialog.
    await page.goto('/accounting/chart-of-accounts');
    await page.getByRole('button', { name: 'New ledger', exact: true }).click();
    const createDialog = page.getByRole('dialog', { name: 'New ledger' });
    await expect(createDialog).toBeVisible();
    await createDialog.getByLabel('Ledger code *').fill('GL-900');
    await createDialog.getByLabel('Ledger name *').fill('Synthetic new ledger');
    await createDialog.getByLabel('Category *').selectOption('Asset');
    await createDialog.getByLabel('Type').selectOption('Control');
    await createDialog.getByLabel('Status').selectOption('Active');
    await createDialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Record created.')).toBeVisible();
    await expect(records.locator('tbody tr').first()).toContainText('GL-900');

    // The created record is written to the named localStorage key.
    await expect.poll(() => page.evaluate((key) => {
      const stored = window.localStorage.getItem(key) ?? '[]';
      return JSON.parse(stored) as { code: string }[];
    }, storageKey)).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'GL-900' })]));

    // Reload to prove the local record survives a fresh mount.
    await page.reload();
    await expect(records.locator('tbody tr').first()).toContainText('Synthetic new ledger');

    // Inspect the record through the View dialog.
    await chooseRowAction(page, 'Actions for Chart of accounts Synthetic new ledger', 'View Chart of accounts Synthetic new ledger');
    const detailsDialog = page.getByRole('dialog', { name: 'Chart of accounts details' });
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog.getByText('GL-900')).toBeVisible();
    await detailsDialog.getByRole('button', { name: 'Close', exact: true }).click();

    // Edit the local record and confirm the updated name persists.
    await chooseRowAction(page, 'Actions for Chart of accounts Synthetic new ledger', 'Edit Chart of accounts Synthetic new ledger');
    const editDialog = page.getByRole('dialog', { name: 'Edit Chart of accounts' });
    await expect(editDialog).toBeVisible();
    await editDialog.getByLabel('Ledger name *').fill('Synthetic edited ledger');
    await editDialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Record updated.')).toBeVisible();
    await expect(records.locator('tbody tr').first()).toContainText('Synthetic edited ledger');

    // Delete the edited record and verify it is removed from the grid and storage.
    await chooseRowAction(page, 'Actions for Chart of accounts Synthetic edited ledger', 'Delete Chart of accounts Synthetic edited ledger');
    const deleteDialog = page.getByRole('dialog', { name: 'Delete record' });
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog).toContainText('Synthetic edited ledger');
    await deleteDialog.getByRole('button', { name: 'Delete record', exact: true }).click();
    await expect(page.getByText('Record deleted.')).toBeVisible();
    await expect(records.locator('tbody tr')).toHaveCount(10);
    await expect.poll(() => page.evaluate((key) => {
      const stored = window.localStorage.getItem(key) ?? '[]';
      return JSON.parse(stored) as { code: string }[];
    }, storageKey)).not.toEqual(expect.arrayContaining([expect.objectContaining({ code: 'GL-900' })]));
  });
});
