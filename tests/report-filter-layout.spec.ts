import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('report filter layout', () => {
  test('shows report categories as compact ERPNext-style links', async ({ page }) => {
    await mockSignedIn(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/reports/loan');

    const list = page.getByRole('navigation', { name: 'Loan reports' });
    const links = list.getByRole('link');
    await expect(links.first()).toHaveAttribute('href', '/reports/loan/AccruedInstallments');
  const iconNames = await links.locator('.report-category-icon svg').evaluateAll((icons) => icons.map((icon) =>
    [...icon.classList].find((name) => name.startsWith('lucide-') && name !== 'lucide'),
  ));
  expect(iconNames.every(Boolean)).toBe(true);
  expect(new Set(iconNames).size).toBe(iconNames.length);
  await expect(links.locator('.report-category-icon svg').first()).toHaveAttribute('aria-hidden', 'true');
    const desktop = await list.evaluate((element) => {
      const firstLink = element.querySelector('a');
      if (!firstLink) throw new Error('Expected at least one report link');
      return {
        columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
        rowHeight: Math.round(firstLink.getBoundingClientRect().height),
        borders: getComputedStyle(firstLink).borderTopWidth,
      };
    });
    expect(desktop.columns).toBe(2);
    expect(desktop.rowHeight).toBe(88);
    expect(desktop.borders).toBe('1px');

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileColumns = await list.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
    expect(mobileColumns).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('keeps shared report criteria and actions compact on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockSignedIn(page);
    await page.goto('/reports/loan/AccruedInstallments');

    const toolbar = page.locator('.report-page-panel .ui-filter-bar');
    await expect(toolbar).toBeVisible();
    await expect(toolbar.getByRole('combobox', { name: 'Start date' })).toBeVisible();
    await expect(toolbar.getByRole('combobox', { name: 'End date' })).toBeVisible();
    await expect(toolbar.getByRole('button', { name: 'Run report' })).toBeVisible();

    const layout = await toolbar.evaluate((element) => ({
      display: getComputedStyle(element).display,
      widths: Array.from(element.querySelectorAll<HTMLElement>('.report-filter-field-block'))
        .map((field) => Math.round(field.getBoundingClientRect().width)),
      controls: Array.from(element.querySelectorAll<HTMLElement>('.report-filter-field-block .ui-popup-select-control, .report-filter-field-block .ui-date-picker-trigger'))
        .map((control) => Math.round(control.getBoundingClientRect().height)),
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));

    expect(layout.display).toBe('flex');
    expect(layout.widths.length).toBeGreaterThan(2);
    expect(layout.widths.every((width) => width <= 250)).toBe(true);
    expect(layout.controls.length).toBeGreaterThan(2);
    expect(layout.controls.every((height) => height === 28)).toBe(true);
    expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewportWidth);
  });

  test('stacks filters cleanly on mobile and exposes MSP date criteria', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await mockSignedIn(page);
    await page.goto('/reports/loan/AccruedInstallments');

    const toolbar = page.locator('.report-page-panel .ui-filter-bar');
    await expect(toolbar.getByRole('combobox', { name: 'Start date' })).toBeVisible();
    await expect(toolbar.getByRole('button', { name: 'Run report' })).toBeVisible();
    const mobile = await toolbar.evaluate((element) => {
      const fields = Array.from(element.querySelectorAll<HTMLElement>('.report-filter-field-block'));
      const fieldTops = fields.map((field) => Math.round(field.getBoundingClientRect().top));
      return {
        rows: new Set(fieldTops).size,
        fieldCount: fields.length,
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        clippedControls: Array.from(element.querySelectorAll<HTMLElement>('.report-filter-field-block .ui-popup-select-control, .report-filter-field-block .ui-date-picker-trigger'))
          .filter((control) => {
            const rect = control.getBoundingClientRect();
            return rect.left < 0 || rect.right > window.innerWidth;
          }).map((control) => ({
            name: control.getAttribute('aria-label'),
            left: Math.round(control.getBoundingClientRect().left),
            right: Math.round(control.getBoundingClientRect().right),
            width: Math.round(control.getBoundingClientRect().width),
          })),
      };
    });
    expect(mobile.rows).toBe(mobile.fieldCount);
    expect(mobile.pageWidth).toBeLessThanOrEqual(mobile.viewportWidth);
    expect(mobile.clippedControls, JSON.stringify(mobile.clippedControls)).toHaveLength(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/reports/msp/MSP01');
    await expect(page.getByRole('heading', { name: 'MSP01 report' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'End date' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download' })).toBeVisible();
  });

  test('groups empty report total columns and keeps amounts aligned', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockSignedIn(page);
    await page.route('**/api/access/loan-accounts', (route) => route.fulfill({ json: [
      { id: 'loan-total-1', accountNumber: 'LN-001', memberName: 'Synthetic client one', productName: 'Emergency loan', status: 'Active', tenure: 4, tenureUnit: 'Months', loanAmount: 500000, disbursedPrincipalMinorUnits: 50000000, repaidPrincipalMinorUnits: 11829800, createdAt: '2026-12-17' },
      { id: 'loan-total-2', accountNumber: 'LN-002', memberName: 'Synthetic client two', productName: 'Business loan', status: 'Disbursed', tenure: 12, tenureUnit: 'Weeks', loanAmount: 500000, disbursedPrincipalMinorUnits: 0, repaidPrincipalMinorUnits: 0, createdAt: '2026-12-19' },
    ] }));
    await page.route('**/api/reports/loan-filter-options', (route) => route.fulfill({ json: { status: [], productName: [] } }));
    await page.goto('/reports/loan/AllLoan');

    const totals = page.locator('.report-page-panel .report-data-table tfoot tr.report-totals-row');
    await expect(totals).toBeVisible();
    await expect(totals.locator('td').first()).toHaveAttribute('colspan', '7');
    await expect(totals.getByText('1,000,000.00')).toBeVisible();
    await expect(totals.getByText('381,702.00')).toBeVisible();

    const layout = await totals.evaluate((row) => {
      const firstCell = row.querySelector('td');
      if (!firstCell) throw new Error('Expected total row cell');
      return {
        height: Math.round(row.getBoundingClientRect().height),
        topBorder: getComputedStyle(firstCell).borderTopWidth,
        emptyCells: row.querySelectorAll('.report-total-empty').length,
      };
    });
    expect(layout.height).toBe(36);
    expect(layout.topBorder).toBe('1px');
    expect(layout.emptyCells).toBe(1);
  });

  test('keeps sparse register tables from stretching headers across an oversized minimum width', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockSignedIn(page);
    await page.goto('/account/saving');

    const table = page.locator('.loan-applications-table').first();
    await expect(table).toBeVisible();
    const layout = await table.evaluate((element) => ({
      minWidth: getComputedStyle(element).minWidth,
      width: element.getBoundingClientRect().width,
      wrapperWidth: element.parentElement?.getBoundingClientRect().width ?? 0,
    }));

    expect(layout.minWidth).toBe('0px');
    expect(layout.width).toBeLessThanOrEqual(layout.wrapperWidth + 1);
  });
});
