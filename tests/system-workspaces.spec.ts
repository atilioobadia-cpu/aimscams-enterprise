import { expect, test, type Page } from '@playwright/test';
import { workspaceExpectations } from './helpers/expectations';
import { choosePopupOption, popupTrigger } from './helpers/popup-select';
import { chooseRowAction } from './helpers/row-actions';
import { mockSignedIn } from './helpers/session';

type CoaGroup = {
  id: string;
  name: string;
  code: string;
  groupType: string;
  parentGroupId: string | null;
  sortOrder: number;
};

type CoaLedger = {
  id: string;
  name: string;
  code: string;
  groupId: string;
  description: string | null;
  isActive: boolean;
  openingBalanceMinorUnits?: number | null;
  openingBalanceDc?: string;
};

const assetGroup: CoaGroup = {
  id: 'group-assets',
  name: 'Assets',
  code: '1000',
  groupType: 'Asset',
  parentGroupId: null,
  sortOrder: 1,
};

const cashLedger: CoaLedger = {
  id: 'ledger-cash',
  name: 'Synthetic ledger',
  code: 'GL-001',
  groupId: 'group-assets',
  description: null,
  isActive: true,
  openingBalanceMinorUnits: 100000,
  openingBalanceDc: 'Debit',
};

async function mockChartGet(page: Page, groups: CoaGroup[], ledgers: CoaLedger[]) {
  await page.route((url) => url.pathname === '/api/accounting/groups', (route) =>
    route.fulfill({ json: groups }));
  await page.route((url) => url.pathname === '/api/accounting/ledgers', (route) =>
    route.fulfill({ json: ledgers }));
}

test.describe('System workspace coverage', () => {
  test('system pages render their current surfaces without stale source labels', async ({ page }) => {
    test.setTimeout(120_000);
    expect(workspaceExpectations).toHaveLength(26);
    await mockSignedIn(page);

    for (const workspace of workspaceExpectations) {
      await page.goto(workspace.path);
      await expect(page.getByRole('heading', { name: workspace.title, level: 1, exact: true })).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('.ui-data-source')).toHaveCount(0);
      await expect(page.locator('main section, main [role="region"]').first()).toBeVisible();

      if (workspace.path === '/transaction/teller-transaction') {
        await expect(page.getByRole('tab', { name: 'New Transaction' })).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('button', { name: 'Client Transaction' })).toBeVisible();
      }
      if (workspace.path === '/accounting/chart-of-accounts') {
        await expect(page.getByRole('button', { name: 'Add group' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Add ledger' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Manage categories' })).toBeDisabled();
        await expect(page.getByRole('button', { name: 'Manage categories' })).toHaveAttribute('title', 'Category management is unavailable.');
      }
    }
  });

  test('transaction and accounting registers expose current column labels', async ({ page }) => {
    await mockSignedIn(page);

    const tableCases = [
      {
        path: '/transaction/all-transaction',
        title: 'All transactions',
        headers: [
          'Date', 'Session Date', 'Member Name', 'Transaction Number', 'Account Number',
          'Type', 'Amount (TZS minor units)', 'Transaction Status', 'Transaction Reference ID',
          'Product Name', 'Source', 'Comment', 'User',
        ],
      },
      {
        path: '/transaction/online-transaction',
        title: 'Online transactions',
        headers: [
          'Creation Date', 'Client Name', 'Account Number', 'Transaction Reference ID',
          'External Id', 'Payment Provider', 'Transaction Type', 'Status', 'Reconciled',
          'Amount (TZS)',
        ],
      },
      {
        path: '/accounting/entries',
        title: 'Entries',
        headers: [
          'Date', 'Entry ID', 'Details', 'Entry Type', 'Status', 'Ledger Code',
          'Ledger Name', 'Debit (TZS)', 'Credit (TZS)',
        ],
      },
    ];

    for (const item of tableCases) {
      await page.goto(item.path);
      await expect(page.getByRole('heading', { name: item.title, level: 1, exact: true })).toBeVisible({ timeout: 20_000 });
      for (const header of item.headers) {
        await expect(page.getByRole('columnheader', { name: header, exact: true })).toHaveCount(1);
      }
    }

    await page.goto('/transaction/teller-transaction');
    await expect(page.getByRole('heading', { name: 'Teller transactions', level: 1 })).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Teller workspace' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'New Transaction' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'History' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Requests' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Choose Category', level: 3 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Client Transaction' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'General Ledger' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Till Administration' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bulk Transaction' })).toBeVisible();

    await page.goto('/accounting/chart-of-accounts');
    await expect(page.locator('.coa-table-header span')).toHaveText([
      'Account Name', 'Code', 'Type', 'O/P Balance (TZS)', 'C/L Balance (TZS)', 'Actions',
    ]);
  });

  test('chart of accounts renders the API-backed hierarchy and ledger statements', async ({ page }) => {
    await mockSignedIn(page);
    await mockChartGet(page, [assetGroup], [cashLedger]);

    await page.goto('/accounting/chart-of-accounts');
    const chart = page.getByRole('region', { name: 'Chart of accounts' });
    await expect(chart).toBeVisible();
    await expect(popupTrigger(page, 'Accounting period')).toContainText('01-Jan-2026 to 31-Dec-2026');
    await expect(chart.getByText('Assets', { exact: true })).toBeVisible();
    await expect(chart.getByRole('button', { name: 'Expand Assets' })).toBeVisible();

    await chart.getByRole('button', { name: 'Expand Assets' }).click();
    await expect(chart.getByRole('button', { name: 'Open statement for Synthetic ledger' })).toBeVisible();
    await expect(chart.getByText('GL-001')).toBeVisible();
    await expect(chart.getByText('Ledger', { exact: true })).toBeVisible();
    await expect(chart.getByText('TZS 1,000.00 Dr')).toBeVisible();

    await chart.getByRole('button', { name: 'Open statement for Synthetic ledger' }).click();
    const statement = page.getByRole('region', { name: 'Ledger statement' });
    await expect(statement.getByRole('heading', { name: 'Ledger Statement' })).toBeVisible();
    await expect(statement).toContainText('Ledger Statement for [GL-001] Synthetic ledger');
    await expect(statement.getByText('Statement unavailable.')).toBeVisible();
    await statement.getByRole('button', { name: 'Back to chart' }).click();
    await expect(chart).toBeVisible();
  });

  test('chart dialogs create and edit API-backed groups and ledgers', async ({ page }) => {
    let groups: CoaGroup[] = [assetGroup];
    let ledgers: CoaLedger[] = [cashLedger];
    const groupPosts: Record<string, unknown>[] = [];
    const ledgerPosts: Record<string, unknown>[] = [];
    const ledgerPuts: { id: string; body: Record<string, unknown> }[] = [];

    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/accounting/groups', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: groups });
      const body = route.request().postDataJSON() as Record<string, unknown>;
      groupPosts.push(body);
      groups = [...groups, { ...assetGroup, id: 'group-liabilities', name: String(body.name), code: String(body.code), groupType: String(body.groupType), parentGroupId: null, sortOrder: Number(body.sortOrder) }];
      return route.fulfill({ status: 201, json: groups[groups.length - 1] });
    });
    await page.route((url) => url.pathname === '/api/accounting/ledgers', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: ledgers });
      const body = route.request().postDataJSON() as Record<string, unknown>;
      ledgerPosts.push(body);
      ledgers = [...ledgers, {
        ...cashLedger,
        id: 'ledger-900',
        name: String(body.name),
        code: String(body.code),
        groupId: String(body.groupId),
        openingBalanceMinorUnits: body.openingBalanceMinorUnits as number | null,
        openingBalanceDc: body.openingBalanceDc as string,
      }];
      return route.fulfill({ status: 201, json: ledgers[ledgers.length - 1] });
    });
    await page.route((url) => /^\/api\/accounting\/ledgers\/[^/]+$/.test(url.pathname), async (route) => {
      const id = new URL(route.request().url()).pathname.split('/').pop() ?? '';
      const body = route.request().postDataJSON() as Record<string, unknown>;
      ledgerPuts.push({ id, body });
      ledgers = ledgers.map((item) => item.id === id ? { ...item, ...body } as CoaLedger : item);
      return route.fulfill({ json: ledgers.find((item) => item.id === id) });
    });

    await page.goto('/accounting/chart-of-accounts');
    await page.getByRole('button', { name: 'Add group' }).click();
    const groupDialog = page.getByRole('dialog', { name: 'Add group' });
    await expect(groupDialog).toBeVisible();
    await groupDialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic liabilities');
    await groupDialog.getByRole('textbox', { name: 'Code', exact: true }).fill('2000');
    await choosePopupOption(page, 'Group type', 'Liability');
    await groupDialog.getByRole('button', { name: 'Create group' }).click();
    await expect(groupDialog).not.toBeVisible();
    await expect.poll(() => groupPosts.length).toBe(1);
    expect(groupPosts[0]).toMatchObject({ name: 'Synthetic liabilities', code: '2000', groupType: 'Liability', parentGroupId: null, sortOrder: 0 });
    await page.getByRole('button', { name: 'Expand Liabilities and Owners Equity' }).click();
    await expect(page.getByText('Synthetic liabilities', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add ledger' }).click();
    const ledgerDialog = page.getByRole('dialog', { name: 'Add ledger' });
    await expect(ledgerDialog).toBeVisible();
    await ledgerDialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic new ledger');
    await ledgerDialog.getByRole('textbox', { name: 'Code', exact: true }).fill('GL-900');
    const parent = ledgerDialog.getByRole('combobox', { name: 'Parent group' });
    await parent.click();
    const parentOption = page.getByRole('option', { name: '2000 · Synthetic liabilities', exact: true });
    await expect(parentOption).toBeVisible();
    await parentOption.click();
    await expect(parent).toHaveValue('2000 · Synthetic liabilities');
    await choosePopupOption(page, 'Opening Balance DC', 'Credit');
    await ledgerDialog.getByRole('button', { name: 'Create ledger' }).click();
    await expect(ledgerDialog).not.toBeVisible();
    await expect.poll(() => ledgerPosts.length).toBe(1);
    expect(ledgerPosts[0]).toMatchObject({ name: 'Synthetic new ledger', code: 'GL-900', groupId: 'group-liabilities', openingBalanceMinorUnits: null, openingBalanceDc: 'Credit' });

    await page.getByRole('button', { name: 'Expand Liabilities and Owners Equity' }).click();
    await page.getByRole('button', { name: 'Expand Synthetic liabilities' }).click();
    await expect(page.getByRole('button', { name: 'Open statement for Synthetic new ledger' })).toBeVisible();

    await chooseRowAction(page, 'Actions for Synthetic new ledger', 'Edit ledger Synthetic new ledger');
    const editDialog = page.getByRole('dialog', { name: 'Edit ledger' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Synthetic new ledger');
    await editDialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic edited ledger');
    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog).not.toBeVisible();
    await expect.poll(() => ledgerPuts.length).toBe(1);
    expect(ledgerPuts[0].id).toBe('ledger-900');
    expect(ledgerPuts[0].body).toMatchObject({ name: 'Synthetic edited ledger', code: 'GL-900', groupId: 'group-liabilities', openingBalanceMinorUnits: null, openingBalanceDc: 'Credit' });
    await page.getByRole('button', { name: 'Expand Liabilities and Owners Equity' }).click();
    await page.getByRole('button', { name: 'Expand Synthetic liabilities' }).click();
    await expect(page.getByRole('button', { name: 'Open statement for Synthetic edited ledger' })).toBeVisible();
  });
});
