import { expect, test } from '@playwright/test';
import { chooseRowAction } from './helpers/row-actions';
import { mockSignedIn } from './helpers/session';

const ROLES = [
  {
    id: 'role-1', name: 'Admin', displayName: 'Admin', description: null,
    permissions: ['settings.user.view', 'settings.user.edit'],
  },
  {
    id: 'role-2', name: 'Staff', displayName: 'Staff', description: null,
    permissions: ['clients.view'],
  },
];

test('roles page lists each role with its permission count without a runtime error', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await mockSignedIn(page);
  await page.route('**/api/settings/roles/details', (route) => route.fulfill({ json: ROLES }));

  await page.goto('/settings/role');

  await expect(page.getByRole('heading', { name: 'Roles', level: 1 })).toBeVisible();
  await expect(page.getByRole('row', { name: /Admin/ })).toContainText('2 grants');
  await expect(page.getByRole('row', { name: /Admin/ })).toContainText('Active');
  await expect(page.getByText('1–10 of 18 roles')).toBeVisible();
  await expect(page.getByText('Add standard roles to activate')).toHaveCount(9);

  await page.getByRole('searchbox', { name: 'Search roles' }).fill('Staff');
  await expect(page.getByRole('row', { name: /Staff/ })).toContainText('1 grants');
  await expect(page.getByRole('row', { name: /Staff/ })).toContainText('Active');
  expect(pageErrors).toEqual([]);
});

test('editing a role submits the selected permissions', async ({ page }) => {
  let saved: { permissions?: string[] } | null = null;
  await mockSignedIn(page);
  await page.route('**/api/settings/roles/details', (route) => route.fulfill({ json: ROLES }));
  await page.route('**/api/settings/roles/role-1', (route) => {
    if (route.request().method() === 'PUT') {
      saved = JSON.parse(route.request().postData() ?? '{}');
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: ROLES[0] });
  });

  await page.goto('/settings/role');
  await chooseRowAction(page, 'Actions for role Admin', 'Edit role Admin');
  await expect(page.getByRole('heading', { name: 'Edit role' })).toBeVisible();
  await page.getByRole('button', { name: 'Permissions' }).click();
  await page.getByLabel('Client: Read').check();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.locator('dialog.notify-dialog').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();

  await expect.poll(() => saved).not.toBeNull();
  expect(saved?.permissions).toContain('clients.view');
  expect(saved?.permissions).toContain('settings.user.view');
});

test('shared role dialog remains fixed and supports keyboard dismissal', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  await page.route('**/api/settings/roles/details', (route) => route.fulfill({ json: ROLES }));
  await page.route('**/api/settings/roles/role-1', (route) => route.fulfill({ json: ROLES[0] }));
  await page.goto('/settings/role');
  await chooseRowAction(page, 'Actions for role Admin', 'Edit role Admin');
  const dialog = page.getByRole('dialog', { name: 'Edit role' });
  await expect(dialog).toBeVisible();
  // Confirm the modal's focus setup has run before measuring its resting box.
  await expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  // A late webfont swap changes the dialog's height and therefore its centred
  // position; wait for fonts before treating a box change as dialog movement.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // Wait for the brief open animation so its transform is not mistaken for movement.
  await dialog.evaluate((element) => Promise.all(
    element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)),
  ));
  const initial = await dialog.boundingBox();
  const header = await dialog.locator('.ui-modal-header').boundingBox();
  if (!initial || !header) throw new Error('Dialog did not render.');
  await expect(dialog.getByRole('button', { name: /move dialog|center/i })).toHaveCount(0);
  await expect(dialog).not.toContainText('Drag the dialog header');
  await page.mouse.move(header.x + 20, header.y + 15);
  await page.mouse.down();
  await page.mouse.move(header.x + 120, header.y + 35, { steps: 5 });
  await page.mouse.up();
  const after = await dialog.boundingBox();
  if (!after) throw new Error('Dialog did not render.');
  expect(Math.abs(after.x - initial.x)).toBeLessThan(2);
  expect(Math.abs(after.y - initial.y)).toBeLessThan(2);
  expect(after.x + after.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await page.screenshot({ path: testInfo.outputPath('fixed-role-dialog.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('the roles page is gated by the role view permission', async ({ page }) => {
  await mockSignedIn(page, { permissions: ['dashboard.members.view'] });
  await page.goto('/settings/role');
  await expect(page.getByText('Access denied')).toBeVisible();
});

test('the user editor submits assigned roles when saving', async ({ page }) => {
  let saved: { roleNames?: string[] } | null = null;
  await mockSignedIn(page);
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: ['Admin', 'Staff'] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/users/invite', (route) => {
    saved = JSON.parse(route.request().postData() ?? '{}');
    return route.fulfill({ json: { userId: 'new-user', invitationId: 'invitation' } });
  });

  await page.goto('/settings/administrator');
  await page.getByRole('button', { name: 'New user' }).click();
  const editor = page.getByRole('dialog', { name: 'New user' });
  await editor.getByRole('textbox', { name: 'Name', exact: true }).fill('New');
  await editor.getByRole('textbox', { name: 'Surname' }).fill('User');
  await editor.getByRole('textbox', { name: 'Email Address', exact: true }).fill('new@example.invalid');
  await editor.getByRole('textbox', { name: 'Phone Number' }).fill('123456789');
  await editor.getByLabel('Admin', { exact: true }).check();
  await editor.getByRole('button', { name: 'Save' }).click();
  await page.locator('dialog.notify-dialog').waitFor({ state: 'visible' });
  await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
  await page.waitForTimeout(2000);

  await expect.poll(() => saved).not.toBeNull();
  expect(saved?.roleNames).toEqual(['Admin']);
});
test('branch access multi-select supports search, select all, clear all, and submits the selected scope', async ({ page }) => {
  let saved: { branchIds?: string[] } | null = null;
  await mockSignedIn(page);
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: ['Admin'] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [
    { id: 'branch-1', name: 'Main Branch' }, { id: 'branch-2', name: 'North Branch' },
  ] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/users/invite', (route) => {
    saved = JSON.parse(route.request().postData() ?? '{}');
    return route.fulfill({ json: { userId: 'new-user', invitationId: 'invitation' } });
  });

  await page.goto('/settings/administrator');
  await page.getByRole('button', { name: 'New user' }).click();
  const editor = page.getByRole('dialog', { name: 'New user' });
  await editor.getByRole('textbox', { name: 'Name', exact: true }).fill('Branch');
  await editor.getByRole('textbox', { name: 'Surname' }).fill('User');
  await editor.getByRole('textbox', { name: 'Email Address', exact: true }).fill('branches@example.invalid');
  await editor.getByRole('textbox', { name: 'Phone Number' }).fill('123456789');
  await editor.getByLabel('Admin', { exact: true }).check();

  const countryCode = editor.getByRole('combobox', { name: 'Country code' });
  await countryCode.fill('Tanzania');
  await expect(page.getByRole('option', { name: '+255 (Tanzania)' })).toBeVisible();
  await countryCode.press('Enter');
  await expect(countryCode).toHaveValue('+255 (Tanzania)');

  const branchAccess = editor.getByRole('button', { name: /^Branch access:/ });
  await branchAccess.click();
  const branchSearch = page.getByRole('searchbox', { name: 'Branch access search' });
  await expect(branchSearch).toBeFocused();
  await branchSearch.fill('North');
  await expect(page.getByRole('option', { name: 'North Branch' })).toBeVisible();
  await page.getByRole('button', { name: 'Select All' }).click();
  await expect(branchAccess).toContainText('1 selected');
  await branchSearch.fill('');
  await page.getByRole('button', { name: 'Select All' }).click();
  await expect(branchAccess).toContainText('All values');
  await page.getByRole('button', { name: 'Clear All' }).click();
  await expect(branchAccess).toContainText('Select branches');
  await branchSearch.press('Enter');
  await branchSearch.press('ArrowDown');
  await branchSearch.press('Enter');
  await expect(branchAccess).toContainText('All values');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.locator('dialog.notify-dialog').waitFor({ state: 'visible' });
  await page.evaluate(() => { const button = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; button?.click(); });
  await expect.poll(() => saved).not.toBeNull();
  expect(saved?.branchIds).toEqual(['branch-1', 'branch-2']);
});
