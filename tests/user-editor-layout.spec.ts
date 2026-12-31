import { expect, test } from '@playwright/test';
import { chooseRowAction } from './helpers/row-actions';
import { mockSignedIn } from './helpers/session';

test('user list shows a styled retry state and recovers after a service error', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  let recovered = false;
  await page.route('**/api/settings/users', (route) =>
    recovered ? route.fulfill({ json: [] }) : route.fulfill({ status: 503 }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.goto('/settings/administrator');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Could not load users.');
  await expect(alert).toHaveCSS('display', 'flex');
  await expect(alert.getByRole('button', { name: 'Try again' })).toHaveCSS('background-color', 'rgb(8, 123, 181)');
  await expect(page.getByText('Manage staff access and user details.')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('user-error.png') });
  recovered = true;
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No staff users are configured for this institution.')).toBeVisible();
});

test('an expired session returns the user to sign in', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/settings/users', (route) => route.fulfill({ status: 401 }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.goto('/settings/administrator');
  await expect(page).toHaveURL(/\/access/);
});

test('user editor groups fields without overlap and uses blue focus borders', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: ['Admin'] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.goto('/settings/administrator');
  await page.getByRole('button', { name: 'New user' }).click();

  const editor = page.getByRole('dialog', { name: 'New user' });
  const name = editor.getByRole('textbox', { name: 'Name', exact: true });
  const surname = editor.getByRole('textbox', { name: 'Surname', exact: true });
  await expect(name).toBeVisible();
  await expect(editor.getByRole('combobox', { name: 'Country code' })).toBeVisible();
  await expect(editor).not.toContainText('â–¾');
  await name.focus();
  await expect(name).toHaveCSS('outline-color', 'rgb(7, 134, 199)');

  const nameBox = await name.boundingBox();
  const surnameBox = await surname.boundingBox();
  expect(nameBox).not.toBeNull();
  expect(surnameBox).not.toBeNull();
  if (!nameBox || !surnameBox) throw new Error('Form fields did not render.');
  expect(nameBox.x + nameBox.width <= surnameBox.x || nameBox.y + nameBox.height <= surnameBox.y).toBeTruthy();
  expect(await editor.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBeTruthy();
});

test('user register paginates ten rows and edit opens a dismissible dialog', async ({ page }) => {
  await mockSignedIn(page);
  const users = Array.from({ length: 12 }, (_, index) => ({
    id: `user-${index}`, email: `user${index}@example.invalid`, fullName: `User ${index}`,
    phoneNumber: null, isActive: true, roleNames: ['Staff'],
  }));
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: users }));
  await page.route('**/api/settings/users/user-0', (route) => route.fulfill({ json: {
    ...users[0], firstName: 'User', surname: 'Zero', branchIds: [],
  } }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: ['Staff'] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.goto('/settings/administrator');
  await expect(page.getByRole('row')).toHaveCount(11);
  await expect(page.getByText('1-10 of 12 users')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('row')).toHaveCount(3);
  await page.getByRole('button', { name: 'Previous page' }).click();
  await chooseRowAction(page, 'Actions for user user0@example.invalid', 'Edit user user0@example.invalid');
  const dialog = page.getByRole('dialog', { name: 'Edit user' });
  await expect(dialog).toBeVisible();
  // Confirm the modal's focus and Escape setup has run before dismissing it.
  await expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('user dialog stays centered when its header is dragged and remains dismissible', async ({ page }, testInfo) => {
  await mockSignedIn(page);
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.goto('/settings/administrator');
  await page.getByRole('button', { name: 'New user' }).click();
  const dialog = page.getByRole('dialog', { name: 'New user' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  // A late webfont swap changes the dialog's height and therefore its centred
  // position; wait for fonts before treating a box change as dialog movement.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await dialog.evaluate((element) => Promise.all(
    element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)),
  ));
  const initial = await dialog.boundingBox();
  expect(initial).not.toBeNull();
  if (!initial) throw new Error('Dialog did not render.');
  await expect(dialog.getByRole('button', { name: /move dialog|center dialog/i })).toHaveCount(0);
  await expect(dialog).not.toContainText('Drag to move');
  const handle = dialog.locator('.ui-modal-header');
  const box = await handle.boundingBox();
  if (!box) throw new Error('Drag handle did not render.');
  await page.mouse.move(box.x + 40, box.y + 15);
  await page.mouse.down();
  await page.mouse.move(box.x + 1000, box.y + 15, { steps: 5 });
  await page.mouse.up();
  const dragged = await dialog.boundingBox();
  if (!dragged) throw new Error('Dialog did not render.');
  expect(dragged.x).toBeCloseTo(initial.x, 0);
  expect(dragged.y).toBeCloseTo(initial.y, 0);
  expect(dragged.x + dragged.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await page.screenshot({ path: testInfo.outputPath('fixed-user-dialog.png') });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'New user' })).toBeFocused();
});
