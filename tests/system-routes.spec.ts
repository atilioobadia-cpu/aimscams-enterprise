import { expect, test } from '@playwright/test';
import {
  childRouteExpectations,
  navTargetExpectations,
  routeExpectations,
} from './helpers/expectations';
import { mockSignedIn } from './helpers/session';

function heading(page: import('@playwright/test').Page, title: string, level: number = 1) {
  return page.getByRole('heading', { name: title, level, exact: true });
}

async function expandNavigationIfCollapsed(page: import('@playwright/test').Page) {
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  if (await expand.count()) await expand.click();
}

test.describe('System route coverage', () => {
  test('all registered system routes render their own page', async ({ page }) => {
    test.setTimeout(120_000);
    expect(routeExpectations).toHaveLength(37);

    // Sign in once with every permission so no route is blocked by authorization.
    await mockSignedIn(page);

    for (const route of routeExpectations) {
      // Open each canonical route directly and verify it resolves to its own h1.
      await page.goto(route.path);
      expect(new URL(page.url()).pathname).toBe(route.path);
      await expect(heading(page, route.title)).toBeVisible({ timeout: 20_000 });
    }
  });

  test('every sidebar target reaches its page, including nested groups', async ({ page }) => {
    test.setTimeout(180_000);
    expect(navTargetExpectations).toHaveLength(37);
    await mockSignedIn(page);

    // Start from the dashboard with the sidebar expanded on all viewport sizes.
    await page.goto('/dashboard');
    await expect(heading(page, 'Dashboard')).toBeVisible();
    await expandNavigationIfCollapsed(page);

    for (const target of navTargetExpectations) {
      // Reload between targets so group expansion starts from a known state.
      await page.goto('/dashboard');
      await expandNavigationIfCollapsed(page);

      // Expand the owning group when the target is nested.
      if (target.group) {
        await page.getByRole('button', { name: target.group, exact: true }).click();
      }

      // Follow the exact sidebar link and verify the destination page.
      const link = page.locator(`#shell-navigation a[href="${target.path}"]`);
      await expect(link).toBeVisible();
      await link.click();

      const expected = routeExpectations.find((route) => route.path === target.path);
      expect(expected, `missing expected h1 for ${target.path}`).toBeDefined();
      expect(new URL(page.url()).pathname).toBe(target.path);
      await expect(heading(page, expected?.title ?? '')).toBeVisible({ timeout: 20_000 });
    }
  });

  test('limited permissions gate routes and hide unauthorized sidebar targets', async ({ page }) => {
    test.setTimeout(120_000);
    await mockSignedIn(page, { permissions: ['dashboard.members.view'] });

    // Every permissioned route must show the shared denial state.
    for (const route of routeExpectations) {
      await page.goto(route.path);
      if (route.permission === null) {
        await expect(heading(page, route.title)).toBeVisible({ timeout: 20_000 });
      } else {
        await expect(page.getByText('Access denied', { exact: true })).toBeVisible();
        await expect(page.getByText('Your role does not grant access to this page.', { exact: false })).toBeVisible();
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
      }
    }

    // The sidebar keeps only permissionless targets and hides gated groups.
    await page.goto('/dashboard');
    await expandNavigationIfCollapsed(page);
    await expect(page.locator('#shell-navigation a[href="/dashboard"]')).toBeVisible();
    await expect(page.locator('#shell-navigation a[href="/clients"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Accounts', exact: true })).toHaveCount(0);
    await expect(page.locator('#shell-navigation a[href="/core/wba/business-account"]')).toBeVisible();

    // Services is permissionless, so it remains reachable inside Settings.
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.locator('#shell-navigation a[href="/settings/service-provider"]')).toBeVisible();
    await expect(page.locator('#shell-navigation a[href="/settings/products"]')).toHaveCount(0);
  });

  test('all child routes render their guarded screens', async ({ page }) => {
    test.setTimeout(180_000);
    expect(childRouteExpectations).toHaveLength(9);
    await mockSignedIn(page);

    // Product edit loads its form asynchronously and requires a valid persisted
    // product (including charges) plus the supporting configuration lookups.
    await page.route((url) => url.pathname === '/api/settings/management-fee-ledgers', (route) =>
      route.fulfill({ json: [{ id: 'income-ledger-1', code: 'INC-001', name: 'Synthetic fee income' }] }));
    await page.route((url) => url.pathname === '/api/settings/loan-provisioning-rules', (route) =>
      route.fulfill({ json: [] }));
    await page.route((url) => url.pathname === '/api/settings/loan-products/loan-product-1', (route) =>
      route.fulfill({ json: {
        id: 'loan-product-1', name: 'Synthetic loan product', status: 'Active', loanType: 'Synthetic',
        minimumLoanAmount: 100000, maximumLoanAmount: 1000000, interestRate: 12,
        interestRateType: 'Fixed', interestRatePeriod: 'Month', tenureMin: 1, tenureMax: 12,
        tenureUnit: 'Months', charges: [],
      } }));

    // Branch edit needs a concrete fixture because its h1 comes from the loaded branch.
    await page.route(
      (url) => url.pathname === '/api/settings/branches/branch-1',
      (route) => route.fulfill({
        json: {
          id: 'branch-1',
          name: 'Synthetic branch',
          code: 'BR-001',
          address: '1 Synthetic street',
          regionName: 'Synthetic region',
          districtName: null,
          wardName: null,
          numberOfEmployees: 12,
          ledgerCode: null,
          isDefault: false,
          isOpen: true,
          isActive: true,
          closedOn: null,
          weeklySchedule: [],
          specialDates: [],
        },
      }),
    );

    for (const child of childRouteExpectations) {
      // Open each child URL directly and verify its heading and identifying region.
      await page.goto(child.path);
      expect(new URL(page.url()).pathname).toBe(child.path);
      await expect(heading(page, child.title, child.level ?? 1)).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole(child.sectionRole ?? 'region', { name: child.section }).first()).toBeVisible();
    }
  });
});
