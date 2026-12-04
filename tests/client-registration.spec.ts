import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { isClientRecordUrl, mockSignedIn } from './helpers/session';
import { openPopupSelect } from './helpers/popup-select';

type PostHandler = (route: Route) => Promise<void> | void;

const registrationOptions = {
  branches: [
    { id: 'branch-1', name: 'Main Branch', isDefault: true },
    { id: 'branch-2', name: 'Arusha Branch', isDefault: false },
  ],
  membershipPolicies: [
    { id: 'policy-individual', name: 'Synthetic individual policy', memberType: 'Individual', status: 'Active' },
    { id: 'policy-group', name: 'Synthetic group policy', memberType: 'Group', status: 'Active' },
  ],
  groups: [
    { id: 'group-1', name: 'Synthetic group one' },
    { id: 'group-2', name: 'Synthetic group two' },
  ],
  clientManagers: [
    { id: 'manager-1', name: 'Synthetic Client Manager', email: 'manager@example.invalid' },
  ],
  nextMemberNo: 'SYN-M-001',
  nextReferenceNo: 'SYN-R-001',
};

async function preparePage(page: Page, postHandler?: PostHandler) {
  await mockSignedIn(page);
  await page.route((url) => url.pathname === '/api/clients/registration-options', (route) => route.fulfill({ json: registrationOptions }));
  await page.route(isClientRecordUrl, (route) => {
    if (route.request().method() === 'POST' && postHandler) return postHandler(route);
    return route.fulfill({ json: [] });
  });
  await page.goto('/clients');
}

async function chooseCalendarDate(trigger: Locator, date: string) {
  const [year, month] = date.split('-');
  await trigger.click();
  const calendar = trigger.page().getByRole('dialog', { name: /^Choose date,/ });
  await calendar.getByLabel('Calendar month').selectOption(String(Number(month) - 1));
  await calendar.getByLabel('Calendar year').selectOption(year);
  await calendar.locator(`[data-date="${date}"]`).click();
}

async function fillIndividualRequirements(page: Page, dialog: Locator) {
  const policy = await openPopupSelect(page, 'Policy *');
  await policy.menu.getByRole('option', { name: 'Synthetic individual policy', exact: true }).click();
  await chooseCalendarDate(dialog.getByRole('combobox', { name: 'Date of joining *' }), '2026-01-10');
  const branch = await openPopupSelect(page, 'Branch name *');
  await branch.menu.getByRole('option', { name: 'Arusha Branch', exact: true }).click();
}

function requirePayload(value: Record<string, unknown> | undefined) {
  if (!value) throw new Error('No client POST payload was captured.');
  return value;
}

function watchConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('registration options drive policies, branches, groups and identifier previews', async ({ page }) => {
  await preparePage(page);
  await page.getByRole('button', { name: 'Add Client' }).click();
  const clientDialog = page.getByRole('dialog', { name: 'Add Client' });

  const policy = await openPopupSelect(page, 'Policy *');
  await expect(policy.menu.getByRole('option', { name: 'Synthetic group policy', exact: true })).toHaveCount(0);
  await policy.menu.getByRole('option', { name: 'Synthetic individual policy', exact: true }).click();

  const branch = await openPopupSelect(page, 'Branch name *');
  await expect(branch.menu.getByRole('option', { name: 'Main Branch', exact: true })).toBeVisible();
  await expect(branch.menu.getByRole('option', { name: 'Arusha Branch', exact: true })).toBeVisible();
  await branch.menu.getByRole('option', { name: 'Arusha Branch', exact: true }).click();

  const manager = await openPopupSelect(page, 'Client manager (optional)');
  await expect(manager.menu.getByRole('option', { name: /Synthetic Client Manager/ })).toBeVisible();
  await manager.menu.getByRole('option', { name: /Synthetic Client Manager/ }).click();

  const group = await openPopupSelect(page, 'Group name');
  await expect(group.menu.getByRole('option', { name: 'Synthetic group one', exact: true })).toBeVisible();
  await expect(group.menu.getByRole('option', { name: 'Synthetic group two', exact: true })).toBeVisible();
  await group.menu.getByRole('option', { name: 'Synthetic group one', exact: true }).click();

  await expect(clientDialog.getByLabel('Member ID')).toHaveText('SYN-M-001');
  await expect(clientDialog.getByLabel('Reference number')).toHaveValue('SYN-R-001');
  await expect(clientDialog.getByLabel('Reference number')).toHaveAttribute('readonly', '');

  await clientDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(clientDialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Add Group' }).click();
  const groupDialog = page.getByRole('dialog', { name: 'Add Group' });
  const groupPolicy = await openPopupSelect(page, 'Policy *');
  await expect(groupPolicy.menu.getByRole('option', { name: 'Synthetic individual policy', exact: true })).toHaveCount(0);
  await groupPolicy.menu.getByRole('option', { name: 'Synthetic group policy', exact: true }).click();

  const groupBranch = await openPopupSelect(page, 'Branch name *');
  await expect(groupBranch.menu.getByRole('option', { name: 'Main Branch', exact: true })).toBeVisible();
  await expect(groupBranch.menu.getByRole('option', { name: 'Arusha Branch', exact: true })).toBeVisible();
  await groupBranch.menu.getByRole('option', { name: 'Main Branch', exact: true }).click();
  await groupDialog.getByRole('button', { name: 'Next', exact: true }).click();

  await expect(groupDialog.getByLabel('Group name')).toBeVisible();
  await expect(groupDialog.getByRole('combobox', { name: /^Group name:/ })).toHaveCount(0);
});

test('individual registration uses a gated accordion and advances by completed section', async ({ page }) => {
  await preparePage(page);
  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  const membership = dialog.getByRole('button', { name: 'Membership details', exact: true });
  const personal = dialog.getByRole('button', { name: 'Personal details', exact: true });
  const contact = dialog.getByRole('button', { name: 'Contact details', exact: true });

  await expect(membership).toHaveAttribute('aria-expanded', 'true');
  await expect(personal).toBeDisabled();
  await expect(contact).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  const dateLabel = await dialog.locator('label[for="client-joining-date"] .client-preview-field-label').boundingBox();
  const dateControl = await dialog.locator('#client-joining-date').boundingBox();
  if (!dateLabel || !dateControl) throw new Error('Membership date field is not visible.');
  expect(dateControl.y).toBeGreaterThan(dateLabel.y);
  const referenceLabel = await dialog.getByText('Reference number', { exact: true }).boundingBox();
  const referenceControl = await dialog.getByLabel('Reference number').boundingBox();
  if (!referenceLabel || !referenceControl) throw new Error('Reference number field is not visible.');
  expect(referenceControl.y).toBeGreaterThan(referenceLabel.y);

  await fillIndividualRequirements(page, dialog);
  await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();

  await expect(membership).toHaveAttribute('aria-expanded', 'false');
  await expect(personal).toHaveAttribute('aria-expanded', 'true');
  await expect(personal).toBeFocused();
  await expect(dialog.getByRole('textbox', { name: 'Full name' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();

  await dialog.getByRole('textbox', { name: 'Full name' }).fill('Synthetic Person');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(personal).toHaveAttribute('aria-expanded', 'false');
  await expect(contact).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByLabel('Mobile number')).toBeVisible();

  await dialog.getByRole('button', { name: 'Membership details', exact: true }).click();
  await expect(membership).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByRole('combobox', { name: 'Policy *' })).toBeVisible();
});

test('add client saves the wizard through POST and closes only on success', async ({ page }) => {
  const consoleErrors = watchConsoleErrors(page);
  let submitted: Record<string, unknown> | undefined;
  await preparePage(page, async (route) => {
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, json: { id: 'synthetic-client' } });
  });

  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  await fillIndividualRequirements(page, dialog);

  const manager = await openPopupSelect(page, 'Client manager (optional)');
  await manager.menu.getByRole('option', { name: /Synthetic Client Manager/ }).click();

  const group = await openPopupSelect(page, 'Group name');
  await group.menu.getByRole('option', { name: 'Synthetic group one', exact: true }).click();

  const create = dialog.getByRole('button', { name: 'Create', exact: true });
  await expect(create).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByLabel('Full name').fill('Synthetic Person');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByLabel('Mobile number').fill('0700000001');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(create).toBeEnabled();
  await create.click();
  await expect(dialog).toHaveCount(0);

  const payload = requirePayload(submitted);
  expect(payload.clientType).toBe('INDIVIDUAL');
  expect(payload.branchId).toBe('branch-2');
  expect(payload.membershipPolicyId).toBe('policy-individual');
  expect(payload.fullName).toBe('Synthetic Person');
  expect(payload.joinedAt).toBe('2026-01-10');
  expect(payload.groupId).toBe('group-1');
  expect(payload.clientManagerUserId).toBe('manager-1');
  expect(payload).not.toHaveProperty('memberNo');
  expect(payload).not.toHaveProperty('referenceNo');
  const profile = JSON.parse(String(payload.profileJson)) as Record<string, unknown>;
  expect(profile.phone).toBe('+255700000001');
  expect(profile.groupName).toBe('Synthetic group one');
  expect(consoleErrors).toEqual([]);
});

test('add group saves group details through POST and closes only on success', async ({ page }) => {
  const consoleErrors = watchConsoleErrors(page);
  let submitted: Record<string, unknown> | undefined;
  await preparePage(page, async (route) => {
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, json: { id: 'synthetic-group' } });
  });

  await page.getByRole('button', { name: 'Add Group' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Group' });
  const policy = await openPopupSelect(page, 'Policy *');
  await policy.menu.getByRole('option', { name: 'Synthetic group policy', exact: true }).click();
  const branch = await openPopupSelect(page, 'Branch name *');
  await branch.menu.getByRole('option', { name: 'Arusha Branch', exact: true }).click();

  const create = dialog.getByRole('button', { name: 'Create', exact: true });
  await expect(create).toBeDisabled();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByLabel('Group name').fill('Synthetic Group');
  await expect(create).toBeEnabled();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await chooseCalendarDate(dialog.getByRole('combobox', { name: 'Meeting date' }), '2026-02-12');
  await dialog.getByLabel('Weekday').fill('Wednesday');
  await create.click();
  await expect(dialog).toHaveCount(0);

  const payload = requirePayload(submitted);
  expect(payload.clientType).toBe('GROUP');
  expect(payload.branchId).toBe('branch-2');
  expect(payload.membershipPolicyId).toBe('policy-group');
  expect(payload.fullName).toBe('Synthetic Group');
  expect(payload).not.toHaveProperty('groupId');
  const profile = JSON.parse(String(payload.profileJson)) as Record<string, unknown>;
  expect(profile.meetingDate).toBe('2026-02-12');
  expect(profile.weekday).toBe('Wednesday');
  expect(consoleErrors).toEqual([]);
});

test('create shows API errors, remains open and prevents duplicate saves', async ({ page }) => {
  const deferred: { resolve?: () => void } = {};
  const pending = new Promise<void>((resolve) => { deferred.resolve = resolve; });
  let postCount = 0;
  await preparePage(page, async (route) => {
    postCount += 1;
    await pending;
    await route.fulfill({ status: 400, json: { message: 'Synthetic validation message' } });
  });

  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  await fillIndividualRequirements(page, dialog);
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByLabel('Full name').fill('Synthetic Person');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();

  const create = dialog.getByRole('button', { name: 'Create', exact: true });
  await create.click();
  await expect.poll(() => postCount).toBe(1);
  await expect(create).toBeDisabled();
  await page.evaluate(() => {
    const button = Array.from(document.querySelectorAll('button')).find((node) => node.textContent?.trim() === 'Create');
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await expect.poll(() => postCount).toBe(1);

  deferred.resolve?.();
  await expect(dialog.getByRole('alert')).toHaveText('Synthetic validation message');
  await expect(dialog).toBeVisible();
  await expect(create).toBeEnabled();
});

test('only registration dialogs are enlarged', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await preparePage(page);

  await page.getByRole('button', { name: 'Add Client' }).click();
  const clientDialog = page.getByRole('dialog', { name: 'Add Client' });
  await expect(clientDialog).toHaveClass(/client-registration-wizard/);
  const clientBox = await clientDialog.boundingBox();
  expect(clientBox?.width).toBe(1040);
  await page.screenshot({ path: testInfo.outputPath('client-registration-desktop.png') });
  await clientDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(clientDialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Add Group' }).click();
  const groupDialog = page.getByRole('dialog', { name: 'Add Group' });
  await expect(groupDialog).toHaveClass(/client-registration-wizard/);
  const groupBox = await groupDialog.boundingBox();
  expect(groupBox?.width).toBe(1040);
  await groupDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(groupDialog).toHaveCount(0);

  const syntheticClient = {
    id: 'synthetic-1',
    fullName: 'Synthetic Person',
    clientType: 'Individual',
    status: 'Active',
    referenceNo: 'SYN-R-001',
    phone: null,
    email: null,
  };
  await page.route(isClientRecordUrl, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/clients' && route.request().method() === 'GET') return route.fulfill({ json: [syntheticClient] });
    if (path === '/api/clients/synthetic-1') return route.fulfill({ json: syntheticClient });
    return route.fulfill({ json: [] });
  });
  await page.reload();
  await page.getByRole('row').filter({ hasText: 'Synthetic Person' }).click();
  const detailDialog = page.locator('dialog.client-detail-dialog');
  await expect(detailDialog).toBeVisible();
  await expect(detailDialog).not.toHaveClass(/client-registration-wizard/);
  const detailBox = await detailDialog.boundingBox();
  expect(detailBox?.width).toBe(920);
});

test('registration dialogs fit 320px, stay fixed and keep keyboard focus', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await preparePage(page);
  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  await expect(dialog).toHaveClass(/client-registration-wizard/);

  const box = await dialog.boundingBox();
  if (!box) throw new Error('Registration dialog is not visible.');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y + box.height).toBeLessThanOrEqual(700);
  await expect(dialog.locator('.client-preview-body')).toHaveCSS('overflow-y', 'auto');

  const header = dialog.locator('.client-preview-header');
  const headerBox = await header.boundingBox();
  if (!headerBox) throw new Error('Registration dialog header is not visible.');
  await page.mouse.move(headerBox.x + 5, headerBox.y + 5);
  await page.mouse.down();
  await page.mouse.move(headerBox.x + 45, headerBox.y + 45);
  await page.mouse.up();
  const movedBox = await dialog.boundingBox();
  expect(movedBox?.x).toBe(box.x);
  expect(movedBox?.y).toBe(box.y);

  await expect(dialog.locator('.ui-form-select-row .ui-popup-select-control').first()).toHaveCSS('height', '32px');
  await expect(dialog.locator('.client-wizard-section-actions:not([hidden]) button')).toHaveCSS('height', '32px');
  const branchTrigger = page.getByRole('combobox', { name: /^Branch name \*:/ });
  await dialog.getByLabel('Reference number').focus();
  await page.keyboard.press('Tab');
  await expect(branchTrigger).toBeFocused();
  await expect(branchTrigger).toHaveCSS('outline-color', 'rgb(7, 134, 199)');
  await expect(branchTrigger).toHaveCSS('outline-style', 'solid');
  await page.screenshot({ path: testInfo.outputPath('client-registration-mobile.png') });

  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Add Group' }).click();
  const groupDialog = page.getByRole('dialog', { name: 'Add Group' });
  const groupBox = await groupDialog.boundingBox();
  if (!groupBox) throw new Error('Group registration dialog is not visible.');
  expect(groupBox.x + groupBox.width).toBeLessThanOrEqual(320);
  expect(groupBox.y + groupBox.height).toBeLessThanOrEqual(700);
});
