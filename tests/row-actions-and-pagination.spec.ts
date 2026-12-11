import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choosePopupOption, choosePopupOptionWithKeyboard, openPopupSelect, popupTrigger } from './helpers/popup-select';
import { mockSignedIn } from './helpers/session';

type SavingsAccount = {
  id: string;
  accountNumber: string;
  accountName: string | null;
  clientId: string;
  productId: string;
  memberName: string;
  productName: string;
  type: string;
  status: string;
  createdAt: string;
};

function syntheticAccounts(count: number): SavingsAccount[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `savings-${index + 1}`,
    accountNumber: `SV-${String(index + 1).padStart(3, '0')}`,
    accountName: `Synthetic savings ${index + 1}`,
    clientId: `client-${index + 1}`,
    productId: 'savings-product-1',
    memberName: `Member ${index + 1}`,
    productName: 'Synthetic savings product',
    type: 'Savings',
    status: 'Active',
    createdAt: '2026-11-01T08:00:00Z',
  }));
}

async function mockSavings(page: import('@playwright/test').Page, accounts: SavingsAccount[]) {
  await mockSignedIn(page);
  await page.route((url) => url.pathname === '/api/access/savings-accounts', (route) =>
    route.fulfill({ json: route.request().method() === 'GET' ? accounts : {} }));
}

test('row action menus open with options, support the keyboard, and close safely', async ({ page }) => {
  await mockSavings(page, syntheticAccounts(2));
  await page.goto('/account/saving');

  const first = page.getByRole('button', { name: 'Actions for savings account SV-001' });
  await expect(first).toHaveAttribute('aria-haspopup', 'menu');
  await expect(first).toHaveAttribute('aria-expanded', 'false');

  await first.click();
  const menu = page.getByRole('menu', { name: 'Actions for savings account SV-001' });
  await expect(menu).toBeVisible();
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.getByRole('menuitem')).toHaveText(['View', 'Edit', 'Delete']);
  await expect(menu.getByRole('menuitem', { name: 'Delete savings account SV-001' })).toHaveClass(/row-actions-item--danger/);

  // Opening focuses the first item; arrow keys move through the options.
  await expect(menu.getByRole('menuitem', { name: 'View savings account SV-001' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Edit savings account SV-001' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(menu.getByRole('menuitem', { name: 'View savings account SV-001' })).toBeFocused();

  // Escape closes the menu and returns focus to its trigger.
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute('aria-expanded', 'false');

  // A pointer press outside the menu also closes it.
  await first.click();
  await expect(menu).toBeVisible();
  await page.getByRole('heading', { name: 'Savings', level: 1 }).click();
  await expect(menu).toHaveCount(0);

  // Each row opens its own menu; handlers remain bound to the correct record.
  await page.getByRole('button', { name: 'Actions for savings account SV-002' }).click();
  const secondMenu = page.getByRole('menu', { name: 'Actions for savings account SV-002' });
  await expect(secondMenu.getByRole('menuitem', { name: 'View savings account SV-002' })).toBeVisible();
  await expect(secondMenu.getByRole('menuitem', { name: 'View savings account SV-001' })).toHaveCount(0);
  await secondMenu.getByRole('menuitem', { name: 'View savings account SV-002' }).click();
  const details = page.getByRole('dialog', { name: 'Savings account details' });
  await expect(details).toContainText('SV-002');
  await expect(details).toContainText('Member 2');
  await expect(details).toContainText('Synthetic savings product');
});

test('an open row action menu has no serious or critical automated accessibility violations', async ({ page }) => {
  await mockSavings(page, syntheticAccounts(2));
  await page.goto('/account/saving');
  await page.getByRole('button', { name: 'Actions for savings account SV-001' }).click();
  await expect(page.getByRole('menu', { name: 'Actions for savings account SV-001' })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const serious = results.violations.filter((violation) =>
    violation.impact === 'serious' || violation.impact === 'critical'
  );
  expect(serious).toEqual([]);
});

test('paginated lists expose the required page sizes and update their rows and counts', async ({ page }) => {
  await mockSavings(page, syntheticAccounts(12));
  await page.goto('/account/saving');

  const records = page.locator('section[aria-label="Savings accounts"]');
  const pageSizeLabel = 'Rows per page for Savings accounts';
  const sizeTrigger = popupTrigger(page, pageSizeLabel);
  await expect(sizeTrigger).toBeVisible();
  const { menu } = await openPopupSelect(page, pageSizeLabel);
  await expect(menu.getByRole('option')).toHaveText(['10 per page', '20 per page', '50 per page', '100 per page', '500 per page']);
  await expect(menu.getByRole('option', { name: '10 per page', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(sizeTrigger).toHaveAttribute('aria-expanded', 'false');

  await expect(records.locator('tbody tr')).toHaveCount(10);
  await expect(page.getByText('1–10 of 12')).toBeVisible();

  await choosePopupOptionWithKeyboard(page, pageSizeLabel, '20 per page');
  await expect(records.locator('tbody tr')).toHaveCount(12);
  await expect(page.getByText('1–12 of 12')).toBeVisible();

  await choosePopupOption(page, pageSizeLabel, '50 per page');
  await expect(records.locator('tbody tr')).toHaveCount(12);
  await expect(sizeTrigger).toContainText('50 per page');

  await choosePopupOption(page, pageSizeLabel, '100 per page');
  await expect(sizeTrigger).toContainText('100 per page');

  await choosePopupOption(page, pageSizeLabel, '500 per page');
  await expect(sizeTrigger).toContainText('500 per page');

  await choosePopupOption(page, pageSizeLabel, '10 per page');
  await expect(records.locator('tbody tr')).toHaveCount(10);
  await expect(page.getByText('1–10 of 12')).toBeVisible();
});
