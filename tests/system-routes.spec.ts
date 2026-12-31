import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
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
  await expect(page.locator('.shell-preview')).toBeVisible();
  await expect(page.locator('.shell-header-nav-toggle')).toBeVisible();
  const expand = page.getByRole('button', { name: 'Expand navigation' });
  if (await expand.count()) {
    await expand.click();
    await expect(page.locator('.shell-sidebar')).not.toHaveClass(/is-collapsed/);
  }
}

test.describe('System route coverage', () => {
  test('all 144 registered routes stay inside the viewport without page-level horizontal clipping', async ({ page }) => {
    test.setTimeout(600_000);
    const registeredPaths = readFileSync(
      new URL('../docs/ui-modernization/full-route-inventory.txt', import.meta.url),
      'utf8',
    ).split(/\r?\n/).map((path) => path.trim()).filter(Boolean);
    expect(registeredPaths).toHaveLength(144);
    await mockSignedIn(page);

    for (const registeredPath of registeredPaths) {
      const path = registeredPath.replace('/:id', registeredPath.includes('/products/loan/')
        ? '/loan-product-1'
        : registeredPath.includes('/products/savings/')
          ? '/savings-product-1'
          : registeredPath.includes('/branch/')
            ? '/branch-1'
            : registeredPath.includes('/loan-application/')
              ? '/application-1'
              : '/loan-1');
      await page.goto(path);
      await expect(page.locator('#root')).toBeVisible();
      const widths = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        clippedFields: Array.from(document.querySelectorAll<HTMLElement>('main input:not([type="hidden"]), main select, main textarea'))
          .filter((field) => !field.closest('table') && field.getClientRects().length > 0)
          .filter((field) => {
            const rect = field.getBoundingClientRect();
            return rect.left < -1 || rect.right > window.innerWidth + 1;
          })
          .map((field) => ({ label: field.getAttribute('aria-label') ?? field.getAttribute('placeholder') ?? field.tagName, left: field.getBoundingClientRect().left, right: field.getBoundingClientRect().right })),
      }));
      expect(widths.document, `${registeredPath} document width exceeds viewport`).toBeLessThanOrEqual(widths.viewport);
      expect(widths.body, `${registeredPath} body width exceeds viewport`).toBeLessThanOrEqual(widths.viewport);
      expect(widths.clippedFields, `${registeredPath} has fields clipped horizontally`).toEqual([]);
    }
  });

  test('loan state fields stay in separate columns across viewport sizes', async ({ page }) => {
    await mockSignedIn(page);
    await page.route(
      (url) => url.pathname === '/api/access/loan-accounts/loan-layout-test',
      (route) => route.fulfill({ json: { status: 'DELINQUENT', balance: 0, overdueDays: 673, provisioningStatus: 'N/a' } }),
    );

    for (const viewport of [{ width: 959, height: 541 }, { width: 320, height: 720 }]) {
      await page.setViewportSize(viewport);
      await page.goto('/account/loan/edit/loan-layout-test');
      await expect(heading(page, 'Loan state')).toBeVisible();

      const fields = page.locator('.loan-state-fields > label');
      await expect(fields).toHaveCount(4);
      const boxes = await fields.evaluateAll((elements) => elements.map((element) => {
        const rect = element.getBoundingClientRect();
        const input = element.querySelector('input')?.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, inputLeft: input?.left, inputRight: input?.right };
      }));
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(viewport.width);
        expect(box.inputLeft).toBeGreaterThanOrEqual(box.left);
        expect(box.inputRight).toBeLessThanOrEqual(box.right);
      }
      if (viewport.width > 640) {
        expect(boxes[0].right).toBeLessThanOrEqual(boxes[1].left);
        expect(boxes[2].right).toBeLessThanOrEqual(boxes[3].left);
      } else {
        expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom);
        expect(boxes[3].top).toBeGreaterThanOrEqual(boxes[2].bottom);
      }
    }
  });

  test('all registered system routes render their own page', async ({ page }) => {
    test.setTimeout(120_000);
    expect(routeExpectations).toHaveLength(41);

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
    expect(navTargetExpectations).toHaveLength(41);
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
        const groupButton = page.getByRole('button', { name: target.group, exact: true });
        await groupButton.click();
        await expect(groupButton).toHaveAttribute('aria-expanded', 'true');
        await page.locator('.shell-submenu-motion.is-open').evaluateAll((els) =>
          Promise.all(els.flatMap((el) => el.getAnimations().map((anim) => anim.finished.catch(() => undefined)))),
        );
      }

      // Follow the exact sidebar link and verify the destination page.
      const link = page.locator(`#shell-navigation a[href="${target.path}"]`);
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeVisible();
      await link.click();

      const expected = routeExpectations.find((route) => route.path === target.path);
      expect(expected, `missing expected h1 for ${target.path}`).toBeDefined();
      await expect(page).toHaveURL(new RegExp(`${target.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), { timeout: 20_000 });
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
