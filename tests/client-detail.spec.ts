import { expect, test, type Page, type Route } from '@playwright/test';
import { isClientRecordUrl, mockSignedIn } from './helpers/session';

const clientId = 'synthetic-1';

const registrationOptions = {
  branches: [
    { id: 'branch-1', name: 'Main Branch', isDefault: true },
    { id: 'branch-2', name: 'Arusha Branch', isDefault: false },
  ],
  membershipPolicies: [
    { id: 'policy-individual', name: 'Synthetic individual policy', memberType: 'Individual', status: 'Active' },
  ],
  groups: [{ id: 'group-1', name: 'Synthetic group one' }],
  clientManagers: [{ id: 'manager-1', name: 'Synthetic Client Manager', email: 'manager@example.invalid' }],
  nextMemberNo: 'SYN-M-001',
  nextReferenceNo: 'SYN-R-001',
};

const profile = {
  gender: 'Female',
  dateOfBirth: '1990-01-01',
  nationality: 'Tanzanian',
  maritalStatus: 'Married',
  fatherName: 'Synthetic Father',
  spouseName: 'Synthetic Spouse',
  taxNumber: 'TIN-9',
  physicalLocation: 'Synthetic street',
  mno: 'Synthetic MNO',
  personWithDisability: 'No',
  numberOfDependents: '2',
  standingInstructions: 'Monthly auto debit',
  nextOfKin: {
    fullName: 'Synthetic Kin',
    relationship: 'Sister',
    gender: 'Female',
    dateOfBirth: '1995-05-05',
    phone: '0700000001',
    email: 'kin@example.invalid',
  },
  residences: [],
  kycDocuments: [{ id: 'kyc-1', documentType: 'NIDA', uploadedDate: '2026-01-10', comments: 'Verified ID', documentName: 'nida.pdf' }],
  incomes: [],
  assets: [],
  bankAccounts: [],
  charges: [],
};

function makeClient() {
  return {
    id: clientId,
    fullName: 'Synthetic Person',
    clientType: 'Individual',
    status: 'Active',
    referenceNo: 'SYN-R-001',
    phone: '+255700000000',
    email: 'person@example.invalid',
    nationalId: '19900101123456789012',
    kycStatus: 'PENDING',
    memberNo: 'SYN-M-001',
    groupId: 'group-1',
    membershipPolicyId: 'policy-individual',
    joinedAt: '2026-01-10T00:00:00Z',
    phoneVerified: true,
    emailVerified: false,
    clientManagerUserId: 'manager-1',
    branchId: 'branch-1',
    profileJson: JSON.stringify(profile),
  };
}

type Captured = { method: string; path: string; body: unknown };

async function prepareClientDetail(page: Page) {
  const captured: Captured[] = [];
  let client = makeClient();

  await mockSignedIn(page);
  await page.route((url) => url.pathname === '/api/clients/registration-options', (route) => route.fulfill({ json: registrationOptions }));
  await page.route((url) => url.pathname === '/api/settings/branches/branch-1', (route) => route.fulfill({ json: { id: 'branch-1', name: 'Main Branch' } }));
  await page.route((url) => url.pathname === '/api/settings/users/manager-1', (route) => route.fulfill({ json: { fullName: 'Synthetic Client Manager', email: 'manager@example.invalid' } }));
  await page.route((url) => url.pathname === '/api/settings/users', (route) => route.fulfill({
    json: [{
      id: 'manager-1', email: 'manager@example.invalid', fullName: 'Synthetic Client Manager',
      countryCode: '+255', phoneNumber: '700000000', isActive: true, roleNames: ['Client Manager'],
    }],
  }));
  await page.route((url) => url.pathname === '/api/access/savings-accounts', (route) => {
    if (route.request().method() === 'POST') {
      captured.push({ method: 'POST', path: '/api/access/savings-accounts', body: route.request().postDataJSON() });
      return route.fulfill({
        json: {
          id: 'account-new', accountNumber: 'SAV-002', accountName: 'Synthetic new account',
          clientId, productId: 'product-savings', type: 'Savings', status: 'Active', balanceMinorUnits: 0,
        },
      });
    }
    return route.fulfill({
      json: [
        {
          id: 'account-savings', accountNumber: 'SAV-001', accountName: 'Synthetic savings',
          clientId, productId: 'product-savings', type: 'Savings', status: 'Active', balanceMinorUnits: 250000,
        },
        {
          id: 'account-shares', accountNumber: 'SHR-001', accountName: 'Synthetic shares',
          clientId, productId: 'product-shares', type: 'Shares', status: 'Active', balanceMinorUnits: 100000,
        },
      ],
    });
  });
  await page.route((url) => url.pathname === '/api/settings/savings-products', (route) => route.fulfill({
    json: [
      { id: 'product-savings', name: 'Ordinary savings', type: 'Savings' },
      { id: 'product-shares', name: 'Share capital', type: 'Shares' },
    ],
  }));
  await page.route((url) => url.pathname === `/api/clients/${clientId}/audit-events`, (route) => route.fulfill({
    json: [{
      id: 'audit-1', action: 'client-kyc-approved', outcome: 'success', entityId: clientId,
      targetUserId: 'synthetic-user', correlationId: 'corr-1', occurredAt: '2026-02-01T10:00:00Z',
    }],
  }));
  await page.route((url) => url.pathname === `/api/clients/${clientId}/kyc/approve`, (route) => {
    captured.push({ method: 'POST', path: route.request().url(), body: route.request().postDataJSON() });
    client = { ...client, kycStatus: 'VERIFIED' };
    return route.fulfill({ json: client });
  });
  await page.route((url) => url.pathname === `/api/clients/${clientId}/profile`, (route) => {
    // The API expects a raw JSON string body, so the wire payload is a quoted JSON string.
    const raw = route.request().postData() ?? '""';
    const body = JSON.parse(JSON.parse(raw) as string) as Record<string, unknown>;
    captured.push({ method: 'PUT', path: route.request().url(), body });
    client = { ...client, profileJson: JSON.stringify(body) };
    return route.fulfill({ json: client });
  });
  await page.route((url) => url.pathname === '/api/transactions', (route) => route.fulfill({ json: [] }));
  await page.route(isClientRecordUrl, (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/clients') return route.fulfill({ json: [{ ...client, profileJson: undefined }] });
    return route.fulfill({ json: client });
  });

  await page.goto('/clients');
  await page.getByRole('row').filter({ hasText: 'Synthetic Person' }).click();
  const dialog = page.locator('dialog.client-detail-dialog');
  await expect(dialog).toBeVisible();
  return { dialog, captured };
}

test('client detail shows profile data, accounts and persisted tab records', async ({ page }) => {
  const { dialog, captured } = await prepareClientDetail(page);

  await expect(dialog.getByText('Synthetic Father')).toBeVisible();
  await expect(dialog.getByText('Synthetic Kin')).toBeVisible();
  await expect(dialog.getByText('19900101123456789012')).toBeVisible();
  await expect(dialog.getByText('Synthetic Client Manager').first()).toBeVisible();

  await dialog.getByRole('tab', { name: 'Accounts', exact: true }).click();
  await expect(dialog.getByRole('cell', { name: 'SAV-001' })).toBeVisible();
  await expect(dialog.getByRole('cell', { name: 'SHR-001' })).toBeVisible();
  await expect(dialog.getByText('TZS 2,500.00')).toBeVisible();
  await expect(dialog.getByText('TZS 1,000.00')).toBeVisible();

  await dialog.getByRole('button', { name: 'Add saving', exact: true }).click();
  const savingForm = dialog.locator('form.client-detail-form');
  await savingForm.getByRole('combobox', { name: 'Product' }).click();
  await page.getByRole('option', { name: 'Ordinary savings' }).click();
  await savingForm.getByLabel('Account Name').fill('Synthetic new account');
  await savingForm.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Savings account created.')).toBeVisible();
  const accountPost = captured.find((entry) => entry.method === 'POST' && entry.path === '/api/access/savings-accounts');
  expect(accountPost?.body).toMatchObject({ clientId, productId: 'product-savings', type: 'Savings' });

  await dialog.getByRole('tab', { name: 'Residence', exact: true }).click();
  await dialog.getByRole('button', { name: 'Add Residence', exact: true }).click();
  const residenceForm = dialog.locator('form.client-detail-form');
  await residenceForm.getByLabel('Region / State').fill('Dar es Salaam');
  await residenceForm.getByLabel('Country').fill('Tanzania');
  await residenceForm.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Saved.')).toBeVisible();
  const profilePut = captured.find((entry) => entry.method === 'PUT' && entry.path.endsWith(`/api/clients/${clientId}/profile`));
  const savedProfile = profilePut?.body as Record<string, unknown> | undefined;
  expect(savedProfile?.residences).toEqual([expect.objectContaining({ regionState: 'Dar es Salaam', country: 'Tanzania' })]);
  expect(savedProfile?.nextOfKin).toMatchObject({ fullName: 'Synthetic Kin' });
  await expect(dialog.getByRole('cell', { name: 'Dar es Salaam' })).toBeVisible();

  await dialog.getByRole('tab', { name: 'KYC', exact: true }).click();
  await dialog.getByRole('button', { name: 'Approve KYC', exact: true }).click();
  await expect(dialog.getByText('KYC approved.')).toBeVisible();
  const kycPost = captured.find((entry) => entry.method === 'POST' && entry.path.endsWith(`/api/clients/${clientId}/kyc/approve`));
  expect(kycPost).toBeTruthy();
  await expect(dialog.getByRole('button', { name: 'Approve KYC', exact: true })).toBeDisabled();

  await dialog.getByRole('tab', { name: 'Verification History', exact: true }).click();
  await expect(dialog.getByRole('cell', { name: 'client-kyc-approved' })).toBeVisible();
  await expect(dialog.getByRole('cell', { name: 'synthetic-user' })).toBeVisible();
});
